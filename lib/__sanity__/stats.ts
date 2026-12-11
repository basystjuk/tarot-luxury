/**
 * Sanity checks for the admin statistics (periods, queries, shaping) — run with `npm test`.
 */

import { existsSync, readFileSync, readdirSync } from "fs";
import { join } from "path";
import {
  DEFAULT_PERIOD_DAYS, STATS_SINCE, addDays, bucketsOf, dayStartUnix, daysIn, lastDays, parseRange, percents, shiftRange, unevenColumns, unitOf, type StatsRange,
} from "../analytics/stats-period";
import { TEST_DEVICES, TOOL_VIEW_GAP, excludedDevices, shapeStats, statsQueries } from "../analytics/tool-stats";
import { TOOL_STATS, type Measure } from "../analytics/tool-stats-specs";
import { pageLabel, parsePage, sourceLabel } from "../analytics/site-pages";
import { shapeSiteStats, siteQueries } from "../analytics/site-stats";
import { LEAD_EVENTS, leadQueries, shapeLeadStats } from "../analytics/lead-stats";
import { browserLabel, excludedIds, parseExcluded } from "../analytics/stats-exclusions";
import { readFileSync as readText } from "fs";
import { ALL_TOOL_IDS } from "../tools-config";

function ok(label: string, cond: boolean, detail = "") {
  if (!cond) {
    console.error(`FAIL ${label}${detail ? `\n  ${detail}` : ""}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const TODAY = "2026-12-04";

// 1. Periods
{
  ok("«День» is today only", same(lastDays(1, TODAY), { from: TODAY, to: TODAY }));
  ok("7 days include today", same(lastDays(7, TODAY), { from: "2026-11-28", to: TODAY }) && daysIn(lastDays(7, TODAY)) === 7);
  ok("days cross months, years and leap days", addDays("2026-12-31", 1) === "2027-01-01" && addDays("2028-03-01", -1) === "2028-02-29");
  ok("any days from the calendar are accepted", same(parseRange("2026-11-30", "2026-12-02", TODAY), { from: "2026-11-30", to: "2026-12-02" }));
  const bad: [string | null, string | null][] = [
    [null, null], ["2026-12-02", null], ["2026-12-03", "2026-12-01"], ["2026-12-01", "2026-12-05"], ["2026-02-30", "2026-03-02"],
    ["2026-1-01", TODAY], [addDays(STATS_SINCE, -1), TODAY], ["2026-12-01' OR 1=1 --", TODAY], ["2026-12-01\n", TODAY],
  ];
  ok("wrong, future and malicious dates are refused", bad.every(([a, b]) => parseRange(a, b, TODAY) === null));
  ok("arrows keep the length", same(shiftRange({ from: "2026-12-01", to: TODAY }, -1, TODAY), { from: "2026-11-27", to: "2026-11-30" }));
  ok("arrow forward stops at today", same(shiftRange({ from: "2026-11-27", to: "2026-12-02" }, 1, TODAY), lastDays(6, TODAY)));
  ok("arrow back stops at the first day with data", shiftRange({ from: addDays(STATS_SINCE, 3), to: addDays(STATS_SINCE, 9) }, -1, TODAY).from === STATS_SINCE);
}

// 2. Parts of a period
{
  ok("a day is split into 24 hours", unitOf(lastDays(1, TODAY)) === "hour" && bucketsOf(lastDays(1, TODAY)).length === 24);
  ok("90 days are shown by day", unitOf(lastDays(90, TODAY)) === "day" && bucketsOf(lastDays(90, TODAY)).length === 90);
  const long = { from: "2026-07-15", to: TODAY };
  ok("longer periods are shown by month", same(bucketsOf(long), ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]));
}

// 3. Days start at midnight in Kyiv, also when the clocks change
{
  const start = (iso: string) => new Date(dayStartUnix(iso) * 1000).toISOString();
  ok("winter day", start("2026-12-04") === "2026-12-03T22:00:00.000Z");
  ok("summer day", start("2026-07-01") === "2026-06-30T21:00:00.000Z");
  const hours = (iso: string) => (dayStartUnix(addDays(iso, 1)) - dayStartUnix(iso)) / 3600;
  ok("23 hours in March, 25 in October", hours("2026-03-29") === 23 && hours("2026-10-25") === 25 && hours("2026-10-26") === 24);
}

// 4. Queries
{
  const now = new Date("2026-12-04T15:00:00Z");
  const range: StatsRange = { from: "2026-11-28", to: "2026-12-04" };
  const A = dayStartUnix("2026-11-28");
  const B = dayStartUnix("2026-12-05");
  let filters = true;
  let hidden = true;
  for (const tool of ALL_TOOL_IDS) {
    const q = statsQueries(tool, range, now, excludedDevices("abc-12345678, bad'id"));
    for (const part of [q.totals, q.perDevice, q.series, ...q.breakdown.split(" UNION ALL ")]) {
      filters &&=
        part.includes("properties.$host IN ('ellen-soul.com', 'www.ellen-soul.com')") &&
        part.includes(`distinct_id NOT IN ('${TEST_DEVICES[0]}', 'abc-12345678')`) &&
        part.includes(`toUnixTimestamp(timestamp) >= ${A} AND toUnixTimestamp(timestamp) < ${B}`) &&
        part.includes("INTERVAL 8 DAY") &&
        !part.includes("bad'id");
    }
    // distinct_id is only ever counted or used for grouping inside the subquery.
    hidden &&= ![q.totals, q.series, q.breakdown].some((x) => /(SELECT|,)\s*distinct_id/i.test(x)) && /^SELECT uses, count\(\) AS devices FROM/.test(q.perDevice);
  }
  ok("every query: live site, no test devices, exact Kyiv days", filters);
  ok("no device ids leave PostHog", hidden);
  const q = statsQueries("daily-card", lastDays(1, TODAY), now, []);
  ok("a day is grouped by Kyiv hours", q.series.includes("formatDateTime(toTimeZone(timestamp, 'Europe/Kyiv'), '%H') AS bucket"));
}

// 5. Every counted event is really sent by the site
{
  const root = process.cwd();
  const files = ["app", "components"].flatMap((dir) =>
    (readdirSync(join(root, dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => join(root, dir, f)),
  );
  const code = files.map((f) => readFileSync(f, "utf8")).join("\n");
  const sent = new Set([...code.matchAll(/track\(\s*(?:[^"'`(),]+\?\s*)?"([a-z0-9_]+)"/g)].map((m) => m[1]));
  // Sent as `banana_${celebrate}`.
  if (code.includes("track(`banana_${celebrate}`")) ["banana_goddess", "banana_insatiable"].forEach((e) => sent.add(e));
  const counted = (tool: (typeof ALL_TOOL_IDS)[number]): Measure[] => {
    const s = TOOL_STATS[tool];
    return [
      s.main,
      ...(s.total ? [s.total.of] : []),
      ...(s.tiles ?? []).flatMap((t) => (typeof t.hint === "object" ? [t.of, t.hint.of] : [t.of])),
      ...(s.actions ?? []).map((a) => a.of),
      ...(s.columns ?? []).map((c) => c.of),
      ...(s.sections ?? []).flatMap((x) => x.groups.map((g) => g.of)),
    ];
  };
  const missing = ALL_TOOL_IDS.flatMap((t) => counted(t).filter((m) => !sent.has(m.event)).map((m) => `${t}: ${m.event}`));
  ok("every counted event is sent somewhere", missing.length === 0 && sent.has("tool_viewed"), missing.join(", "));
  ok("visits are counted in one place", (code.match(/track\("tool_viewed"/g) ?? []).length === 1);
}

