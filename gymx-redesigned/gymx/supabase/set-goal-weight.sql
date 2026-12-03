-- set_goal_weight (GYMZ): lets a logged-in user set ONLY his own goal_weight.
-- Needed because the users table has no update-own policy, and adding one would
-- let anyone change their own role column. This function updates goal_weight only.
-- Run in Supabase SQL Editor. Undo: run set-goal-weight-undo.sql.

create or replace function public.set_goal_weight(goal numeric)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return 'not_logged_in';
  end if;
  if goal is null or goal < 20 or goal > 400 then
    return 'bad_value';
  end if;
  update public.users set goal_weight = goal where id = uid;
  return 'ok';
end;
$$;

-- only logged-in users can call it
revoke all on function public.set_goal_weight(numeric) from public, anon;
grant execute on function public.set_goal_weight(numeric) to authenticated;
