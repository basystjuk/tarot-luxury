-- ============================================================================
-- 0013 — Database size for the admin «Ліміти сервісів» tab.
--
-- The Free plan allows 500 MB; past that the project becomes read-only. The
-- site reads the size once a day (lib/limits/collect.ts) through this
-- function. No table, no data of people: one number.
--
-- Only the service role (the server) may call it; it runs with the caller's
-- rights (pg_database_size needs only CONNECT). Re-running is safe.
-- ============================================================================

create or replace function public.admin_database_size()
returns bigint
language sql
stable
set search_path = public, pg_temp
as $$
  select pg_database_size(current_database());
$$;

revoke all on function public.admin_database_size() from public, anon, authenticated;
grant execute on function public.admin_database_size() to service_role;
