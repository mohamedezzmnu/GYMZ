-- Set logging (GYMZ): reps + weight per set, per exercise, per session.
-- Run in Supabase SQL Editor. Adds ONE new table; touches nothing existing.
-- Undo: run set-logs-undo.sql.

create table if not exists public.set_logs (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  program_title  text not null,
  day_label      text not null,
  exercise_name  text not null,
  set_index      int  not null check (set_index > 0 and set_index < 50),
  reps           int  check (reps >= 0 and reps < 1000),
  weight_kg      numeric(6,2) check (weight_kg >= 0 and weight_kg < 2000),
  session_day    date not null default current_date,
  created_at     timestamptz not null default now()
);

-- every user sees and edits only his own rows
alter table public.set_logs enable row level security;

drop policy if exists set_logs_select_own on public.set_logs;
create policy set_logs_select_own on public.set_logs
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists set_logs_insert_own on public.set_logs;
create policy set_logs_insert_own on public.set_logs
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists set_logs_update_own on public.set_logs;
create policy set_logs_update_own on public.set_logs
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists set_logs_delete_own on public.set_logs;
create policy set_logs_delete_own on public.set_logs
  for delete to authenticated using (auth.uid() = user_id);

-- reading the last time an exercise was done is the hot path (prefill)
create index if not exists set_logs_user_exercise
  on public.set_logs (user_id, exercise_name, created_at desc);

create index if not exists set_logs_user_day
  on public.set_logs (user_id, session_day desc);
