-- تراجع كامل عن rls-tightening.sql — يرجع الوضع اللي كان عليه قبل التشديد
-- (تنبيه: الوضع القديم كان فيه قراءة users لكل المسجلين وقوايم البريميوم مفتوحة للجميع).
-- التشغيل: الصق في Supabase SQL Editor واضغط Run.

begin;

-- users: رجوع لقراءة كل الصفوف لأي مستخدم مسجل
drop policy if exists users_select_own on public.users;
drop policy if exists users_update_admin on public.users;
create policy users_read_all_authenticated on public.users
  for select to authenticated using (true);
create policy users_update_admin on public.users
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- قوائم البريميوم: رجوع للوضع المفتوح (RLS مقفول زي ما كان)
drop policy if exists exercise_premium_select_own on public.exercise_premium;
drop policy if exists exercise_premium_insert_admin on public.exercise_premium;
drop policy if exists exercise_premium_delete_admin on public.exercise_premium;
alter table public.exercise_premium disable row level security;

drop policy if exists nutrition_premium_select_own on public.nutrition_premium;
drop policy if exists nutrition_premium_insert_admin on public.nutrition_premium;
drop policy if exists nutrition_premium_delete_admin on public.nutrition_premium;
alter table public.nutrition_premium disable row level security;

-- دوال التشديد: members_count بتتشال (كود الصفحة الرئيسية عنده fallback)،
-- وis_admin بنسيبها لأن سياسة تعديل الأدمن فوق بتستخدمها.
drop function if exists public.members_count();

commit;
