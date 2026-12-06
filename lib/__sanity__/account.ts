/**
 * Sanity checks for what the account shares with the tools and the cron —
 * not a real test runner; runs as part of `npm test`. Sets process.exitCode
 * = 1 on any mismatch.
 */

import {
  NOTIF_PREF_KEYS, NOT_SENT_YET, PREF_DEFAULTS, PREF_TOOL, prefIsLive, prefsFromRow,
} from "../notifications/prefs";
import {
  birthDateOf, birthTimeUnknown, chartBirthTimeOf, firstNameOf, fullNameOf, knownBirthTimeOf, sunSignOf, telegramUsernameOf,
} from "../account/profile-fields";
import { BLOCK_REASON_MAX, blockNoticeHtml, blockNoticePlain, cleanBlockReason } from "../account/block-notice";
import { isCuspDate } from "../astro/sun-sign";
import { cleanProfilePatch } from "../account/profile-patch";
import { ALL_TOOL_IDS, type ToolId } from "../tools-config";

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    console.log(`  ok   ${label}`);
  } else {
    console.log(`  FAIL ${label}\n       got      ${a}\n       expected ${e}`);
    process.exitCode = 1;
  }
}

console.log("account / notifications sanity");

// ── Notification settings follow the tools ────────────────────────────────
eq("every setting is listed once", new Set(NOTIF_PREF_KEYS).size, NOTIF_PREF_KEYS.length);
eq("every setting has a tool (or none) and a default",
  NOTIF_PREF_KEYS.every((k) => k in PREF_TOOL && typeof PREF_DEFAULTS[k] === "boolean"), true);
eq("every tool named is a real tool",
  Object.values(PREF_TOOL).every((tool) => tool === null || ALL_TOOL_IDS.includes(tool)), true);

const only = (...on: ToolId[]) => (id: ToolId) => on.includes(id);
eq("today (Card of the Day and Banana on): Ellen's messages, the weekly card, the daily card",
  NOTIF_PREF_KEYS.filter((k) => prefIsLive(k, only("daily-card", "banana-tarot"))), ["ellen_news", "weekly_card", "daily_card"]);
eq("every tool off: only Ellen's messages", NOTIF_PREF_KEYS.filter((k) => prefIsLive(k, only())), ["ellen_news"]);
eq("Moon Guide on: eclipses, New/Full Moon, Lunar Return",
  NOTIF_PREF_KEYS.filter((k) => prefIsLive(k, only("moon-phase"))),
  ["ellen_news", "eclipse_alerts", "moon_phase_peaks", "lunar_return"]);
eq("nothing waits for the owner's text: the daily card was approved 2026-12-06", NOT_SENT_YET.size, 0);
eq("the daily card goes with its tool",
  [prefIsLive("daily_card", only("daily-card")), prefIsLive("daily_card", only("moon-phase"))], [true, false]);
eq("the daily card is off until the person switches it on", PREF_DEFAULTS.daily_card, false);

eq("no row: the database defaults", prefsFromRow(null), PREF_DEFAULTS);
eq("a row: its values, junk ignored",
  prefsFromRow({ weekly_card: false, ellen_news: "yes", push_enabled: true }),
  { ...PREF_DEFAULTS, weekly_card: false });

// ── What the tools take from the profile ──────────────────────────────────
eq("name: what to call you first", firstNameOf({ display_name: " Олена ", full_name: "Олена Білик" }), "Олена");
eq("name: else the first word of the full name", firstNameOf({ display_name: "", full_name: "Ганна  Тест" }), "Ганна");
eq("name: nothing without a profile", firstNameOf(null), "");
eq("full name: the full name first", fullNameOf({ display_name: "Аня", full_name: "Ганна Тест" }), "Ганна Тест");
eq("full name: else what to call you", fullNameOf({ display_name: "Аня", full_name: null }), "Аня");
eq("birth date as numbers", birthDateOf({ birth_date: "1990-05-04" }), { y: 1990, m: 5, d: 4 });
eq("a bad birth date is none", birthDateOf({ birth_date: "04.05.1990" }), null);
eq("known time, seconds dropped", knownBirthTimeOf({ birth_time: "10:20:00" }), "10:20");
eq("«time unknown»: no time, even with the 12:00 stand-in",
  knownBirthTimeOf({ birth_time: "12:00:00", birth_time_unknown: true }), null);
eq("charts: the known time", chartBirthTimeOf({ birth_time: "07:05:00" }), "07:05");
eq("charts: 12:00 when the time is marked unknown", chartBirthTimeOf({ birth_time: null, birth_time_unknown: true }), "12:00");
eq("charts: nothing when the time is simply missing", chartBirthTimeOf({ birth_time: null }), null);
eq("«time unknown» read only from true", birthTimeUnknown({ birth_time_unknown: null }), false);
eq("telegram name without @", telegramUsernameOf({ telegram_username: "@anna" }), "anna");

