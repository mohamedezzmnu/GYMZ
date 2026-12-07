-- إصلاحات أمان Gymez — تتنفذ مرة واحدة في Supabase (SQL Editor)
-- مفيش أي حذف بيانات هنا. كل الأوامر آمنة لو اتكررت.

-- ═══════════════════════════════════════════════════════════
-- 1) الاشتراك يتمرّبط بمعرّف المستخدم بدل الإيميل
--    (الإيميل مش دليل هوية: تأكيد الإيميل مقفول، فأي حد يقدر يسجّل بأي إيميل)
-- ═══════════════════════════════════════════════════════════
alter table public.exercise_premium
  add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.nutrition_premium
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- تعبئة العمود للحسابات الموجودة من الإيميل (مرة واحدة)
update public.exercise_premium p
set user_id = u.id
from auth.users u
where p.user_id is null and lower(p.email) = lower(u.email);

update public.nutrition_premium p
set user_id = u.id
from auth.users u
where p.user_id is null and lower(p.email) = lower(u.email);

create index if not exists exercise_premium_user_id_idx  on public.exercise_premium(user_id);
create index if not exists nutrition_premium_user_id_idx on public.nutrition_premium(user_id);

-- الصفوف اللي لسه user_id بتاعها فاضي (يعني إيميلها مش موجود في auth.users).
-- لو حد منهم عميل حقيقي: يا تعمله حساب بنفس الإيميل، يا تظبط الصف بإيدك.
select 'exercise_premium' as tbl, id, email, user_id
from public.exercise_premium where user_id is null
union all
select 'nutrition_premium', id, email, user_id
from public.nutrition_premium where user_id is null;

-- ملاحظة: الكود بيقرأ بـuser_id الأول، ولو العمود مش موجود بيرجع للإيميل تلقائيًا.
-- بعد تنفيذ اللي فوق، أي صف جديد لازم يتكتب فيه user_id (من صفحة الأدمن أو يدوي).

-- ═══════════════════════════════════════════════════════════
-- 2) جدول الأكل المشترك: كل مستخدم يكتب/يعدّل/يمسح صفوفه هو بس
--    اعرض السياسات الحالية الأول قبل أي تغيير (الاسم و cmd و roles و qual و with_check):
-- ═══════════════════════════════════════════════════════════
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'community_foods';

alter table public.community_foods enable row level security;

-- (أ) القراءة: تفضل زي ما هي — الجدول مقروء للزوار وللمسجلين (قاعدة أكل مشتركة).
-- من غير السياسة دي، القراءة هتتقفل والناس ما تلاقيش أكل خالص.
drop policy if exists community_foods_select_all on public.community_foods;
create policy community_foods_select_all on public.community_foods
  for select to anon, authenticated using (true);

-- (ب) شيل السياسات القديمة المفتوحة — دي اللي بتسمح لأي مستخدم يضيف ويعدّل أي صف.
drop policy if exists community_foods_insert_authenticated on public.community_foods;
drop policy if exists community_foods_update_authenticated on public.community_foods;

-- (ج) أي صف جديد بيتسجل باسم صاحبه تلقائيًا، حتى لو الكود ما بعتش created_by
-- (الكود الحالي بيبعتها صريحة في nutrition/index.jsx و admin/index.jsx)
alter table public.community_foods alter column created_by set default auth.uid();

-- (د) السياسات الجديدة: كل واحد يكتب ويعدّل ويمسح صفوفه هو بس
drop policy if exists community_foods_insert_own on public.community_foods;
create policy community_foods_insert_own on public.community_foods
  for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists community_foods_update_own on public.community_foods;
create policy community_foods_update_own on public.community_foods
  for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists community_foods_delete_own on public.community_foods;
create policy community_foods_delete_own on public.community_foods
  for delete to authenticated
  using (created_by = auth.uid());

-- الأدمن لازم يقدر يعدّل ويمسح أي صف، زي ما صفحة الأدمن بتعمل دلوقتي
drop policy if exists community_foods_admin_all on public.community_foods;
create policy community_foods_admin_all on public.community_foods
  for all to authenticated
  using (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'))
  with check (exists (select 1 from public.users u where u.id = auth.uid() and u.role = 'admin'));

-- تحقق بعد التنفيذ: المفروض يطلع لك خمس سياسات بس —
-- community_foods_select_all و community_foods_insert_own و community_foods_update_own
-- و community_foods_delete_own و community_foods_admin_all.
-- لو ظهرت أي سياسة تانية أو أي qual/with_check = true، امسحها بالسطر ده (بالاسم الحقيقي):
-- drop policy "اسم_السياسة" on public.community_foods;
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'community_foods'
order by policyname;

-- ═══════════════════════════════════════════════════════════
-- 3) تنظيف الصفوف التجريبية اللي اتضافت وقت مراجعة الأمان (صفين)
-- ═══════════════════════════════════════════════════════════
delete from public.community_foods where barcode in ('TESTDELETEME1796677471442','TESTCODEPATH1796678');

-- بعد ما الجدولين يبقوا فاضيين من الصفوف اللي user_id بتاعها null (الاستعلام فوق)،
-- اقفل العمود بشيل التعليق عن السطرين دول:
-- alter table public.exercise_premium  alter column user_id set not null;
-- alter table public.nutrition_premium alter column user_id set not null;