// 6. Shaping
{
  const GAP = `toUnixTimestamp(timestamp) >= ${TOOL_VIEW_GAP.from} AND toUnixTimestamp(timestamp) < ${TOOL_VIEW_GAP.to}`;
  const now = new Date("2026-12-04T15:00:00Z");
  const range: StatsRange = { from: "2026-12-02", to: "2026-12-04" };
  const fill = (tool: (typeof ALL_TOOL_IDS)[number], values: Record<string, [number, number]>) =>
    // Answers in the order of the query's own columns.
    [...statsQueries(tool, range, now, []).totals.matchAll(/countIf\((\(.*?\))\) AS n\d+, uniqIf/g)].flatMap((m) => values[m[1]] ?? [0, 0]);

  const banana = shapeStats(
    "banana-tarot",
    range,
    {
      totals: [
        fill("banana-tarot", {
          [`((event = 'tool_viewed' AND properties.tool = 'banana-tarot') OR (event = '$pageview' AND properties.$pathname IN ('/uk/studio/banana-tarot', '/ru/studio/banana-tarot', '/en/studio/banana-tarot') AND ${GAP}))`]: [40, 30],
          "(event = 'banana_drawn' AND toInt(properties.attempt) = 1)": [25, 9],
          "(event = 'banana_drawn')": [40, 9],
          "(event = 'banana_save')": [4, 3],
          "(event = 'banana_card2')": [7, 5],
          "(event = 'banana_card2_declined')": [2, 2],
        }),
      ],
      perDevice: [[1, 5], [2, 2], [4, 1], [12, 1]],
      series: [["2026-12-02", 13, 25, 4, 9, 20], ["2026-12-04", 12, 15, 0, 5, 10]],
      breakdown: [["0.0", "uk", 20], ["0.0", "ru", 5], ["1.0", "UA", 12], ["1.0", "?", 1], ["2.0", "cut", 6], ["9.9", "x", 5]],
    },
    now,
  );
  const tile = (label: string) => banana.tiles.find((t) => t.label === label);
  ok("opened and used, with the share", tile("Відкрили")?.value === 30 && tile("Зробили розклад")?.value === 9 && tile("Зробили розклад")!.hint.includes("30%"));
  ok("new guys and all draws", tile("Обранців")?.value === 25 && tile("Обранців")!.hint === "усіх витягувань з повторами — 40");
  ok("average and maximum per device", tile("На один пристрій")?.value === 2.8 && tile("На один пристрій")!.hint.endsWith("12"));
  ok("tile hints", tile("Збережено картинок")?.hint === "з 3 пристроїв" && tile("Друга карта")?.hint === "відмовились — 2");
  ok("devices by number of uses", same(banana.perDevice.rows.map((r) => r.value), [5, 2, 1, 0, 0, 1]) && banana.perDevice.rows[0].label === "1 обранець" && banana.perDevice.rows[2].label === "3–4 обранці" && banana.perDevice.rows[5].label === "11+ обранців");
  ok("days without visits are zeros", same(banana.series.rows.map((r) => r.bucket), ["2026-12-02", "2026-12-03", "2026-12-04"]) && banana.series.rows[1].values.every((v) => v === 0) && banana.series.rows[0].values[0] === 13);
  ok("columns match the values", banana.series.columns.length === 5 && banana.series.rows.every((r) => r.values.length === 5));
  ok("breakdowns are named and sorted", same(banana.sections[0].groups[0].rows, [{ label: "Українська", value: 20 }, { label: "Російська", value: 5 }]) && same(banana.sections[1].groups[0].rows, [{ label: "Україна", value: 12 }, { label: "Невідомо", value: 1 }]));

  // The chart and its table say the same as the tiles (owner 2026-12-07: «на графіку відкрили 1, а пишеться 2»).
  ok("table columns are named like the tiles", same(banana.series.columns, ["Обранців", "Витягувань", "Збережено картинок", "Зробили розклад", "Відкрили"]));
  ok(
    "the «Разом» row equals the tiles",
    same(banana.series.totals, [25, 40, 4, 9, 30]) &&
      banana.series.columns.every((c, i) => !tile(c) || tile(c)!.value === banana.series.totals[i]) &&
      tile("Обранців")!.hint.endsWith(`— ${banana.series.totals[1]}`) &&
      tile("Збережено картинок")!.value === banana.series.totals[2],
  );
  ok("only device columns may not add up, and only those are explained", same(banana.series.distinct, [3, 4]) && same(unevenColumns(banana.series), [3]));
  ok("one device on two days is two rows but one in «Разом»", same(unevenColumns({ columns: ["a", "b"], rows: [{ bucket: "05", values: [0, 1] }, { bucket: "22", values: [1, 1] }], totals: [1, 1], distinct: [1] }), [1]));
  ok("two devices in two hours add up (05:00 and 22:00 → 2)", same(unevenColumns({ columns: ["a", "b"], rows: [{ bucket: "05", values: [0, 1] }, { bucket: "22", values: [1, 1] }], totals: [1, 2], distinct: [1] }), []));

  // Shares of one whole make exactly 100% (5 and 3 of 8 were 63% + 38% = 101%).
  ok("parts of a whole: 5 and 3 of 8 → 63% + 37%", same(percents([5, 3], 8), [63, 37]));
  ok("parts of a whole: thirds → 34% + 33% + 33%", same(percents([1, 1, 1], 3), [34, 33, 33]) && same(percents([0, 29, 71], 100), [0, 29, 71]));
  let whole = true;
  for (let n = 1; n <= 300; n++) {
    const parts = [n % 7, (n * 3) % 11, 1 + (n % 5), n % 2, 13];
    const p = percents(parts, parts.reduce((t, v) => t + v, 0));
    whole &&= p.reduce((t, v) => t + v, 0) === 100 && p.every((v, i) => Math.abs(v - (parts[i] / parts.reduce((t, x) => t + x, 0)) * 100) < 1);
  }
  ok("parts of a whole always add up to 100%, each less than 1% off", whole);
  ok("not parts (actions can pass 100%): plain rounding", same(percents([1, 3, 5, 1], 9), [11, 33, 56, 11]) && same(percents([12], 9), [133]));
  ok("nothing to divide by: no number", percents([0, 0], 0).every(Number.isNaN) && percents([], 0).length === 0);
  for (const tool of ALL_TOOL_IDS) {
    const s = TOOL_STATS[tool];
    const q = statsQueries(tool, range, now, []);
    const shaped = shapeStats(tool, range, { totals: [], perDevice: [], series: [], breakdown: [] }, now);
    const counted = [s.main, ...(s.columns ?? []).map((c) => c.of)].every((m) => q.totals.includes(`countIf(${m.where ? `(event = '${m.event}' AND ${m.where})` : `(event = '${m.event}')`})`));
    ok(
      `chart columns: unique, counted for «Разом», devices last: ${tool}`,
      new Set(shaped.series.columns).size === shaped.series.columns.length &&
        shaped.series.totals.length === shaped.series.columns.length &&
        counted &&
        same(shaped.series.columns.slice(-2), [s.used, "Відкрили"]) &&
        same(shaped.series.distinct, [shaped.series.columns.length - 2, shaped.series.columns.length - 1]),
    );
    // Each column is a tile (or a tile's hint) under the same name, with the same number for the period.
    const answer = [...q.totals.matchAll(/countIf\((\(.*?\))\) AS n\d+, uniqIf/g)].flatMap((_, i) => [101 + 7 * i, 3 + i]);
    const real = shapeStats(tool, range, { totals: [answer], perDevice: [[1, 4], [3, 2]], series: [], breakdown: [] }, now);
    const missing = real.series.columns.filter((c, i) => {
      const v = real.series.totals[i];
      return !real.tiles.some((t) => (t.label === c && t.value === v) || (t.hint.toLowerCase().includes(c.toLowerCase()) && t.hint.endsWith(`— ${v}`)));
    });
    ok(`every chart column is a tile with the same number: ${tool}${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`, missing.length === 0 && real.series.totals.every((v) => v > 0));
  }

  // A direct visit lost tool_viewed (2026-12-06..07): the tool page's $pageview counts as "opened" too.
  ok(
    "opened counts the tool page view only while tool_viewed was lost",
    statsQueries("dreams", range, now, []).totals.includes(`(event = '$pageview' AND properties.$pathname IN ('/uk/studio/dreams', '/ru/studio/dreams', '/en/studio/dreams') AND ${GAP})`) &&
      TOOL_VIEW_GAP.from === Date.parse("2026-12-06T09:30:00Z") / 1000 &&
      TOOL_VIEW_GAP.to === Date.parse("2026-12-07T20:30:00Z") / 1000,
  );

  for (const tool of ALL_TOOL_IDS) {
    const empty = shapeStats(tool, range, { totals: [], perDevice: [], series: [], breakdown: [] }, now);
    ok(`empty answer is all zeros: ${tool}`, empty.tiles.every((t) => t.value === 0 && !/NaN|undefined/.test(t.hint)) && empty.series.rows.length === 3 && empty.sections.every((s) => s.groups.every((g) => g.rows.length === 0)));
  }
}