eq("Sun sign: 4 May 1990 is Taurus", sunSignOf({ birth_date: "1990-05-04" }), 1);
eq("no birth date, no sign", sunSignOf({ birth_date: null }), null);
// 20 March 2000: the Sun entered Aries at about 07:35 UT.
eq("20 March 2000 is a cusp day", isCuspDate(2000, 3, 20), true);
eq("cusp, born 03:00 in London: still Pisces",
  sunSignOf({ birth_date: "2000-03-20", birth_time: "03:00", birth_tz: "Europe/London" }), 11);
eq("cusp, born 12:00 in London: Aries",
  sunSignOf({ birth_date: "2000-03-20", birth_time: "12:00", birth_tz: "Europe/London" }), 0);
eq("cusp, time unknown: noon decides (Aries)",
  sunSignOf({ birth_date: "2000-03-20", birth_time: "03:00", birth_tz: "Europe/London", birth_time_unknown: true }), 0);

// ── Blocking: the reason the admin types ──────────────────────────────────
eq("reason: trimmed, inner line breaks kept", cleanBlockReason("  Спам  \r\n\r\n\r\nу коментарях \n"), "Спам\n\nу коментарях");
eq("reason: empty → null", cleanBlockReason("   \n "), null);
eq("reason: not text → null", cleanBlockReason(42), null);
eq("reason: at the limit passes", cleanBlockReason("а".repeat(BLOCK_REASON_MAX))?.length, BLOCK_REASON_MAX);
eq("reason: over the limit → null", cleanBlockReason("а".repeat(BLOCK_REASON_MAX + 1)), null);
eq("notice: the admin's preview carries the reason", blockNoticePlain("Спам").includes("Причина: Спам"), true);
eq("notice: markup in the reason is escaped for Telegram",
  blockNoticeHtml('<a href="x">тут</a> & ще').includes('&lt;a href="x"&gt;тут&lt;/a&gt; &amp; ще'), true);
eq("notice: no raw tag from the reason survives", /<a /.test(blockNoticeHtml('<a href="x">тут</a>')), false);

// ── Profile fields a person may change (R5) ───────────────────────────────
// What the account form sends (app/[lang]/account/_profile-form.tsx).
const formSave = {
  display_name: " Олена ", full_name: "Олена Білик", birth_date: "1990-05-17", birth_time: "12:00",
  birth_time_unknown: true, birth_place: "Київ, Україна", birth_lat: 50.4501, birth_lon: 30.5234,
  birth_tz: "Europe/Kyiv", natal_moon_lon: 123.4, natal_formula_version: 2,
};
// Key order differs between the two; the values are what matters.
const sortedKeys = (o: object) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
const formResult = cleanProfilePatch(formSave);
eq("profile: the form's save passes as sent, trimmed",
  "patch" in formResult ? sortedKeys(formResult.patch) : formResult,
  sortedKeys({ ...formSave, display_name: "Олена" }));
eq("profile: cleared fields become null",
  cleanProfilePatch({ display_name: "  ", birth_place: null, birth_lat: null }),
  { patch: { display_name: null, birth_place: null, birth_lat: null } });
eq("profile: fields nobody may change are ignored",
  cleanProfilePatch({ tz: "Europe/Kyiv", telegram_chat_id: 1, blocked_at: null, email: "x@y" }),
  { patch: { tz: "Europe/Kyiv" } });
eq("profile: @ is taken off the Telegram name", cleanProfilePatch({ telegram_username: "@ellen" }), { patch: { telegram_username: "ellen" } });
eq("profile: a name of a megabyte is refused", cleanProfilePatch({ full_name: "a".repeat(1_000_000) }), { error: "too_long_full_name" });
eq("profile: an object for a date is refused", cleanProfilePatch({ birth_date: { a: 1 } }), { error: "bad_birth_date" });
eq("profile: a string for a number is refused", cleanProfilePatch({ birth_lat: "50.45" }), { error: "bad_birth_lat" });
eq("profile: Infinity is refused", cleanProfilePatch({ natal_moon_lon: Infinity }), { error: "bad_natal_moon_lon" });
eq("profile: «time unknown» must be true or false", cleanProfilePatch({ birth_time_unknown: "yes" }), { error: "bad_birth_time_unknown" });

if (process.exitCode) console.log("\naccount sanity: FAILED");
else console.log("\naccount sanity: all ok");
