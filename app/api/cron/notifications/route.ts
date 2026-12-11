/**
 * GET /api/cron/notifications
 *
 * Hourly job that fans out personalised Telegram notifications. Started by
 * GitHub Actions every hour (.github/workflows/notifications-hourly.yml) and
 * by the daily Vercel Cron (vercel.json) as a backup. Verified by a
 * CRON_SECRET header to keep it from being triggered by the public.
 *
 * Everyone gets their messages at 08:00 Kyiv time for now (owner
 * 2026-12-11; the hour choice is BACKLOG C27), in the language they chose in
 * the cabinet (task C20, lib/notifications/schedule.ts and messages.ts).
 * Before migration 0010 nobody has chosen a language: Ukrainian for everyone.
 *
 * Categories evaluated each run (per-user, per-preference toggle):
 *   1. eclipse_alerts  — a real eclipse within 36h of "now" (Meeus ch.54)
 *   2. lunar_return    — user's natal Moon return within next 36h
 *   3. weekly_card     — Mondays only; gentle reminder the weekly card refreshed
 *   4. daily_card      — every day; a reminder to draw the card of the day.
 *                        Off by default: only those who switch it on get it
 *   5. moon_phase_peaks — exact New / Full Moon within next 36h
 *   (plus solar_return, mercury_retrograde and daily_horoscope, below)
 *
 * Telegram is the only channel: browser notifications were removed on the
 * owner's word (2026-12-05). A kind is sent only while the Studio tool it
 * links to is on in the admin (lib/notifications/prefs.ts), and never to a
 * blocked account.
 *
 * Deduplication: before a send, the job claims a notification_log row with
 * a unique (user_id, kind, key), where key encodes the event date (e.g.
 * "eclipse:2026-08-12"). A second run that overlaps the first (GitHub and
 * Vercel at the same hour) cannot claim it again, and the later runs of
 * the person's window skip it. A failed send gives the claim back.
 *
 * Errors per user are caught and logged — one failure shouldn't abort
 * the whole batch.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { sendMessage, isTelegramConfigured } from "@/lib/telegram/bot";
import {
  dateToJD, calcPlanetDeg, findNextLunarReturn, jdToDate,
  findEclipseWithin, type Eclipse,
} from "@/lib/astro/calculations";
import { computeNatalSnapshot } from "@/lib/astro/natal-snapshot";
import { buildDayReading, formatHM, calcPersonalDay, localDayFor } from "@/lib/astro/horoscope";
import { computeNatalMoonLon } from "@/app/[lang]/studio/moon-phase/_natal";
import { ianaToOffsetHours } from "@/lib/astro/timezone";
import { isStale } from "@/lib/astro/version";
import { STUDIO_ZONE } from "@/lib/time/day";
import { getCachedPublicContent } from "@/lib/public-content";
import { isToolEnabled, type ToolId } from "@/lib/tools-config";
import { prefIsLive, prefsFromRow, type NotifPrefKey } from "@/lib/notifications/prefs";
import {
  dailyCardMessage, dailyHoroscopeMessage, eclipseMessage, localDay, lunarReturnMessage,
  mercuryRetroMessage, notifLangOf, phasePeakMessage, solarReturnMessage, weeklyCardMessage,
  type NotifLang,
} from "@/lib/notifications/messages";
import { FIXED_NOTIFY_HOUR, FIXED_NOTIFY_ZONE, slotMoment } from "@/lib/notifications/schedule";

export const maxDuration = 60; // up to a minute — many small Telegram calls

// ── Auth ───────────────────────────────────────────────────────────────────
function isAuthorised(req: NextRequest): boolean {
  // Vercel Cron sends Authorization: Bearer <CRON_SECRET> automatically
  // when the secret is set in the project's env vars.
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization") ?? "";
  return auth === `Bearer ${secret}`;
}

// ── Astro helpers ──────────────────────────────────────────────────────────

/** How far ahead we look for astro events — one cron run's worth plus slack. */
const HORIZON_HOURS = 36;

