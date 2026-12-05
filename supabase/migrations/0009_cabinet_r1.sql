-- ============================================================================
-- The account page, round R1 (owner's messages of 2026-12-05).
--
-- 1. Browser notifications are gone: «сповіщення в браузері не потрібні, їх
--    можна повністю прибрати і з коду також». The code that ships with this
--    migration no longer reads or writes push_subscriptions or push_enabled.
--    Telegram stays the only channel.
--
-- 2. profiles.birth_time_unknown: the «точний час не знаю» mark. The person
--    sets it on the account page, so it gets the same column-level grant as
--    the other personal fields in 0008.
--
-- 3. profiles.blocked_at / blocked_reason: the admin blocks an account and
--    types the reason by hand. Only the server (service role) writes them:
--    there is no grant to `authenticated`, so nobody can unblock themselves
--    through the public API. People can still read their own row (policy
--    "profiles read own"), which is how the account page shows the reason.
--
-- APPLY AFTER deploying the code that ships with this migration: the older
-- code still writes push_enabled. The new code works with and without it:
-- a profile save retries without birth_time_unknown, and the admin's block
-- button says the migration is missing.
--
-- Apply via Supabase Dashboard → SQL Editor → paste & Run. Idempotent.
-- Requires migration 0008.
-- ============================================================================

-- ── 1. Browser notifications removed ──────────────────────────────────────
drop table if exists public.push_subscriptions;
alter table public.notification_prefs drop column if exists push_enabled;

-- ── 2. «Точний час не знаю» ───────────────────────────────────────────────
alter table public.profiles
  add column if not exists birth_time_unknown boolean not null default false;

grant update (birth_time_unknown) on public.profiles to authenticated;

-- ── 3. Blocked accounts ───────────────────────────────────────────────────
alter table public.profiles
  add column if not exists blocked_at     timestamptz,
  add column if not exists blocked_reason text
    constraint profiles_blocked_reason_length check (char_length(blocked_reason) <= 1000);
