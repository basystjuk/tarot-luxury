-- ============================================================================
-- 0012 — Two accounts of one person become one (C24, C25; owner 2026-12-09:
-- «потрібно передбачити оновлення даних чи злиття для тих, хто вже раніше
-- реєструвався до нової системи входу»).
--
-- How a person gets two accounts: they sign in with Telegram, and the site
-- makes an account with a placeholder address (lib/auth/telegram-login-shared.ts),
-- while they already had one with their email from before; or the other way
-- round. The server merges them only after the person has proved both are
-- theirs:
--   • «Пошта для входу» in the Telegram account's cabinet: signed in to that
--     account, plus the code from the letter for the email account;
--   • «Підключити Telegram» in the email account's cabinet: signed in to that
--     account, plus, in their own Telegram chat (the only way into the
--     account made by that Telegram), the link and then «Так, обʼєднати»
--     under a question that shows whose account the link leads to — the link
--     alone may be someone else's.
-- Then this function moves everything of the first account (p_from) into the
-- second (p_into), in one transaction, and the server deletes the first
-- account through the Supabase admin API; what is left of it cascades away.
--
-- What wins when both have something:
--   profile        — the target's fields stay, its empty ones are filled from
--                    the source. Birth data goes as a whole (date, time,
--                    place, coordinates…), so the date of one never meets the
--                    place of the other. Telegram moves when the target has
--                    none. A block by the admin stays, whichever side had it.
--   card journal   — the source's days that the target does not have.
--   notifications  — the source's settings, when the target never changed
--                    its own (untouched: its row is as old as the profile).
--   send log       — moves; Telegram link tokens are dropped.
--
-- Server only: clients can neither execute nor call it through the API.
-- Apply via Supabase Dashboard → SQL Editor → paste & Run. Idempotent.
-- Apply BEFORE deploying the code that uses it: until then «Додати пошту»
-- answers that it cannot merge, and nothing changes.
-- ============================================================================

create or replace function public.merge_accounts(p_from uuid, p_into uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  src public.profiles%rowtype;
  dst public.profiles%rowtype;
  take_birth boolean;
  take_telegram boolean;
  take_prefs boolean;
  moved_days integer;
begin
  if p_from is null or p_into is null or p_from = p_into then
    raise exception 'merge_accounts: two different accounts are needed' using errcode = '22023';
  end if;

  -- Both rows locked in one order, so two merges at once cannot deadlock.
  perform 1 from public.profiles where id in (p_from, p_into) order by id for update;
  select * into src from public.profiles where id = p_from;
  if not found then
    raise exception 'merge_accounts: no profile %', p_from using errcode = 'P0002';
  end if;
  select * into dst from public.profiles where id = p_into;
  if not found then
    raise exception 'merge_accounts: no profile %', p_into using errcode = 'P0002';
  end if;

  take_birth := dst.birth_date is null and src.birth_date is not null;
  take_telegram := dst.telegram_chat_id is null and src.telegram_chat_id is not null;

  -- The source lets its Telegram go first: one chat, one account
  -- (lib/telegram/link.ts).
  update public.profiles
     set telegram_chat_id = null, telegram_username = null,
         subscribed_to_channel = false, channel_checked_at = null
   where id = p_from;

  update public.profiles set
    display_name          = coalesce(dst.display_name, src.display_name),
    full_name             = coalesce(dst.full_name, src.full_name),
    birth_date            = case when take_birth then src.birth_date            else dst.birth_date end,
    birth_time            = case when take_birth then src.birth_time            else dst.birth_time end,
    birth_time_unknown    = case when take_birth then src.birth_time_unknown    else dst.birth_time_unknown end,
    birth_place           = case when take_birth then src.birth_place           else dst.birth_place end,
    birth_lat             = case when take_birth then src.birth_lat             else dst.birth_lat end,
    birth_lon             = case when take_birth then src.birth_lon             else dst.birth_lon end,
    birth_tz              = case when take_birth then src.birth_tz              else dst.birth_tz end,
    natal_moon_lon        = case when take_birth then src.natal_moon_lon        else dst.natal_moon_lon end,
    natal_formula_version = case when take_birth then src.natal_formula_version else dst.natal_formula_version end,
    tz                    = coalesce(dst.tz, src.tz),
    telegram_chat_id      = case when take_telegram then src.telegram_chat_id      else dst.telegram_chat_id end,
    telegram_username     = case when take_telegram then src.telegram_username     else dst.telegram_username end,
    subscribed_to_channel = case when take_telegram then src.subscribed_to_channel else dst.subscribed_to_channel end,
    channel_checked_at    = case when take_telegram then src.channel_checked_at    else dst.channel_checked_at end,
    blocked_at            = coalesce(dst.blocked_at, src.blocked_at),
    blocked_reason        = case when dst.blocked_at is not null then dst.blocked_reason else src.blocked_reason end,
    created_at            = least(dst.created_at, src.created_at)
  where id = p_into;

  -- Card journal: one card a day, so a day the target has stays the target's.
  update public.tarot_history h
     set user_id = p_into
   where h.user_id = p_from
     and not exists (select 1 from public.tarot_history t where t.user_id = p_into and t.day = h.day);
  get diagnostics moved_days = row_count;

  -- Notification settings. The row is made together with the profile
  -- (trg_profile_prefs, 0002), so a row no newer than its profile was never
  -- changed: then the source's settings, chosen by the person, are taken.
  select exists (select 1 from public.notification_prefs where user_id = p_from)
     and not exists (select 1 from public.notification_prefs
                      where user_id = p_into and updated_at > dst.created_at)
    into take_prefs;
  if take_prefs then
    delete from public.notification_prefs where user_id = p_into;
    update public.notification_prefs set user_id = p_into where user_id = p_from;
  end if;

  -- What was already sent stays known, so nothing is sent twice.
  update public.notification_log l
     set user_id = p_into
   where l.user_id = p_from
     and not exists (select 1 from public.notification_log t
                      where t.user_id = p_into and t.kind = l.kind and t.key = l.key);

  delete from public.telegram_link_tokens where user_id = p_from;

  return jsonb_build_object(
    'days_moved', moved_days,
    'birth_from_source', take_birth,
    'telegram_from_source', take_telegram,
    'prefs_from_source', take_prefs
  );
end;
$$;

comment on function public.merge_accounts(uuid, uuid) is
  'Moves everything of account p_from into p_into (C25). Server only; the server deletes p_from afterwards.';

-- New functions in public are executable by everyone by default (PUBLIC, and
-- Supabase's default privileges for anon and authenticated).
revoke all on function public.merge_accounts(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_accounts(uuid, uuid) to service_role;