interface EclipseAlert {
  eclipse: Eclipse;
  hoursAhead: number;
}

/**
 * The next eclipse worth telling people about, within HORIZON_HOURS.
 *
 * The geometry lives in lib/astro/calculations (findEclipseWithin) — it
 * returns the exact instant of the eclipse, not the moment we noticed it.
 *
 * Penumbral lunar eclipses are filtered out by owner's decision (2026-08-12):
 * the Moon passes through the faint outer shadow only, nothing is visible to
 * the naked eye, and announcing one invites "I looked and saw nothing".
 *
 * Each person is handled once a day, at their hour, against a 36h horizon,
 * so every eclipse is caught with 12–36h of lead time — never "in 0 hours",
 * never after the fact.
 */
function findEclipseAlert(fromJd: number): EclipseAlert | null {
  const eclipse = findEclipseWithin(fromJd, HORIZON_HOURS);
  if (!eclipse) return null;
  if (eclipse.type === "lunar" && eclipse.kind === "penumbral") return null;
  return { eclipse, hoursAhead: Math.round((eclipse.jd - fromJd) * 24) };
}

/**
 * The zone a user's times are rendered in. profiles.tz is what they picked in
 * the cabinet; Kyiv is the fallback for everyone who never picked one, which
 * is exactly the behaviour every user had before the column existed.
 */
const FALLBACK_ZONE = STUDIO_ZONE;
function zoneOf(profile: { tz?: string | null }): string {
  return profile.tz || FALLBACK_ZONE;
}

/** Is today Monday where the user lives? */
function isMondayIn(now: Date, tz: string): boolean {
  const wd = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" })
    .format(now);
  return wd === "Mon";
}

/** Distance in degrees from full or new moon (whichever is closer) within next 36h. */
function findUpcomingPhasePeak(fromJd: number): { type: "new" | "full"; date: Date; hoursAhead: number } | null {
  for (let hour = 0; hour < 36; hour++) {
    const jd = fromJd + hour / 24;
    const sunLon  = calcPlanetDeg(0, jd);
    const moonLon = calcPlanetDeg(1, jd);
    const elong = ((moonLon - sunLon) % 360 + 360) % 360;
    if (elong < 0.5 || elong > 359.5) return { type: "new",  date: jdToDate(jd), hoursAhead: hour };
    if (Math.abs(elong - 180) < 0.5)    return { type: "full", date: jdToDate(jd), hoursAhead: hour };
  }
  return null;
}

/**
 * Detect a planetary "station" — the moment a planet's apparent motion
 * changes direction (direct→retrograde or retrograde→direct) — within the
 * next `hours`. We sample the geocentric longitude at 6-hour steps and
 * watch for the daily-motion sign to flip. Returns the first flip found.
 *
 * Signed daily motion is estimated by central difference. A sign change
 * between consecutive samples brackets a station.
 */
function findPlanetStation(
  planetIdx: number, fromJd: number, hours: number,
): { kind: "retrograde" | "direct"; date: Date; hoursAhead: number } | null {
  const step = 6 / 24;                       // 6-hour sampling
  const dh   = 0.5;                           // half-day for the derivative
  function motion(jd: number): number {
    let d = calcPlanetDeg(planetIdx, jd + dh) - calcPlanetDeg(planetIdx, jd - dh);
    // Unwrap the 0/360 seam so a forward planet near 360→0 isn't read as huge negative.
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  }
  let prev = motion(fromJd);
  for (let h = step * 24; h <= hours; h += step * 24) {
    const jd = fromJd + h / 24;
    const cur = motion(jd);
    if (prev === 0) { prev = cur; continue; }
    if ((prev > 0 && cur < 0) || (prev < 0 && cur > 0)) {
      return {
        kind: cur < 0 ? "retrograde" : "direct",
        date: jdToDate(jd),
        hoursAhead: Math.round(h),
      };
    }
    prev = cur;
  }
  return null;
}

