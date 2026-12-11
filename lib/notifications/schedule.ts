/**
 * When the notifications job sends to a person (task C20, owner's message
 * 2026-12-06): «за замовчуванням 9 по києву, а коли вмикається, то можна
 * змінити час».
 *
 * The job runs every hour (GitHub Actions, plus the daily Vercel cron). Each
 * person has an hour, 0–23, in their own zone (profiles.tz; Kyiv when empty),
 * 9 by default. A run handles a person when their local hour is that hour or
 * up to SEND_WINDOW_HOURS − 1 hours later: hourly schedules on GitHub start
 * late or skip a run now and then, and the later runs of the window catch it.
 * The send log (one row per person, kind and key) stops the next runs of the
 * window from sending the same message again.
 *
 * Pure, relative imports only: checked by `npm test` (lib/__sanity__/account.ts).
 */

export const DEFAULT_NOTIFY_HOUR = 9;
export const SEND_WINDOW_HOURS = 3;

/**
 * For now one hour for everyone (owner 2026-12-11: «зміни поки запуск
 * повідомлень на 8 год по києву щодня без можливості вибирати годину»).
 * GitHub ran the "hourly" workflow only 1–3 times a day, so a chosen hour
 * was mostly missed; the daily Vercel crons (vercel.json, 05:00 and 06:00
 * UTC: 08:xx Kyiv in summer and in winter) hit this one. The stored
 * notify_hour stays in the database for the hour choice (BACKLOG C27).
 */
export const FIXED_NOTIFY_HOUR = 8;
export const FIXED_NOTIFY_ZONE = "Europe/Kyiv";

/** A stored hour, or 9 when there is none or it is out of range. */
export function notifyHourOf(v: unknown): number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 23 ? v : DEFAULT_NOTIFY_HOUR;
}

/** The hour of the day (0–23) at `now` in the zone. */
export function localHour(now: Date, tz: string): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now);
  return Number(h) % 24;
}

/**
 * If this run falls in the person's window, a moment inside their slot: the
 * same minute, `lateBy` hours earlier, which is in their chosen hour of the
 * same local day. Everything that depends on "today" (the card-of-the-day
 * key, Monday, the birthday, the horoscope) is read from it, so a run just
 * after midnight that still belongs to yesterday's 23:00 slot does not count
 * as a new day. Null outside the window.
 */
export function slotMoment(now: Date, tz: string, notifyHour: number): Date | null {
  const lateBy = (localHour(now, tz) - notifyHour + 24) % 24;
  if (lateBy >= SEND_WINDOW_HOURS) return null;
  return new Date(now.getTime() - lateBy * 3_600_000);
}