// 7. Site visits
{
  const now = new Date("2026-12-04T15:00:00Z");
  const range: StatsRange = { from: "2026-11-28", to: "2026-12-04" };
  const A = dayStartUnix("2026-11-28");
  const B = dayStartUnix("2026-12-05");

  ok("pages: clean paths pass", ["/", "/faq", "/studio/daily-card", "/dreams/snake-1"].every((p) => parsePage(p) === p));
  const badPages = ["", "faq", "/faq/", "//x", "/FAQ", "/faq?x=1", "/faq' OR 1=1 --", "/a b", `/${"a".repeat(130)}`, "/faq\n"];
  ok("pages: anything else is refused", badPages.every((p) => parsePage(p) === null));

  let filters = true;
  for (const page of [null, "/studio/daily-card", "/x' OR '1'='1"]) {
    const q = siteQueries(range, page, now, excludedDevices("abc-12345678"));
    for (const part of [q.totals, q.returning, q.series, q.pages, q.sources, ...q.breakdown.split(" UNION ALL ")]) {
      filters &&=
        part.includes("event = '$pageview'") &&
        part.includes("properties.$host IN ('ellen-soul.com', 'www.ellen-soul.com')") &&
        part.includes(`distinct_id NOT IN ('${TEST_DEVICES[0]}', 'abc-12345678')`) &&
        part.includes(`toUnixTimestamp(timestamp) >= ${A} AND toUnixTimestamp(timestamp) < ${B}`) &&
        !part.includes("OR '1'='1");
    }
    const hasPage = (x: string) => x.includes("= '/studio/daily-card'");
    if (page === "/studio/daily-card") filters &&= [q.totals, q.returning, q.series, q.sources, q.breakdown].every(hasPage) && !hasPage(q.pages);
    else filters &&= ![q.totals, q.pages].some(hasPage);
    // Only counted, grouped inside a subquery or used as a fallback session key — never a column of the answer.
    filters &&= ![q.totals, q.series, q.pages, q.breakdown, q.sources, q.returning].some((x) => /(SELECT|,)\s*distinct_id\s*(,|AS|FROM)/i.test(x.replace(/\(SELECT distinct_id,/g, "(")));
  }
  ok("visits: live site, no test devices, exact Kyiv days, safe page filter, no ids out", filters);

  ok("page names", pageLabel("/") === "Головна" && pageLabel("/studio/daily-card") === "Карта дня" && pageLabel("/dreams/snake") === "Сонник: «snake»" && pageLabel("/new-page") === "/new-page");
  ok("source names", sourceLabel("www.google.com.ua") === "Google" && sourceLabel("t.me") === "Telegram" && sourceLabel("l.instagram.com") === "Instagram" && sourceLabel("$direct").startsWith("Напряму") && sourceLabel("ellen-soul.com").startsWith("Зі сторінок") && sourceLabel("example.org") === "example.org");
  const apps: [string, string][] = [
    ["org.telegram.messenger", "Telegram"], ["com.google.android.googlequicksearchbox", "Google"], ["com.google.android.youtube", "YouTube"],
    ["com.google.android.gm", "Gmail"], ["com.instagram.android", "Instagram"], ["com.instagram.barcelona", "Threads"],
    ["com.facebook.katana", "Facebook"], ["com.zhiliaoapp.musically", "TikTok"], ["com.viber.voip", "Viber"],
  ];
  ok("android apps are named", apps.every(([d, l]) => sourceLabel(d) === l), apps.filter(([d, l]) => sourceLabel(d) !== l).map(([d]) => `${d} → ${sourceLabel(d)}`).join(", "));

  const r3: StatsRange = { from: "2026-12-02", to: "2026-12-04" };
  const site = shapeSiteStats(
    r3,
    null,
    {
      totals: [[120, 40, 60]],
      returning: [[10, 40]],
      series: [["2026-12-02", 70, 25, 35], ["2026-12-04", 50, 20, 25]],
      pages: [["/", 60, 30], ["/studio/daily-card", 40, 15], ["/faq", 20, 5]],
      sources: [["$direct", 30], ["www.google.com", 12], ["google.com.ua", 8], ["t.me", 10]],
      breakdown: [["lang", "uk", 100], ["lang", "ru", 20], ["device", "Mobile", 30], ["device", "Desktop", 10], ["country", "UA", 35], ["country", "?", 5]],
    },
    now,
  );
  const tile = (label: string) => site.tiles.find((t) => t.label === label);
  ok("visit tiles", tile("Відвідувачі")?.value === 40 && tile("Візити")?.hint === "у середньому 1,5 на відвідувача" && tile("Перегляди сторінок")?.hint === "2 за один візит" && tile("Поверталися")?.value === 10 && tile("Поверталися")!.hint.includes("25%"));
  ok("visit days without data are zeros", same(site.series.rows.map((r) => r.values), [[70, 25, 35], [0, 0, 0], [50, 20, 25]]));
  ok("pages are named", site.pages[1].label === "Карта дня" && site.pages[1].views === 40);
  ok("google domains are one source", same(site.sources.rows.slice(0, 2), [{ label: sourceLabel("$direct"), value: 30 }, { label: "Google", value: 20 }]) && site.sources.total === 60);
  const section = (t: string) => site.sections.find((x) => x.title === t)!;
  ok("languages, devices, countries", section("Мова сайту").rows[0].label === "Українська" && section("Пристрої").rows[0].label === "Телефон" && section("Країни").rows[0].label === "Україна" && section("Країни").rows[1].label === "Невідомо");
  ok(
    "visits: the «Разом» row equals the tiles, visitors on two days are explained",
    same(site.series.totals, [120, 40, 60]) &&
      tile("Перегляди сторінок")?.value === site.series.totals[0] &&
      tile("Відвідувачі")?.value === site.series.totals[1] &&
      tile("Візити")?.value === site.series.totals[2] &&
      same(site.series.distinct, [1, 2]) &&
      same(unevenColumns(site.series), [1]),
  );
  const empty = shapeSiteStats(r3, "/faq", { totals: [], returning: [], series: [], pages: [], sources: [], breakdown: [] }, now);
  ok("empty visits are all zeros", empty.page === "/faq" && empty.tiles.every((t) => t.value === 0 && !/NaN|undefined|Infinity/.test(t.hint)) && empty.series.rows.length === 3 && empty.pages.length === 0);
}

// 8. Browsers left out by the owner
{
  const raw = [
    { id: "019abc12-3456-7def-8901-23456789abcd", label: "Chrome · macOS", at: "2026-12-05T18:00:00Z" },
    { id: "019abc12-3456-7def-8901-23456789abcd", label: "дубль" },
    { id: "bad' OR 1=1", label: "x" },
    "junk",
    { id: "short" },
    { id: "0199ffff-0000-7000-8000-000000000001" },
  ];
  ok("excluded list keeps only real, unique ids", same(excludedIds(raw), ["019abc12-3456-7def-8901-23456789abcd", "0199ffff-0000-7000-8000-000000000001"]) && parseExcluded(raw)[1].label === "Браузер" && same(parseExcluded("x"), []));
  const devices = excludedDevices("", excludedIds(raw));
  const range: StatsRange = { from: "2026-12-01", to: "2026-12-04" };
  const now = new Date("2026-12-04T15:00:00Z");
  const q = [
    ...Object.values(statsQueries("daily-card", range, now, devices)),
    ...Object.values(siteQueries(range, null, now, devices)),
    ...Object.values(leadQueries(range, now, devices)),
  ];
  ok("left-out browsers are excluded from every query", q.every((x) => x.split(" UNION ALL ").every((part) => part.includes("'019abc12-3456-7def-8901-23456789abcd'") && part.includes(`'${TEST_DEVICES[0]}'`))));
  ok("browser names", browserLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36") === "Chrome · macOS"
    && browserLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1") === "Safari · iPhone"
    && browserLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0") === "Edge · Windows");
  const store = readText(join(process.cwd(), "lib/content-store.ts"), "utf8");
  ok("the list never goes to the public site", /PRIVATE_KEYS = \[[^\]]*"stats_excluded_devices"/.test(store));
  const ph = readText(join(process.cwd(), "lib/analytics/posthog.ts"), "utf8");
  ok("a left-out browser sends nothing", (ph.match(/if \(off\(\)\) return;/g) ?? []).length === 4 && ph.includes("if (!key || statsOffHere()) return;"));
}

// 9. One "Статистика" section in the admin (owner 2026-12-07): tabs with their own pages, old addresses lead into it
{
  const root = process.cwd();
  const read = (path: string) => readText(join(root, path), "utf8");
  const section = read("components/admin/stats-section.tsx");
  const tabs = [...section.matchAll(/\{ id: "([a-z-]+)", href: "\/admin\/stats\/([a-z-]+)"/g)];
  ok("every statistics tab has its own page", tabs.length >= 3 && tabs.some(([, id]) => id === "leads") && tabs.every(([, id, path]) => id === path && existsSync(join(root, `app/admin/stats/${id}/page.tsx`))));
  const nav = read("components/admin/nav.ts");
  ok("one menu item leads into the section", (nav.match(/"\/admin\/stats/g) ?? []).length === 2 && !nav.includes("/admin/visits") && nav.includes('match: "/admin/stats"'));
  ok(
    "old addresses lead into the tabs",
    read("app/admin/visits/page.tsx").includes('redirect(safe ? `/admin/stats/site?page=') &&
      read("app/admin/banana-stats/page.tsx").includes('redirect("/admin/stats/tools?tool=banana-tarot")') &&
      read("app/admin/stats/page.tsx").includes("`/admin/stats/tools?tool=${known}`"),
  );
}

// 10. Leads (owner 2026-12-08, BACKLOG S11): how many write to Ellen through the site — counts only, nothing personal
{
  const root = process.cwd();
  const now = new Date("2026-12-04T15:00:00Z");
  const range: StatsRange = { from: "2026-11-28", to: "2026-12-04" };
  const A = dayStartUnix("2026-11-28");
  const B = dayStartUnix("2026-12-05");
  const q = leadQueries(range, now, excludedDevices("abc-12345678, bad'id"));
  const parts = [q.totals, q.series, ...q.breakdown.split(" UNION ALL ")];
  ok(
    "leads: only the two lead events, live site, no test devices, exact Kyiv days",
    parts.length === 6 &&
      parts.every(
        (part) =>
          part.includes(`event IN ('${LEAD_EVENTS.sent}', '${LEAD_EVENTS.click}')`) &&
          part.includes("properties.$host IN ('ellen-soul.com', 'www.ellen-soul.com')") &&
          part.includes(`distinct_id NOT IN ('${TEST_DEVICES[0]}', 'abc-12345678')`) &&
          part.includes(`toUnixTimestamp(timestamp) >= ${A} AND toUnixTimestamp(timestamp) < ${B}`) &&
          part.includes("INTERVAL 8 DAY") &&
          !part.includes("bad'id"),
      ),
  );
  ok("leads: no browser ids leave PostHog", ![q.totals, q.series, q.breakdown].some((x) => /(SELECT|,)\s*distinct_id/i.test(x)));

  const r3: StatsRange = { from: "2026-12-02", to: "2026-12-04" };
  const leads = shapeLeadStats(
    r3,
    {
      totals: [[5, 9, 11]],
      series: [["2026-12-02", 3, 4, 6], ["2026-12-04", 2, 5, 6]],
      breakdown: [
        ["service", "Розклад Амур", 3], ["service", "Особистий запит", 1], ["service", "?", 1],
        ["via", "telegram", 4], ["via", "instagram", 1],
        ["to", "telegram", 6], ["to", "whatsapp", 2], ["to", "?", 1],
        ["page", "/contacts", 10], ["page", "/faq", 3], ["page", "/", 1],
      ],
    },
    now,
  );
  const tile = (label: string) => leads.tiles.find((t) => t.label === label);
  const section = (title: string) => leads.sections.find((s) => s.title === title)!;
  ok(
    "leads: table columns are the tiles, «Разом» equals them, only visitors may not add up",
    same(leads.series.columns, leads.tiles.map((t) => t.label)) &&
      same(leads.series.totals, leads.tiles.map((t) => t.value)) &&
      same(leads.series.totals, [5, 9, 11]) &&
      same(leads.series.distinct, [2]) &&
      same(unevenColumns(leads.series), [2]),
  );
  ok("leads: days without data are zeros", same(leads.series.rows.map((r) => r.values), [[3, 4, 6], [0, 0, 0], [2, 5, 6]]));
  ok(
    "leads: services and ways to reply add up to the form requests, places to the clicks",
    same(section("Які послуги").rows, [{ label: "Розклад Амур", value: 3 }, { label: "Особистий запит", value: 1 }, { label: "Невідомо", value: 1 }]) &&
      section("Які послуги").total === tile("Заявок з форми")?.value &&
      same(section("Як просять звʼязатися").rows, [{ label: "Telegram", value: 4 }, { label: "Instagram", value: 1 }]) &&
      section("Як просять звʼязатися").total === tile("Заявок з форми")?.value &&
      same(section("Куди переходять").rows.map((r) => r.label), ["Telegram", "WhatsApp", "Невідомо"]) &&
      section("Куди переходять").total === tile("Переходів до Еллен")?.value,
  );
  ok(
    "leads: pages are named and add up to requests and clicks together",
    section("На якій сторінці").rows[0].label === pageLabel("/contacts") &&
      section("На якій сторінці").total === tile("Заявок з форми")!.value + tile("Переходів до Еллен")!.value,
  );
  const empty = shapeLeadStats(r3, { totals: [], series: [], breakdown: [] }, now);
  ok(
    "leads: empty answer is all zeros",
    empty.tiles.every((t) => t.value === 0) &&
      empty.series.rows.length === 3 &&
      empty.series.rows.every((r) => r.values.every((v) => v === 0)) &&
      empty.sections.every((s) => s.rows.length === 0 && s.total === 0),
  );

  // What the site sends: the service and the way to reply for a request, the channel for a click. No name, contact or text.
  const files = ["app", "components"].flatMap((dir) =>
    (readdirSync(join(root, dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => join(root, dir, f)),
  );
  const code = files.map((f) => readFileSync(f, "utf8")).join("\n");
  const calls = [...code.matchAll(/track\(\s*['"](lead_sent|contact_click)['"]\s*(?:,\s*\{([^}]*)\})?\s*\)/g)].map(([, event, body = ""]) => ({
    event,
    keys: body.split(",").map((part) => part.split(":")[0].trim()).filter(Boolean),
  }));
  const allowed: Record<string, string[]> = { lead_sent: ["service", "via"], contact_click: ["to"] };
  ok(
    "leads: the site sends both events, with nothing personal",
    calls.filter((c) => c.event === "lead_sent").length === 1 &&
      calls.filter((c) => c.event === "contact_click").length >= 3 &&
      calls.every((c) => same([...c.keys].sort(), [...allowed[c.event]].sort())) &&
      (code.match(/track\(\s*['"](lead_sent|contact_click)['"]/g) ?? []).length === calls.length,
    JSON.stringify(calls),
  );
  const form = readFileSync(join(root, "components/ui/BookingFormContent.tsx"), "utf8");
  ok(
    "leads: a request counts only once Ellen got it, under its Ukrainian name",
    /setSendError\(true\);\s*return;\s*\}\s*\/\/[^\n]*\n\s*track\('lead_sent', \{ service: serviceOf\(form\.topic\), via: contactMethod \}\);\s*setSubmitted\(true\);/.test(form),
  );
  const route = readFileSync(join(root, "app/api/admin/lead-stats/route.ts"), "utf8");
  ok("leads: only the admin can read them", route.includes("if (!isAdminRequest(req)) return adminUnauthorized();"));
}

// 11. Opening the statistics and browsers left out of them (owner, 2026-12-11)
{
  const root = process.cwd();
  const section = readFileSync(join(root, "components/admin/stats-section.tsx"), "utf8");
  ok(
    "statistics open on «День» on every tab",
    DEFAULT_PERIOD_DAYS === 1 && same(lastDays(DEFAULT_PERIOD_DAYS, TODAY), { from: TODAY, to: TODAY }) &&
      section.includes("useState<StatsRange>(() => lastDays(DEFAULT_PERIOD_DAYS))") && !/lastDays\(\d+\)/.test(section),
  );

  const off = readFileSync(join(root, "lib/analytics/stats-off.ts"), "utf8");
  ok(
    "a browser left out sends nothing, even from a tab opened before the button",
    /export function dropWhenStatsOff<T>\(event: T\): T \| null \{\s*return statsOffHere\(\) \? null : event;\s*\}/.test(off),
  );
  const client = readFileSync(join(root, "lib/analytics/posthog.ts"), "utf8");
  ok("PostHog runs every event through that filter", /before_send: dropWhenStatsOff,/.test(client));
}