/** Is `birthDate` (YYYY-MM-DD) the user's birthday today, where they live? */
function isBirthdayIn(birthDate: string | null, now: Date, tz: string): boolean {
  if (!birthDate) return false;
  const [, mo, d] = birthDate.split("-");
  const todayMd = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, month: "2-digit", day: "2-digit",
  }).format(now); // "MM-DD"
  return todayMd === `${mo}-${d}`;
}

// The texts of the messages, in three languages: lib/notifications/messages.ts.

// ── Send + log ─────────────────────────────────────────────────────────────

type ProfileRow = {
  id: string;
  telegram_chat_id: number | null;
  natal_moon_lon: number | null;
  display_name: string | null;
  full_name: string | null;
  birth_date: string | null;
  birth_time: string | null;
  birth_lat: number | null;
  birth_lon: number | null;
  birth_tz: string | null;
  /** Optional: absent until migration 0006 is applied. */
  tz?: string | null;
  /** Optional: absent until migration 0007 is applied. EPHEMERIS_VERSION that
   *  produced natal_moon_lon; lower than the current constant means stale. */
  natal_formula_version?: number | null;
  /** Optional: absent until migration 0009 is applied. Set = blocked by the admin. */
  blocked_at?: string | null;
};
type PrefsRow = { user_id: string } & Partial<Record<string, unknown>>;

const PROFILE_COLS_PRE_0006 =
  "id, telegram_chat_id, natal_moon_lon, display_name, full_name, birth_date, birth_time, birth_lat, birth_lon, birth_tz";
const PROFILE_COLS_PRE_0007 = `${PROFILE_COLS_PRE_0006}, tz`;
const PROFILE_COLS_PRE_0009 = `${PROFILE_COLS_PRE_0007}, natal_formula_version`;
const PROFILE_COLS = `${PROFILE_COLS_PRE_0009}, blocked_at`;

/**
 * Select profiles, surviving a deploy that lands before migration 0006, 0007 or 0009.
 *
 * Selecting a column Postgres doesn't have fails the whole query, which here
 * would mean zero profiles and every notification silently stopping — the
 * worst possible failure for a job nobody watches. So we walk down a ladder,
 * dropping the newest column at each step, and let the callers fall back to
 * their pre-migration behaviour (Kyiv for a missing `tz`, "treat the cache as
 * stale" for a missing `natal_formula_version`).
 */
async function selectProfiles(
  run: (cols: string) => PromiseLike<{ data: unknown; error: unknown }>,
): Promise<ProfileRow[]> {
  const full = await run(PROFILE_COLS);
  if (!full.error) return (full.data as ProfileRow[] | null) ?? [];
  console.warn("profiles: blocked_at missing (migration 0009 not applied?) — falling back", full.error);

  const pre0009 = await run(PROFILE_COLS_PRE_0009);
  if (!pre0009.error) return (pre0009.data as ProfileRow[] | null) ?? [];
  console.warn("profiles: natal_formula_version missing (migration 0007 not applied?) — falling back", pre0009.error);

  const pre0007 = await run(PROFILE_COLS_PRE_0007);
  if (!pre0007.error) return (pre0007.data as ProfileRow[] | null) ?? [];
  console.warn("profiles: tz column missing (migration 0006 not applied?) — falling back", pre0007.error);

  const legacy = await run(PROFILE_COLS_PRE_0006);
  return (legacy.data as ProfileRow[] | null) ?? [];
}

/**
 * The user's natal Moon longitude, never a stale one.
 *
 * `natal_moon_lon` is a cache stamped with the ephemeris version that filled
 * it. When the stamp is older than the current formulas we recompute from the
 * birth data instead of trusting it — the browser does the same on read, but
 * the cron runs whether or not the user ever opens the site again.
 */
