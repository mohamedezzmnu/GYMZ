-- UNDO for set-goal-weight.sql (GYMZ). Run in Supabase SQL Editor.
-- Removes the function only; any goal_weight values already saved stay as they are.

drop function if exists public.set_goal_weight(numeric);
