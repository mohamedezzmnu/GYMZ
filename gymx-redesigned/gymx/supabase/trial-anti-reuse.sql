-- منع إعادة استخدام التجربة المجانية بعد حذف الحساب (GYMZ).
--
-- المشكلة: delete_own_account بيمسح سطر trial_claims، فنفس الإيميل يقدر يسجل حساب
-- جديد وياخد تجربة مجانية تانية، وده يتكرر بلا حدود.
--
-- الحل: جدول جديد trial_used فيه أقل حاجة ممكنة — بصمة (hash) للإيميل الصغير +
-- تاريخ أول استخدام. مفيهوش اسم ولا إيميل واضح ولا أي بيانات تانية، ومفيش أي ربط
-- بالحساب (auth.users) عشان يفضل بعد الحذف. مقفول بالكامل: RLS شغال ومفيش ولا
-- سياسة، ومفيش أي صلاحيات API — مفيش حد يقدر يقراه أو يكتب فيه من التطبيق.
-- الدوال security definer بس اللي بتلمسه.
--
-- التشغيل: الصق البلوك ده كله في Supabase SQL Editor واضغط Run. خطوة واحدة.
-- التراجع الكامل: شغّل trial-anti-reuse-undo.sql.
-- مفيش هنا أي مسح أو تعديل لبيانات مستخدمين — الجدول الجديد والدوال بس.

begin;
set local search_path = public, extensions;

-- pgcrypto عشان الـ SHA-256 (موجودة في Supabase؛ السطر ده مش بيعمل حاجة لو موجودة)
create extension if not exists pgcrypto with schema extensions;

-- 1) سجل "الإيميل ده استخدم تجربته" — بصمة + تاريخ بس
create table if not exists public.trial_used (
  email_hash text primary key,
  claimed_at timestamptz not null default now()
);
alter table public.trial_used enable row level security;
-- قفل تام: مفيش سياسات خالص + سحب كل صلاحيات الـ API (الدوال security definer مش بتتأثر)
revoke all on public.trial_used from public, anon, authenticated;

-- 2) سجّل بصمات اللي استخدموا التجربة قبل التعديل ده (من trial_claims الموجودة)
insert into public.trial_used (email_hash, claimed_at)
select encode(digest(lower(t.email), 'sha256'), 'hex'), t.started_at
from public.trial_claims t
where t.email is not null and length(trim(t.email)) > 0
on conflict (email_hash) do nothing;

-- 3) start_trial: يتأكد إن الإيميل ماستخدمش التجربة قبل كده (أي حساب)، ويسجّل البصمة
create or replace function public.start_trial()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  mail text;
  mail_hash text;
begin
  if uid is null then
    return 'not_logged_in';
  end if;

  select lower(u.email) into mail from auth.users u where u.id = uid;
  if mail is null then
    return 'not_logged_in';
  end if;

  mail_hash := encode(digest(mail, 'sha256'), 'hex');

  -- الإيميل ده استخدم تجربته قبل كده، حتى لو على حساب اتمسح
  if exists (select 1 from public.trial_used where email_hash = mail_hash) then
    return 'already_used';
  end if;

  -- one trial per account, ever
  if exists (select 1 from public.trial_claims where user_id = uid) then
    return 'already_used';
  end if;

  -- already has access (paid row has no expires_at, or a trial still running)
  if exists (select 1 from public.exercise_premium  where email = mail and (expires_at is null or expires_at > now()))
     or exists (select 1 from public.nutrition_premium where email = mail and (expires_at is null or expires_at > now())) then
    return 'already_premium';
  end if;

  insert into public.trial_claims (user_id, email) values (uid, mail);
  insert into public.trial_used (email_hash) values (mail_hash)
  on conflict (email_hash) do nothing;

  insert into public.exercise_premium (email, expires_at)
  select mail, now() + interval '30 days'
  where not exists (select 1 from public.exercise_premium where email = mail);

  insert into public.nutrition_premium (email, expires_at)
  select mail, now() + interval '30 days'
  where not exists (select 1 from public.nutrition_premium where email = mail);

  return 'ok';
end;
$$;

revoke all on function public.start_trial() from public, anon;
grant execute on function public.start_trial() to authenticated;

commit;

-- ملحوظة: delete_own_account مش محتاج أي تعديل — trial_used مفصول عن الحساب أصلًا
-- وبيفضل بعد الحذف بالتصميم. باقي الحذف (trial_claims وكل بيانات المستخدم) زي ما هو.
--
-- تحقق اختياري بعد التشغيل (من نفس المحرر):
--   select count(*) as hashes from public.trial_used;          -- = عدد اللي استخدموا التجربة
--   select count(*) from public.trial_claims;                  -- أقل منه أو يساويه