function natalMoonLonOf(profile: ProfileRow): number | null {
  if (profile.natal_moon_lon != null && !isStale(profile.natal_formula_version)) {
    return profile.natal_moon_lon;
  }
  if (!profile.birth_date || !profile.birth_time || !profile.birth_tz) {
    // Nothing to recompute from — a stale number still beats no reading.
    return profile.natal_moon_lon;
  }
  try {
    return computeNatalMoonLon(profile.birth_date, profile.birth_time.slice(0, 5), profile.birth_tz);
  } catch {
    return profile.natal_moon_lon;
  }
}

/**
 * Build today's DayReading for a profile, if we have enough natal data.
 * Prefers a full natal snapshot (birth time + place); falls back to just
 * the stored natal Moon longitude so users who only gave a birth date
 * still get the lunar weather.
 */
function readingForProfile(profile: ProfileRow, now: Date, tzOffset: number, language: NotifLang) {
  const snap = computeNatalSnapshot({
    birth_date: profile.birth_date ?? undefined,
    birth_time: profile.birth_time ?? undefined,
    birth_lat:  profile.birth_lat ?? undefined,
    birth_lon:  profile.birth_lon ?? undefined,
    birth_tz:   profile.birth_tz ?? undefined,
  });
  const natal = snap
    ? { sun: snap.sun, moon: snap.moon, mercury: snap.mercury, venus: snap.venus,
        mars: snap.mars, jupiter: snap.jupiter, saturn: snap.saturn, asc: snap.asc, mc: snap.mc }
    : (() => { const m = natalMoonLonOf(profile); return m != null ? { moon: m } : undefined; })();
  if (!natal) return null;

  // `now` is the anchor; buildDayReading derives the user's own calendar day
  // from tzOffset, so nobody gets yesterday's or tomorrow's reading.
  const { y, m, d } = localDayFor(now, tzOffset);
  return buildDayReading({
    date: now,
    tzOffsetHours: tzOffset,
    language,
    natal,
    // The web page feeds Personal Day too; without it the Telegram teaser and
    // the page it links to described the same day differently.
    numerology: profile.birth_date
      ? { personalDay: calcPersonalDay(profile.birth_date, y, m, d) ?? undefined }
      : undefined,
    // No firstName on purpose: the Telegram message already opens with
    // "Доброго ранку, <name>!", and buildTheme would prefix the name a
    // second time — "Доброго ранку Сергій! Сергій, день внутрішнього тиску".
  });
}

