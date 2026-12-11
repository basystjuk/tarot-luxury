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
import { cleanPrefsPatch, hasTimingColumns } from "../notifications/prefs";
import { DEFAULT_NOTIFY_HOUR, FIXED_NOTIFY_HOUR, FIXED_NOTIFY_ZONE, localHour, notifyHourOf, slotMoment } from "../notifications/schedule";
import {
  NOTIF_LANGS, dailyCardMessage, dailyHoroscopeMessage, eclipseMessage, fmtDateTime, localDay,
  lunarReturnMessage, mercuryRetroMessage, notifLangOf, phasePeakMessage, solarReturnMessage, weeklyCardMessage,
} from "../notifications/messages";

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


// ── Hour and language of the messages (C20) ───────────────────────────────
eq("hour: 9 when nothing is saved", [notifyHourOf(undefined), notifyHourOf(null), DEFAULT_NOTIFY_HOUR], [9, 9, 9]);
eq("hour: a saved hour is used", [notifyHourOf(0), notifyHourOf(21), notifyHourOf(23)], [0, 21, 23]);
eq("hour: nonsense falls back to 9", [notifyHourOf(24), notifyHourOf(-1), notifyHourOf(9.5), notifyHourOf("21")], [9, 9, 9, 9]);
const winter = new Date("2026-12-07T07:05:00Z"); // 09:05 in Kyiv, 02:05 in New York
eq("hour: local hour in Kyiv and New York", [localHour(winter, "Europe/Kyiv"), localHour(winter, "America/New_York")], [9, 2]);
eq("hour: India's half-hour offset", localHour(winter, "Asia/Kolkata"), 12);
eq("slot: 9:05 Kyiv is the 9 o'clock slot", localDay(slotMoment(winter, "Europe/Kyiv", 9)!, "Europe/Kyiv"), "2026-12-07");
eq("slot: one and two hours late still send", [8, 7].map((h) => slotMoment(winter, "Europe/Kyiv", h) !== null), [true, true]);
eq("slot: three hours late, or early, do not", [6, 10, 21].map((h) => slotMoment(winter, "Europe/Kyiv", h)), [null, null, null]);
eq("slot: Vercel's 07:00 UTC run serves 9 in Kyiv in summer too (10:00 local)",
  slotMoment(new Date("2026-07-06T07:00:00Z"), "Europe/Kyiv", 9) !== null, true);
// One hour for everyone for now (owner 2026-12-11): 08:00 Kyiv. Vercel's two
// daily crons (vercel.json: 05:00 and 06:00 UTC) may fire anywhere in their
// hour; in winter (UTC+2) 06:xx is 08:xx in Kyiv, in summer (UTC+3) 05:xx is.
{
  const fixed = (iso: string) => slotMoment(new Date(iso), FIXED_NOTIFY_ZONE, FIXED_NOTIFY_HOUR);
  eq("fixed hour: 8 in Kyiv", [FIXED_NOTIFY_HOUR, FIXED_NOTIFY_ZONE], [8, "Europe/Kyiv"]);
  eq("fixed hour: winter, the 06:00 UTC cron sends at 08:00–08:59",
    [fixed("2026-12-11T06:00:00Z"), fixed("2026-12-11T06:59:00Z")].map((d) => d?.toISOString() ?? null),
    ["2026-12-11T06:00:00.000Z", "2026-12-11T06:59:00.000Z"]);
  eq("fixed hour: winter, the 05:00 UTC cron (07:xx Kyiv) is too early", [fixed("2026-12-11T05:00:00Z"), fixed("2026-12-11T05:59:00Z")], [null, null]);
  eq("fixed hour: summer, the 05:00 UTC cron sends at 08:00–08:59",
    [fixed("2027-07-06T05:00:00Z"), fixed("2027-07-06T05:59:00Z")].map((d) => d?.toISOString() ?? null),
    ["2027-07-06T05:00:00.000Z", "2027-07-06T05:59:00.000Z"]);
  eq("fixed hour: summer, the 06:00 UTC cron is late (09:xx) but names the same day, so the send log stops a second message",
    [fixed("2027-07-06T05:10:00Z"), fixed("2027-07-06T06:40:00Z")].map((d) => d && localDay(d, "Europe/Kyiv")), ["2027-07-06", "2027-07-06"]);
  eq("fixed hour: no message at other hours", ["2026-12-11T10:00:00Z", "2026-12-11T18:00:00Z", "2026-12-11T03:00:00Z"].map(fixed), [null, null, null]);
}
// 23:00 slot, run at 01:30 the next day: still yesterday, so no second card.
const lateNight = new Date("2026-12-07T23:30:00Z"); // 01:30 on the 8th in Kyiv
eq("slot: a run after midnight belongs to yesterday's 23:00", localDay(slotMoment(lateNight, "Europe/Kyiv", 23)!, "Europe/Kyiv"), "2026-12-07");
{
  // Over one day, hourly runs: each hour is handled in exactly three runs,
  // all naming the same day, so the send log lets one message through.
  const days = new Set<string>(); let runs = 0;
  for (let h = 0; h < 24; h++) {
    const slot = slotMoment(new Date(Date.UTC(2026, 11, 7, h, 5)), "Europe/Kyiv", 14);
    if (slot) { runs++; days.add(localDay(slot, "Europe/Kyiv")); }
  }
  eq("slot: one day, three runs for one hour, one day key", [runs, [...days]], [3, ["2026-12-07"]]);
}

