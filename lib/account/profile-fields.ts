/**
 * What the Studio tools and the booking form take from the account.
 *
 * Owner, 2026-12-05: «вся інформація в кабінеті має автоматично підставлятись
 * в поля інструментів … і не дублюватись». One place, so every tool reads the
 * profile the same way. A tool fills only fields that are still empty, and the
 * person can still change them for one reading without touching the account.
 */

// Relative paths and no import from hooks/: `npm test` runs this file under
// plain node, without the browser (lib/__sanity__/account.ts).
import { dateToJD } from "../astro/calculations";
import { isCuspDate, sunSignAtJd, sunSignForDate } from "../astro/sun-sign";
import { localBirthOffsetHours } from "../astro/timezone";

/** The profile columns read here; the Profile of hooks/useProfile.ts fits it. */
export interface ProfileFields {
  display_name?: string | null;
  full_name?: string | null;
  birth_date?: string | null;
  birth_time?: string | null;
  birth_time_unknown?: boolean | null;
  birth_place?: string | null;
  birth_lat?: number | null;
  birth_lon?: number | null;
  birth_tz?: string | null;
  telegram_username?: string | null;
}

type ProfileLike = ProfileFields | null | undefined;

/** The first word of a name, for greetings and one-name fields. */
function firstWord(s: string | null | undefined): string {
  return (s ?? "").trim().split(/\s+/)[0] ?? "";
}

/** How the person asked to be addressed, else the first word of the full name. */
export function firstNameOf(p: ProfileLike): string {
  return (p?.display_name ?? "").trim() || firstWord(p?.full_name);
}

/** The full name (as at birth), else how the person asked to be addressed. */
export function fullNameOf(p: ProfileLike): string {
  return (p?.full_name ?? "").trim() || (p?.display_name ?? "").trim();
}

/** The birth date as numbers, or null. */
export function birthDateOf(p: ProfileLike): { y: number; m: number; d: number } | null {
  const match = (p?.birth_date ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** The person marked «точний час не знаю». */
export function birthTimeUnknown(p: ProfileLike): boolean {
  return p?.birth_time_unknown === true;
}

/**
 * "HH:MM" when the person knows their birth time; null when they left it out
 * or marked it unknown (then birth_time holds 12:00, a stand-in, not a fact).
 */
export function knownBirthTimeOf(p: ProfileLike): string | null {
  if (birthTimeUnknown(p)) return null;
  const match = (p?.birth_time ?? "").match(/^(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : null;
}

/**
 * The time the charts are drawn for: the known time, 12:00 when it is marked
 * unknown (the Ascendant and houses are then left out), else null.
 */
export function chartBirthTimeOf(p: ProfileLike): string | null {
  return knownBirthTimeOf(p) ?? (birthTimeUnknown(p) ? "12:00" : null);
}

/** The birth place with what the charts need, or null when it is incomplete. */
export function birthPlaceOf(p: ProfileLike): { label: string; lat: number; lon: number; tz: string | null } | null {
  if (!p?.birth_place || p.birth_lat == null || p.birth_lon == null) return null;
  return { label: p.birth_place, lat: p.birth_lat, lon: p.birth_lon, tz: p.birth_tz ?? null };
}

/** The Telegram username without the @, or "". */
export function telegramUsernameOf(p: ProfileLike): string {
  return (p?.telegram_username ?? "").trim().replace(/^@/, "");
}

/**
 * Sun sign index 0–11 (0 = Aries), or null without a birth date. On a day
 * when the Sun changes sign the hour decides: the known time and the birth
 * place's zone are used when there are both, noon otherwise
 * (lib/astro/sun-sign.ts).
 */
export function sunSignOf(p: ProfileLike): number | null {
  const date = birthDateOf(p);
  if (!date) return null;
  const { y, m, d } = date;
  const time = knownBirthTimeOf(p);
  if (time && p?.birth_tz && isCuspDate(y, m, d)) {
    const [h, mi] = time.split(":").map(Number);
    try {
      return sunSignAtJd(dateToJD(y, m, d, h, mi, localBirthOffsetHours(y, m, d, h, mi, p.birth_tz)));
    } catch {
      // An unknown zone: fall back to noon below.
    }
  }
  return sunSignForDate(y, m, d);
}
