-- UNDO for delete-own-account.sql (GYMZ). Run in Supabase SQL Editor.
-- This only removes the function, so the delete-account button stops working again.
-- It CANNOT bring back any account or data that was already deleted - deletion is final.

drop function if exists public.delete_own_account();