eq("lang: saved language or Ukrainian", ["ru", "en", "uk", null, "de", 1].map(notifLangOf), ["ru", "en", "uk", "uk", "uk", "uk"]);
eq("lang: the approved Ukrainian card of the day is unchanged", dailyCardMessage("uk"),
  "<b>🃏 Твоя карта дня чекає</b>\n\nДоброго ранку! Витягни карту — вона підкаже, на що звернути увагу сьогодні.\n\n" +
  '<a href="https://ellen-soul.com/uk/studio/daily-card">Витягнути карту дня →</a>');
eq("lang: Ukrainian dates read as before", fmtDateTime(new Date("2026-08-12T17:46:00Z"), "Europe/Kyiv", "uk"),
  new Date("2026-08-12T17:46:00Z").toLocaleString("uk-UA", { timeZone: "Europe/Kyiv", weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }));
eq("lang: English times are 24-hour", fmtDateTime(new Date("2026-08-12T17:46:00Z"), "Europe/Kyiv", "en").includes("20:46"), true);
{
  const at = new Date("2026-08-28T04:13:00Z");
  const eclipse = { type: "lunar" as const, kind: "partial" as const, date: at,
    umbralBegin: new Date("2026-08-28T03:34:00Z"), umbralEnd: new Date("2026-08-28T04:52:00Z") };
  for (const lang of NOTIF_LANGS) {
    const all = [
      eclipseMessage(eclipse, 20, "Europe/Kyiv", lang),
      lunarReturnMessage(at, "Europe/Kyiv", lang),
      weeklyCardMessage(lang), dailyCardMessage(lang),
      phasePeakMessage({ type: "full", date: at }, 1, "Europe/Kyiv", lang),
      solarReturnMessage("<Олена>", lang),
      mercuryRetroMessage({ kind: "retrograde", date: at }, "Europe/Kyiv", lang),
      mercuryRetroMessage({ kind: "direct", date: at }, "Europe/Kyiv", lang),
      dailyHoroscopeMessage("день тиску", "10:00–11:30", lang),
    ];
    const links = all.flatMap((m) => [...m.matchAll(/href="https:\/\/ellen-soul\.com\/(\w+)\//g)].map((x) => x[1]));
    eq(`lang ${lang}: every link opens the site in ${lang}`, [...new Set(links)], [lang]);
    eq(`lang ${lang}: bold tags are closed`, all.every((m) => m.split("<b>").length === m.split("</b>").length), true);
    eq(`lang ${lang}: a name cannot add markup`, all[5].includes("&lt;Олена&gt;") && !all[5].includes("<Олена>"), true);
  }
  eq("lang: Russian sign names", phasePeakMessage({ type: "new", date: at }, 1, "Europe/Kyiv", "ru").includes("♉ Телец"), true);
  eq("lang: English sign names", phasePeakMessage({ type: "new", date: at }, 1, "Europe/Kyiv", "en").includes("in ♉ Taurus"), true);
  eq("lang: no Ukrainian left in the English texts",
    /[іїєґ]/i.test([weeklyCardMessage("en"), dailyCardMessage("en"), lunarReturnMessage(at, "UTC", "en")].join("")), false);
}

eq("prefs patch: switches, hour and language pass",
  cleanPrefsPatch({ daily_card: true, notify_hour: 21, notify_lang: "en", user_id: "x", foo: 1 }),
  { daily_card: true, notify_hour: 21, notify_lang: "en" });
eq("prefs patch: hour 0 passes", cleanPrefsPatch({ notify_hour: 0 }), { notify_hour: 0 });
eq("prefs patch: a wrong hour or language is dropped",
  cleanPrefsPatch({ notify_hour: 24, notify_lang: "de", daily_card: "yes" }), {});
eq("prefs patch: hour as text or a fraction is dropped", [cleanPrefsPatch({ notify_hour: "9" }), cleanPrefsPatch({ notify_hour: 9.5 })], [{}, {}]);
eq("prefs: hour and language columns seen only after 0010",
  [hasTimingColumns({ daily_card: true }), hasTimingColumns({ notify_hour: 9, notify_lang: null }), hasTimingColumns(null)],
  [false, true, false]);

if (process.exitCode) console.log("\naccount sanity: FAILED");
else console.log("\naccount sanity: all ok");
