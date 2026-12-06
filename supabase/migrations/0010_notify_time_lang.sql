-- ============================================================================
-- Card of the Day and other Telegram messages: the hour and the language each
-- person chooses in the account page (task C20, owner's message 2026-12-06):
-- «краще додати в кабінет час, коли надсилати сповіщення — за замовчуванням
-- 9 по києву … повідомлення мають надсилатись тією мовою, яка буде збережена
-- в кабінеті».
--
-- 1. notification_prefs.notify_hour: the local hour (0–23) in the person's
--    time zone (profiles.tz, Kyiv when empty). Default 9.
-- 2. notification_prefs.notify_lang: uk / ru / en. Empty = not chosen yet;
--    the account page then saves the language the page is open in, and the
--    job sends in Ukrainian until then.
--
-- Rights: nothing new. notification_prefs has row policies only ("prefs read
-- own", "prefs upsert own", "prefs update own" from 0002), no column grants,
-- so a person can change these two fields in their own row and nobody else's.
-- The checks below stop any value outside the ranges.
--
-- APPLY AFTER deploying the code that ships with this migration. The code
-- works without it: the job then sends at 9:00 in Ukrainian, as before.
--
-- Apply via Supabase Dashboard → SQL Editor → paste & Run. Idempotent.
-- ============================================================================

alter table public.notification_prefs
  add column if not exists notify_hour smallint not null default 9
    constraint notification_prefs_notify_hour_range check (notify_hour between 0 and 23),
  add column if not exists notify_lang text
    constraint notification_prefs_notify_lang_valid check (notify_lang in ('uk', 'ru', 'en'));