// ── Main handler ───────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  if (!isAuthorised(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isTelegramConfigured()) {
    return NextResponse.json({ skipped: "telegram_not_configured" });
  }
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no_supabase_admin" }, { status: 500 });

  // The tools that are on, as the site shows them. When the storage does not
  // answer, the last copy the pages used stays in use.
  const content = await getCachedPublicContent();
  const toolOn = (id: ToolId) => isToolEnabled(id, content.tools_enabled);
  const live = (key: NotifPrefKey) => prefIsLive(key, toolOn);

  // People linked to the bot. A blocked account gets nothing.
  const linked = await selectProfiles(cols => admin
    .from("profiles")
    .select(cols)
    .not("telegram_chat_id", "is", null));
  const profiles = linked.filter(p => !p.blocked_at);
  if (profiles.length === 0) {
    return NextResponse.json({ ok: true, sent_telegram: 0, eligible: 0, blocked: linked.length });
  }

  const userIds = profiles.map(p => p.id);
  const { data: prefsRows } = await admin
    .from("notification_prefs")
    .select("*")
    .in("user_id", userIds);
  const prefsMap = new Map<string, PrefsRow>(
    (prefsRows as PrefsRow[] | null)?.map(p => [p.user_id, p]) ?? [],
  );

  const now = new Date();
  const nowJd = dateToJD(
    now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate(),
    now.getUTCHours(), now.getUTCMinutes(), 0,
  );

  // Global astro events (same for everyone) — compute once.
  const eclipseAlert = findEclipseAlert(nowJd);
  const phasePeak = findUpcomingPhasePeak(nowJd);
  const mercuryStation = findPlanetStation(2, nowJd, 36); // idx 2 = Mercury

  let sentCount = 0;

  let outOfHour = 0;
  // One hour for everyone for now: 08:00 Kyiv (lib/notifications/schedule.ts).
  // `slot` is a moment inside that hour; "today" is read from it, so a late
  // run in the window still belongs to the morning's day.
  const slot = slotMoment(now, FIXED_NOTIFY_ZONE, FIXED_NOTIFY_HOUR);

  /**
   * Sends one kind of message to one person, once. The notification_log row
   * is claimed first: its (user_id, kind, key) is unique, so a run that
   * overlaps this one, or a later run of the same window, gets a duplicate-
   * key error and sends nothing. A failed send gives the row back, so the
   * next run of the window tries again. */
  async function dispatch(
    userId: string, chatId: number | null,
    kind: string, key: string,
    tg: () => string,
    payloadMeta: unknown,
  ): Promise<void> {
    if (!chatId || !admin) return;
    const claim = await admin.from("notification_log").insert({
      user_id: userId, kind, key, payload: payloadMeta,
    });
    if (claim.error) {
      // 23505 = already sent (or being sent by another run). Anything else is
      // logged by code only: the message can repeat what was written.
      if (claim.error.code !== "23505") console.error("notification_log claim", kind, claim.error.code);
      return;
    }
    if (await sendMessage(chatId, tg())) {
      sentCount++;
    } else {
      await admin.from("notification_log").delete()
        .eq("user_id", userId).eq("kind", kind).eq("key", key);
    }
  }

  for (const profile of profiles) {
    const row = prefsMap.get(profile.id);
    if (!row) continue;
    // Each setting counts only while its tool is on (lib/notifications/prefs.ts).
    const prefs = prefsFromRow(row);
    const wants = (key: NotifPrefKey) => prefs[key] && live(key);
    const chatId = profile.telegram_chat_id ?? null;
    // Everything below renders in the user's own zone; "today" and the
    // day's slot grid are theirs too, not Kyiv's.
    const tz = zoneOf(profile);
    if (!slot) { outOfHour++; continue; }
    const lang = notifLangOf(row.notify_lang);
    const tzOffset = ianaToOffsetHours(slot, tz);
    const isMonday = isMondayIn(slot, tz);

    try {
      // ── Eclipse alert ─────────────────────────────────────────────────
      if (eclipseAlert && wants("eclipse_alerts")) {
        const { eclipse } = eclipseAlert;
        // Keyed on the eclipse's own date, which is fixed — so the runs on
        // either side of it dedupe against each other instead of resending.
        const key = `eclipse:${eclipse.date.toISOString().slice(0, 10)}`;
        await dispatch(profile.id, chatId, "eclipse", key,
          () => eclipseMessage(eclipse, eclipseAlert.hoursAhead, tz, lang),
          { type: eclipse.type, kind: eclipse.kind });
      }

      // ── Lunar Return ─────────────────────────────────────────────────
      const lunarReturnMoon = wants("lunar_return") ? natalMoonLonOf(profile) : null;
      if (lunarReturnMoon != null) {
        const returnJd = findNextLunarReturn(lunarReturnMoon, nowJd);
        const hoursAhead = (returnJd - nowJd) * 24;
        if (hoursAhead >= 0 && hoursAhead <= 36) {
          const when = jdToDate(returnJd);
          const key = `lunar_return:${when.toISOString().slice(0, 10)}`;
          await dispatch(profile.id, chatId, "lunar_return", key,
            () => lunarReturnMessage(when, tz, lang),
            { when: when.toISOString() });
        }
      }

      // ── Weekly card (Mondays) ────────────────────────────────────────
      if (isMonday && wants("weekly_card")) {
        const key = `weekly:${localDay(slot, tz)}`;
        await dispatch(profile.id, chatId, "weekly_card", key,
          () => weeklyCardMessage(lang),
          {});
      }

      // ── Card of the day (every day) ──────────────────────────────────
      // Keyed on the person's own date: one a day, and a re-run the same
      // day does not ping again.
      if (wants("daily_card")) {
        const key = `daily_card:${localDay(slot, tz)}`;
        await dispatch(profile.id, chatId, "daily_card", key,
          () => dailyCardMessage(lang),
          {});
      }

      // ── New / Full Moon peaks ────────────────────────────────────────
      if (phasePeak && wants("moon_phase_peaks")) {
        const moonLonAt = calcPlanetDeg(1, dateToJD(
          phasePeak.date.getUTCFullYear(), phasePeak.date.getUTCMonth() + 1,
          phasePeak.date.getUTCDate(), phasePeak.date.getUTCHours(),
          phasePeak.date.getUTCMinutes(), 0,
        ));
        const signIdx = Math.floor(((moonLonAt % 360) + 360) % 360 / 30);
        const key = `phase_${phasePeak.type}:${phasePeak.date.toISOString().slice(0, 10)}`;
        await dispatch(profile.id, chatId, "moon_phase_peak", key,
          () => phasePeakMessage(phasePeak, signIdx, tz, lang),
          { type: phasePeak.type, signIdx });
      }

      // ── Solar Return (birthday) ──────────────────────────────────────
      if (wants("solar_return") && isBirthdayIn(profile.birth_date, slot, tz)) {
        const year = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric" }).format(slot);
        const key = `solar:${year}`;
        await dispatch(profile.id, chatId, "solar_return", key,
          () => solarReturnMessage(profile.display_name, lang),
          { year });
      }

      // ── Mercury retrograde / direct station ──────────────────────────
      if (mercuryStation && wants("mercury_retrograde")) {
        const key = `mercury_${mercuryStation.kind}:${mercuryStation.date.toISOString().slice(0, 10)}`;
        await dispatch(profile.id, chatId, "mercury_retrograde", key,
          () => mercuryRetroMessage(mercuryStation, tz, lang),
          { kind: mercuryStation.kind });
      }

      // ── Daily Horoscope — turbulent days ONLY ────────────────────────
      //
      // "Flowing" days used to ping too (owner's call 2026-08-12 to stop).
      // Measured over 180 days, flowing + turbulent fired on 82% of days,
      // which is not the "standout days only" the cabinet promises, and
      // tightening the astrological threshold barely moved it (81%) — the
      // engine finds something supportive almost every day.
      //
      // The two messages are also not equally worth sending. Turbulent
      // carries an instruction ("guard your boundaries, don't rush");
      // flowing is praise with no action attached. And the risk is
      // asymmetric: a promised "day of flow" that goes badly costs more
      // trust than a warned-about heavy day that passes quietly.
      //
      // Flowing days still render on the website — we just stop pinging.
      if (wants("daily_horoscope")) {
        const reading = readingForProfile(profile, slot, tzOffset, lang);
        if (reading && reading.quality === "turbulent") {
          const top = reading.windowsOfLuck[0];
          const topWindow = top ? `${formatHM(top.startMinutes)}–${formatHM(top.endMinutes)}` : null;
          const key = `horoscope:${reading.isoDate}`;
          await dispatch(profile.id, chatId, "daily_horoscope", key,
            () => dailyHoroscopeMessage(reading.theme, topWindow, lang),
            { quality: reading.quality });
        }
      }

    } catch (e) {
      console.error("cron user error", profile.id, e);
    }
  }

  return NextResponse.json({
    ok: true,
    eligible: profiles.length,
    // Linked people whose hour this run is not (they get theirs later).
    out_of_hour: outOfHour,
    blocked: linked.length - profiles.length,
    sent_telegram: sentCount,
    eclipse_today: !!eclipseAlert,
    phase_peak_today: !!phasePeak,
    // No is_monday here any more — weekday is evaluated per user's zone.
  });
}
