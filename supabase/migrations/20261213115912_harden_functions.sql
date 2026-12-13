-- ThreatLens AI - harden database functions (20261213115912_harden_functions.sql)
-- Apply after 20261213115857_init.sql. Idempotent: re-running is safe.
--
-- Fixes two Supabase security-advisor warnings:
--   * touch_updated_at had a role-mutable search_path (lint 0011).
--   * handle_new_user, a SECURITY DEFINER trigger function, was callable by
--     anon and signed-in users through /rest/v1/rpc (lints 0028, 0029).
-- Both functions are only meant to run as triggers, which do not need the
-- caller to hold EXECUTE, so revoking it changes nothing for signup.

alter function public.touch_updated_at() set search_path = '';
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
