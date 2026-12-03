-- delete_own_account (GYMZ): a logged-in user deletes HIS OWN account and all his data.
-- Replaces the broken /api/account/delete button (the route never existed, so the
-- button always failed). Run in Supabase SQL Editor.
--
-- What it removes for the calling user:
--   weight_log, workout_sessions, user_programs, user_onboarding, user_achievements,
--   notifications, nutrition_user_data, payment_requests, trial_claims, measurements,
--   his row in public.users, his premium rows (exercise_premium/nutrition_premium by email),
--   and finally his auth.users row.
-- Shared community foods he contributed are KEPT (other users benefit from them),
-- but created_by is cleared so nothing points at the deleted account.
--
-- NOTE: deleting trial_claims no longer resets trial eligibility — since
-- trial-anti-reuse.sql, start_trial records a hash of the email in trial_used at
-- claim time, and that minimal record survives account deletion by design.
-- The deletion itself CANNOT be undone. delete-own-account-undo.sql only removes
-- this function (so the button stops working again).

create or replace function public.delete_own_account()
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  mail text;
begin
  if uid is null then
    return 'not_logged_in';
  end if;

  select lower(email) into mail from auth.users where id = uid;

  -- shared community foods stay; just stop pointing at the deleted user
  update public.community_foods set created_by = null where created_by = uid;

  -- his own data, table by table (no reliance on cascade rules)
  delete from public.weight_log          where user_id = uid;
  delete from public.workout_sessions    where user_id = uid;
  delete from public.user_programs       where user_id = uid;
  delete from public.user_onboarding     where user_id = uid;
  delete from public.user_achievements   where user_id = uid;
  delete from public.notifications       where user_id = uid;
  delete from public.nutrition_user_data where user_id = uid;
  delete from public.payment_requests    where user_id = uid;
  delete from public.trial_claims        where user_id = uid;
  delete from public.measurements        where user_id = uid;

  -- premium access rows are keyed by email
  if mail is not null then
    delete from public.exercise_premium  where email = mail;
    delete from public.nutrition_premium where email = mail;
  end if;

  -- his profile row, then the auth user itself (cascades to anything left)
  delete from public.users where id = uid;
  delete from auth.users where id = uid;

  return 'ok';
end;
$$;

-- only logged-in users can call it, and it always deletes the caller's own account
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
