/**
 * What a person may change in their profile (POST /api/account/profile), and
 * what each field may hold.
 *
 * Until R5 (2026-12-06) the route took any value of an allowed field as it
 * came: a name of a few megabytes, an object instead of a date. The database
 * refused some of those, and its error message, which repeats the value,
 * went to the log. Now the route lets through only text of a sane length,
 * finite numbers and a true/false mark. The limits sit well above what the
 * forms allow (`maxLength` 80 and 120 on the names), so no genuine save is
 * refused.
 */

export type ProfilePatch = {
  display_name?: string | null;
  full_name?: string | null;
  birth_date?: string | null;      // YYYY-MM-DD
  birth_time?: string | null;      // HH:MM
  birth_place?: string | null;
  birth_lat?: number | null;
  birth_lon?: number | null;
  birth_tz?: string | null;
  natal_moon_lon?: number | null;
  /** EPHEMERIS_VERSION that produced natal_moon_lon — see lib/astro/version.ts. */
  natal_formula_version?: number | null;
  telegram_username?: string | null;
  tz?: string | null;              // IANA zone the user lives in now
  /** «Точний час не знаю» (migration 0009): birth_time then holds 12:00. */
  birth_time_unknown?: boolean;
};

/** Text fields and their longest allowed value, after trimming. */
const TEXT_LIMITS = {
  display_name: 100,
  full_name: 200,
  birth_date: 10,
  birth_time: 8,
  birth_place: 300,
  birth_tz: 64,
  telegram_username: 64,
  tz: 64,
} as const;

const NUMBER_FIELDS = ["birth_lat", "birth_lon", "natal_moon_lon", "natal_formula_version"] as const;

/**
 * The fields of `body` a person may change, cleaned: text trimmed (empty
 * becomes null), numbers finite, the «time unknown» mark true or false, the
 * Telegram username without its @. Other keys are ignored. A field of the
 * wrong type or too long gives `{ error }` naming it, and nothing is saved.
 */
export function cleanProfilePatch(body: Record<string, unknown>): { patch: ProfilePatch } | { error: string } {
  const patch: Record<string, string | number | boolean | null> = {};

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (!(key in body)) continue;
    const value = body[key];
    if (value === null) { patch[key] = null; continue; }
    if (typeof value !== "string") return { error: `bad_${key}` };
    const text = value.trim();
    if (text.length > max) return { error: `too_long_${key}` };
    patch[key] = text || null;
  }

  for (const key of NUMBER_FIELDS) {
    if (!(key in body)) continue;
    const value = body[key];
    if (value === null) { patch[key] = null; continue; }
    if (typeof value !== "number" || !Number.isFinite(value)) return { error: `bad_${key}` };
    patch[key] = value;
  }

  if ("birth_time_unknown" in body) {
    if (typeof body.birth_time_unknown !== "boolean") return { error: "bad_birth_time_unknown" };
    patch.birth_time_unknown = body.birth_time_unknown;
  }

  if (typeof patch.telegram_username === "string") {
    patch.telegram_username = patch.telegram_username.replace(/^@/, "") || null;
  }

  return { patch: patch as ProfilePatch };
}
