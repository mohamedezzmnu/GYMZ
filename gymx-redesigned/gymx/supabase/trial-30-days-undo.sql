-- UNDO for the 30-day opt-in trial (GYMZ). Run in Supabase SQL Editor.
-- Removes everything trial-30-days.sql added. Paid rows (expires_at is null) are never touched.

-- 1) scheduled cleanup (only if you enabled pg_cron and ran the schedule line):
-- select cron.unschedule('expire-trials');

-- 2) functions and the old sign-up trigger (the trigger only exists if the first
--    automatic version was applied before; dropping it is harmless either way)
drop trigger if exists grant_signup_trial on auth.users;
drop function if exists public.grant_signup_trial();
drop function if exists public.start_trial();
drop function if exists public.expire_trials();

-- 3) the trial registry
drop table if exists public.trial_claims;

-- 4) OPTIONAL: also end every running trial right now (removes trial access, keeps paid rows):
-- delete from public.exercise_premium  where expires_at is not null;
-- delete from public.nutrition_premium where expires_at is not null;

-- 5) OPTIONAL: remove the columns completely (only after step 4, and only if you
--    will not use the trial again):
-- alter table public.exercise_premium  drop column if exists expires_at;
-- alter table public.nutrition_premium drop column if exists expires_at;
