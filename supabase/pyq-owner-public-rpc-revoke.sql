-- The browser no longer calls the legacy owner RPC directly.
-- Only the owner-key protected Edge Function can reach it via service_role.
revoke all on function public.pyq_owner_practice(text, text, integer, boolean, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.pyq_owner_practice(text, text, integer, boolean, text, text, integer, integer)
  to service_role;

notify pgrst, 'reload schema';
