-- 30-day free trial, OPT-IN (GYMZ)
-- The trial starts only when the logged-in user presses "ابدأ تجربتي المجانية"
-- (the app calls the start_trial() function below). One trial per account, ever.
-- Run in Supabase SQL Editor. Nothing here deletes or changes existing rows.
--
-- STEP 0 (read only, run first and send the result back before applying): see how
-- the premium tables and storage rules look today, so we know the change fits.
--   select table_name, column_name, data_type from information_schema.columns
--    where table_name in ('exercise_premium','nutrition_premium') order by 1,2;
--   select tablename, policyname, cmd, qual from pg_policies
--    where tablename in ('exercise_premium','nutrition_premium','objects');
--   select count(*) from exercise_premium; select count(*) from nutrition_premium;

-- 1) New nullable column. NULL = paid subscription, never expires (all existing rows stay as they are).
alter table public.exercise_premium  add column if not exists expires_at timestamptz;
alter table public.nutrition_premium add column if not exists expires_at timestamptz;

-- 2) Who already used their trial. One row per account, kept forever, so an expired
--    trial cannot be restarted by pressing the button again.
create table if not exists public.trial_claims (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  started_at timestamptz not null default now()
);
alter table public.trial_claims enable row level security;

-- A user can read only their own row (the app checks it to hide the button after use).
drop policy if exists trial_claims_select_own on public.trial_claims;
create policy trial_claims_select_own on public.trial_claims
  for select to authenticated using (auth.uid() = user_id);

-- 3) The button calls this. It refuses anyone who already had a trial or is already premium.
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

-- only logged-in users can call it
revoke all on function public.start_trial() from public, anon;
grant execute on function public.start_trial() to authenticated;

-- 4) Remove expired trial rows (only rows that have an expires_at in the past; paid rows have none).
--    The storage rules for the private video bucket check membership in exercise_premium,
--    so deleting the expired row is what actually closes access after day 30.
--    trial_claims rows are kept, so the trial stays used.
create or replace function public.expire_trials()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.exercise_premium  where expires_at is not null and expires_at < now();
  delete from public.nutrition_premium where expires_at is not null and expires_at < now();
$$;

-- 5) Run the cleanup every hour. Needs the pg_cron extension
--    (Dashboard > Database > Extensions > pg_cron > enable), then run this line:
-- select cron.schedule('expire-trials', '0 * * * *', 'select public.expire_trials()');
