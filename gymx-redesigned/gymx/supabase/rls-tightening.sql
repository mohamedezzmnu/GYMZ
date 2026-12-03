-- تشديد صلاحيات القراءة (GYMZ): كل مستخدم يشوف بياناته هو بس.
--
-- المشكلة اللي بيصلحها البلوك ده (مثبتة بالتجربة على حسابات تجريبية):
--   1) جدول users: أي مستخدم مسجل كان يقدر يقرأ صفوف كل المستخدمين (أسماء + إيميلات + أدوار).
--   2) جدولا exercise_premium و nutrition_premium: أي حد على الإنترنت (من غير تسجيل دخول أصلاً)
--      كان يقدر يقرأ قوايم إيميلات المشتركين كاملة.
--
-- التشغيل: الصق البلوك ده كله في Supabase SQL Editor واضغط Run. خطوة واحدة.
-- التراجع الكامل: شغّل rls-tightening-undo.sql.
-- مفيش هنا أي مسح أو تعديل لأي بيانات — policies ودوال بس.

begin;

-- ── 1) دالة: هل المتصل أدمن؟ ─────────────────────────────
-- security definer عشان الـ policies اللي على users نفسها تقدر تستخدمها من غير ما يحصل recursion.
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists(select 1 from public.users where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ── 2) دالة: عدد الأعضاء للصفحة الرئيسية ──────────────────
-- الصفحة الرئيسية كانت بتقرأ جدول users كله عشان تعدّه. الدالة دي بترجع العدد بس،
-- من غير ما أي حد يقدر يشوف ولا صف. بتشتغل للزائر (anon) وللمسجل.
create or replace function public.members_count()
returns bigint
language sql
security definer
stable
set search_path = public
as $$
  select count(*) from public.users;
$$;
revoke all on function public.members_count() from public;
grant execute on function public.members_count() to anon, authenticated;

-- ── 3) امسح كل السياسات القديمة على الجداول الثلاثة ───────
-- منعًا لأي سياسة قديمة متساهلة تفضل شغالة (السياسات بتتجمّع بـ OR).
do $$
declare p record;
begin
  for p in (
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('users', 'exercise_premium', 'nutrition_premium')
  ) loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- ── 4) users: كل مستخدم يشوف صفه هو بس (+ الأدمن يشوف الكل لصفحة الإدارة) ──
alter table public.users enable row level security;

create policy users_select_own on public.users
  for select to authenticated
  using (auth.uid() = id or public.is_admin());

-- التعديل للأدمن بس (تغيير الأدوار من صفحة الإدارة).
-- هدف الوزن بيتعدل عبر set_goal_weight() وإنشاء الحساب من trigger التسجيل
-- وحذف الحساب من delete_own_account() — كلها دوال security definer، مش محتاجة سياسات هنا.
create policy users_update_admin on public.users
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ── 5) قوائم إيميلات البريميوم: مش عامة خالص ──────────────
-- كل مستخدم يشوف سطر إيميله هو بس (ده اللي فحص البريميوم في التطبيق محتاجه)،
-- والأدمن يشوف ويضيف ويمسح (تفعيل الاشتراكات من صفحة الإدارة).
-- التجربة المجانية بتتكتب من start_trial() — security definer — فمش بتتأثر.
alter table public.exercise_premium enable row level security;

create policy exercise_premium_select_own on public.exercise_premium
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email') or public.is_admin());

create policy exercise_premium_insert_admin on public.exercise_premium
  for insert to authenticated
  with check (public.is_admin());

create policy exercise_premium_delete_admin on public.exercise_premium
  for delete to authenticated
  using (public.is_admin());

alter table public.nutrition_premium enable row level security;

create policy nutrition_premium_select_own on public.nutrition_premium
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email') or public.is_admin());

create policy nutrition_premium_insert_admin on public.nutrition_premium
  for insert to authenticated
  with check (public.is_admin());

create policy nutrition_premium_delete_admin on public.nutrition_premium
  for delete to authenticated
  using (public.is_admin());

commit;

-- ── تحقق سريع بعد التشغيل (اختياري، من نفس المحرر):
--   select tablename, policyname from pg_policies
--   where schemaname='public' and tablename in ('users','exercise_premium','nutrition_premium')
--   order by 1,2;
-- المفروض يطلع 8 سياسات: اتنين على users وثلاثة على كل جدول بريميوم.
-- ومن حساب عادي في التطبيق: البريميوم/التجربة شغالين، وصفحة الحساب ولوحة القياس طبيعيين.
