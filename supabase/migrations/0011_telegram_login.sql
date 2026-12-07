-- ============================================================================
-- 0011 — Sign-in with Telegram (owner 2026-12-07: Telegram, Google, email).
--
-- One row per attempt to sign in through the bot:
--   1. The sign-in page asks the server for an attempt. The server writes a
--      row and gives that browser a secret in an httpOnly cookie; only the
--      SHA-256 of the secret is kept here.
--   2. The person opens t.me/<bot>?start=login_<id> and presses
--      «Увійти на сайт»: the webhook writes their Telegram id and the time.
--   3. The page that started the attempt asks again with its cookie, and the
--      server signs it in. The row is then used up.
-- An attempt can be confirmed for 10 minutes. Rows older than a day are
-- deleted by the server whenever a new attempt starts.
--
-- Server only (service role): RLS on and no access for the public API, as
-- rate_limits in 0008.
--
-- Also an index for finding a profile by its Telegram chat, which every
-- sign-in through Telegram does.
--
-- Apply via Supabase Dashboard → SQL Editor → paste & Run. Idempotent.
-- Apply BEFORE deploying the code that uses it: until then the sign-in page
-- simply does not offer Telegram (the attempt cannot be written).
-- ============================================================================

create table if not exists public.telegram_login_requests (
  id                 text primary key check (id ~ '^[A-Za-z0-9_-]{16,48}$'),
  secret_hash        text not null check (secret_hash ~ '^[0-9a-f]{64}$'),
  lang               text not null default 'uk' check (lang in ('uk', 'ru', 'en')),
  created_at         timestamptz not null default now(),
  expires_at         timestamptz not null default (now() + interval '10 minutes'),
  telegram_id        bigint,
  telegram_username  text check (telegram_username is null or length(telegram_username) <= 64),
  approved_at        timestamptz,
  consumed_at        timestamptz
);

comment on table public.telegram_login_requests is
  'Attempts to sign in with Telegram (0011). Server only; rows are deleted after a day.';

create index if not exists idx_tg_login_created
  on public.telegram_login_requests (created_at);

alter table public.telegram_login_requests enable row level security;

drop policy if exists "tg login no client access" on public.telegram_login_requests;
create policy "tg login no client access" on public.telegram_login_requests
  for all to anon, authenticated
  using (false) with check (false);

revoke all on public.telegram_login_requests from anon, authenticated;

-- ── Finding the account of a Telegram user ────────────────────────────────
create index if not exists idx_profiles_telegram_chat
  on public.profiles (telegram_chat_id)
  where telegram_chat_id is not null;
