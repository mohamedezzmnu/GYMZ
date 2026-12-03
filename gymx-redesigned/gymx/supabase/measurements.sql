-- Body measurements (GYMZ): waist/chest/arm/hips/thigh/shoulders per user.
-- Run in Supabase SQL Editor. Adds ONE new table; touches nothing existing.
-- Undo: run measurements-undo.sql.

create table if not exists public.measurements (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('waist','chest','arm','hips','thigh','shoulders')),
  value_cm    numeric(5,1) not null check (value_cm > 0 and value_cm < 400),
  measured_at date not null default current_date,
  created_at  timestamptz not null default now()
);

-- every user sees and edits only his own rows
alter table public.measurements enable row level security;

drop policy if exists measurements_select_own on public.measurements;
create policy measurements_select_own on public.measurements
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists measurements_insert_own on public.measurements;
create policy measurements_insert_own on public.measurements
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists measurements_update_own on public.measurements;
create policy measurements_update_own on public.measurements
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists measurements_delete_own on public.measurements;
create policy measurements_delete_own on public.measurements
  for delete to authenticated using (auth.uid() = user_id);

create index if not exists measurements_user_kind_date
  on public.measurements (user_id, kind, measured_at desc);
