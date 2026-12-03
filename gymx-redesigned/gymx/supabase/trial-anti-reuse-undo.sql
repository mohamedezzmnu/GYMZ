-- تراجع كامل عن trial-anti-reuse.sql
-- يمسح جدول trial_used ويرجّع start_trial لنسخته الأصلية (من trial-30-days.sql).
-- بعد التراجع: حذف الحساب يرجع يسمح بنفس الإيميل ياخد تجربة جديدة (الثغرة ترجع).
-- ملحوظة: امتداد pgcrypto مش بيتمسح (ممكن يكون كان موجود قبل التعديل أصلًا).
-- التشغيل: الصق في Supabase SQL Editor واضغط Run.

begin;
set local search_path = public, extensions;

drop table if exists public.trial_used;

create or replace function public.start_trial()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  mail text;
begin
  if uid is null then
    return 'not_logged_in';
  end if;

  select lower(u.email) into mail from auth.users u where u.id = uid;
  if mail is null then
    return 'not_logged_in';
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
