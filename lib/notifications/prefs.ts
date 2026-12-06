/**
 * Telegram notification settings: one list for the account page, its API and
 * the morning cron.
 *
 * Owner, 2026-12-05: the account page shows only the settings of the Studio
 * tools that are on, the general ones first. A tool switched off in the admin
 * hides its settings, and the cron stops sending its messages (they link to
 * the tool). Both come back when the tool is switched on again; what the
 * person chose is kept in the database meanwhile.
 */

import type { ToolId } from "../tools-config"; // relative: `npm test` runs this under plain node

export type NotifPrefKey =
  | "ellen_news"
  | "weekly_card"
  | "daily_card"
  | "eclipse_alerts"
  | "lunar_return"
  | "moon_phase_peaks"
  | "daily_horoscope"
  | "mercury_retrograde"
  | "solar_return";

export type NotifPrefs = Record<NotifPrefKey, boolean>;

/** The order of the account page: general first, then by tool. */
export const NOTIF_PREF_KEYS: readonly NotifPrefKey[] = [
  "ellen_news",
  "weekly_card",
  "daily_card",
  "eclipse_alerts",
  "moon_phase_peaks",
  "lunar_return",
  "daily_horoscope",
  "mercury_retrograde",
  "solar_return",
];

/**
 * The Studio tool a setting belongs to: the tool its message links to.
 * null = general, not tied to a tool (Ellen's own messages); shown first.
 */
export const PREF_TOOL: Record<NotifPrefKey, ToolId | null> = {
  ellen_news: null,
  weekly_card: "daily-card",
  daily_card: "daily-card",
  eclipse_alerts: "moon-phase",
  lunar_return: "moon-phase",
  moon_phase_peaks: "moon-phase",
  daily_horoscope: "horoscope",
  mercury_retrograde: "horoscope",
  solar_return: "natal-chart",
};

/**
 * Settings the cron does not send yet, so the account page does not offer
 * them: a new message waits here for the owner's «так» to its text and
 * audience (CLAUDE.md rule 8), or a switch would promise a message that never
 * comes. Empty since 2026-12-06, when the owner approved the daily card:
 * «Перемикач в кабінеті має бути. за замовчуванням має стояти вимкненим»
 * (off by default: migration 0002 and PREF_DEFAULTS below).
 */
export const NOT_SENT_YET: ReadonlySet<NotifPrefKey> = new Set<NotifPrefKey>();

/** What the database gives a new row (migrations 0002, 0003, 0004). */
export const PREF_DEFAULTS: NotifPrefs = {
  ellen_news: true,
  weekly_card: true,
  daily_card: false,
  eclipse_alerts: true,
  lunar_return: true,
  moon_phase_peaks: false,
  daily_horoscope: true,
  mercury_retrograde: true,
  solar_return: true,
};

/** Is the setting live: offered on the account page and sent by the cron? */
export function prefIsLive(key: NotifPrefKey, toolOn: (id: ToolId) => boolean): boolean {
  if (NOT_SENT_YET.has(key)) return false;
  const tool = PREF_TOOL[key];
  return tool === null || toolOn(tool);
}

/** A database row (or nothing) as a full set of settings. */
export function prefsFromRow(row: Partial<Record<string, unknown>> | null | undefined): NotifPrefs {
  const out = { ...PREF_DEFAULTS };
  if (!row) return out;
  for (const key of NOTIF_PREF_KEYS) {
    const v = row[key];
    if (typeof v === "boolean") out[key] = v;
  }
  return out;
}

/**
 * The hour and the language of the messages (migration 0010, task C20): what
 * the account page may save besides the switches.
 */
export type NotifTiming = { notify_hour?: number; notify_lang?: "uk" | "ru" | "en" };

/**
 * A request body as the fields the API saves: known switches as booleans, an
 * hour as a whole number 0–23, a language as uk / ru / en. Anything else is
 * dropped, so a wrong value never reaches the database.
 */
export function cleanPrefsPatch(body: Record<string, unknown>): Partial<NotifPrefs> & NotifTiming {
  const out: Partial<NotifPrefs> & NotifTiming = {};
  for (const key of NOTIF_PREF_KEYS) {
    if (typeof body[key] === "boolean") out[key] = body[key] as boolean;
  }
  const h = body.notify_hour;
  if (typeof h === "number" && Number.isInteger(h) && h >= 0 && h <= 23) out.notify_hour = h;
  const l = body.notify_lang;
  if (l === "uk" || l === "ru" || l === "en") out.notify_lang = l;
  return out;
}

/** Has the row the hour and language columns, i.e. is migration 0010 applied? */
export function hasTimingColumns(row: Partial<Record<string, unknown>> | null | undefined): boolean {
  return !!row && "notify_hour" in row && "notify_lang" in row;
}
