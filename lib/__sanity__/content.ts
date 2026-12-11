/**
 * Sanity checks for the admin content pipeline — not a real test runner;
 * runs as part of `npm test`.
 *
 * Covers: versioned saves + backups (content-store, on a temp file store),
 * gallery upload rules, Studio text overrides, tool order, snow days, JSON-LD
 * escaping.
 * Sets process.exitCode = 1 on any mismatch.
 */

import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  BACKUPS_KEPT,
  ContentConflictError,
  NO_VERSION,
  fileContentStore,
  parseContentDocument,
  saveContentDocument,
  snapshotContentDocument,
  waitForVersion,
  withoutPrivateKeys,
  type ContentStore,
} from "../content-store";
import { galleryExtension, isGalleryImagePathname } from "../gallery";
import { STUDIO_TOOL_CARDS, studioOverridesFrom, studioToolTexts, visibleStudioTools, type StudioToolTexts } from "../data/studio-tools";
import { ALL_TOOL_IDS, toolsOrder, withToolAt } from "../tools-config";
import { jsonLd } from "../seo/json-ld";
import { lowestPrice } from "../data/services";
import { DEFAULT_SNOW, normalizeSnow, snowNow } from "../snow";
import {
  DEFAULT_NEWYEAR,
  anyNewYear,
  cardHref,
  dayIn,
  inLang,
  isOn,
  lastFestiveDay,
  midnightIn,
  newYearToday,
  normalizeNewYear,
  validZone,
  yearArcana,
} from "../newyear";
import { validateContent } from "../content-validation";

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    console.error(`FAIL ${label}\n  expected: ${e}\n  actual:   ${a}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}

async function conflicts(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch (err) {
    return err instanceof ContentConflictError;
  }
}

async function contentStore() {
  const dir = mkdtempSync(path.join(tmpdir(), "ellen-content-"));
  const store = fileContentStore(dir);
  const backupsDir = path.join(dir, "site-content-backups");
  const backups = () => {
    try { return readdirSync(backupsDir).sort(); } catch { return []; }
  };
  const t0 = Date.parse("2026-10-07T10:00:00Z");
  const at = (min: number) => new Date(t0 + min * 60_000);
  const doc = async () => JSON.parse((await store.read())!.text);

  eq("empty store reads null", await store.read(), null);

  const v1 = (await saveContentDocument(store, NO_VERSION, { faq_uk: [1], _meta: { injected: true } }, at(0))).version;
  eq("first save: nothing to back up", backups().length, 0);
  eq("client _meta ignored", (await doc())._meta, { saved_at: at(0).toISOString(), backup_at: null });
  eq("returned version = stored version", (await store.read())!.etag, v1);

  const v2 = (await saveContentDocument(store, v1, { faq_uk: [2] }, at(1))).version;
  eq("2nd save backs up the previous version", JSON.parse(readFileSync(path.join(backupsDir, backups()[0]), "utf8")).faq_uk, [1]);

  const v3 = (await saveContentDocument(store, v2, { faq_uk: [3] }, at(5))).version;
  eq("save within 10 min: no extra backup", backups().length, 1);

  eq("stale version → conflict", await conflicts(() => saveContentDocument(store, v1, { faq_uk: [999] }, at(6))), true);
  eq("conflict leaves the document untouched", (await doc()).faq_uk, [3]);
  eq("'none' on an existing document → conflict", await conflicts(() => saveContentDocument(store, NO_VERSION, { faq_uk: [998] }, at(6))), true);

  const v4 = (await saveContentDocument(store, v3, { faq_uk: [4] }, at(7), { forceBackup: true })).version;
  eq("forced backup (restore/import) ignores the 10-min cadence", backups().length, 2);

  await snapshotContentDocument(store, at(8));
  eq("snapshot copies the current version", backups().length, 3);

  let v = v4;
  for (let i = 0; i < 35; i++) v = (await saveContentDocument(store, v, { faq_uk: [100 + i] }, at(30 + i * 11))).version;
  eq(`retention keeps the newest ${BACKUPS_KEPT}`, backups().length, BACKUPS_KEPT);

  const list = await store.listBackups();
  eq("listBackups: newest first", list[0].at >= list[list.length - 1].at, true);
  eq("readBackup returns a stored copy", JSON.parse((await store.readBackup(list[0].id))!).faq_uk, [133]);
  eq("readBackup rejects path tricks", await store.readBackup("../site-content.json"), null);

  writeFileSync(path.join(dir, "site-content.json"), "{corrupt", "utf8");
  await saveContentDocument(store, (await store.read())!.etag, { faq_uk: [5] }, at(900));
  eq("corrupt document can be replaced", (await doc()).faq_uk, [5]);

  eq("public view drops ai_prompts and _meta", withoutPrivateKeys({ a: 1, ai_prompts: {}, _meta: {} }), { a: 1 });
  let rejected = 0;
  for (const bad of ["[]", "null", "42"]) {
    try { parseContentDocument(bad); } catch { rejected++; }
  }
  eq("non-object documents rejected", rejected, 3);

  const latest = (await store.read())!.etag;
  eq("file store serves its current version", await store.serves(latest), true);
  eq("file store does not serve an old version", await store.serves(v1), false);
}

/** A save waits for the CDN to serve the new version (lib/public-content.ts publishContent). */
async function cdnWait() {
  // A fake store whose CDN gets the new copy on the n-th check, and a fake clock.
  const servedOnCheck = (checks: number, failing = false) => {
    let count = 0;
    const store = {
      serves: async () => {
        count++;
        if (failing && count === 1) throw new Error("network");
        return count >= checks;
      },
    } as unknown as ContentStore;
    return { store, checks: () => count };
  };
  let clock = 0;
  const sleep = async (ms: number) => { clock += ms; };
  const now = () => clock;

  let cdn = servedOnCheck(1);
  eq("already served → no waiting", [await waitForVersion(cdn.store, "v", 8_000, sleep, now), clock], [true, 0]);

  clock = 0;
  cdn = servedOnCheck(4);
  eq("served on the 4th check → waits 0.3+0.6+1.2 s", [await waitForVersion(cdn.store, "v", 8_000, sleep, now), clock], [true, 2_100]);

  clock = 0;
  cdn = servedOnCheck(1_000);
  const gaveUp = await waitForVersion(cdn.store, "v", 8_000, sleep, now);
  eq("never served → gives up before the deadline", [gaveUp, clock <= 8_000, cdn.checks()], [false, true, 6]);

  clock = 0;
  cdn = servedOnCheck(2, true);
  eq("a failed check counts as not yet", await waitForVersion(cdn.store, "v", 8_000, sleep, now), true);
}

function gallery() {
  eq("jpeg allowed", galleryExtension("image/jpeg"), "jpg");
  eq("svg rejected", galleryExtension("image/svg+xml"), null);
  eq("heic rejected", galleryExtension("image/heic"), null);
  eq("gallery image path ok", isGalleryImagePathname("gallery/1.jpg"), true);
  eq("meta file protected", isGalleryImagePathname("gallery-meta.json"), false);
}

function studio() {
  const daily = STUDIO_TOOL_CARDS[0];
  eq("one Studio card per registered tool", STUDIO_TOOL_CARDS.map((c) => c.id).sort(), [...ALL_TOOL_IDS].sort());
  eq("no override → default text", studioToolTexts(daily, null).title_uk, daily.title_uk);
  const ov = { id: daily.id, title_uk: "Нова назва", title_ru: "", title_en: "", desc_uk: "", desc_ru: "", desc_en: "" };
  eq("override wins, empty fields fall back", studioToolTexts(daily, [ov]).title_ru, daily.title_ru);
  const texts: Record<string, StudioToolTexts> = {};
  for (const c of STUDIO_TOOL_CARDS) texts[c.id] = studioToolTexts(c, null);
  eq("unchanged texts → nothing stored", studioOverridesFrom(texts), []);
  texts[daily.id] = { ...texts[daily.id], title_uk: "Нова назва" };
  eq("changed tool → one override", studioOverridesFrom(texts).map((o) => o.id), [daily.id]);
  // Texts the old admin saved by itself must not hide the current ones, while
  // the owner's edit of any field always counts.
  const oldDaily = { ...ov, title_uk: "Карта дня", desc_uk: "Щоденна карта Старшого Аркану — ваш орієнтир та медитація на сьогодні. Оновлюється щодня." };
  eq("old auto-saved text is ignored", studioToolTexts(daily, [oldDaily]).desc_uk, daily.desc_uk);
  eq(
    "a new title is kept for every tool",
    STUDIO_TOOL_CARDS.filter((c) => studioToolTexts(c, studioOverridesFrom({ [c.id]: { ...studioToolTexts(c, null), title_uk: "Нова" } })).title_uk !== "Нова").map((c) => c.id),
    [],
  );
}

function toolOrder() {
  eq("no stored order → built-in order", toolsOrder(undefined), ALL_TOOL_IDS);
  const mixed = toolsOrder(["banana-tarot", "gone", "daily-card", "banana-tarot", 7]);
  eq("unknown and repeated ids dropped", mixed.slice(0, 2), ["banana-tarot", "daily-card"]);
  eq("tools missing from the stored order go last", [...mixed].sort(), [...ALL_TOOL_IDS].sort());
  eq("number 1 → first", withToolAt(ALL_TOOL_IDS, "banana-tarot", 1).slice(0, 3), ["banana-tarot", "daily-card", "numerology"]);
  eq("number 2 → second", withToolAt(ALL_TOOL_IDS, "daily-card", 2).slice(0, 3), ["numerology", "daily-card", "compatibility"]);
  eq("last number → last", withToolAt(ALL_TOOL_IDS, "daily-card", ALL_TOOL_IDS.length).at(-1), "daily-card");
  const enabled = Object.fromEntries(ALL_TOOL_IDS.map((id) => [id, id === "daily-card" || id === "banana-tarot"]));
  const shown = visibleStudioTools({ tools_enabled: enabled, tools_order: ["banana-tarot"], studio_tools: [] }, "ru");
  eq("visitors see only enabled tools, in the admin's order", shown.map((t) => t.id), ["banana-tarot", "daily-card"]);
  eq("cards are in the page language", [shown[1].title, shown[1].href], ["Карта дня", "/ru/studio/daily-card"]);
  eq("everything off → empty list", visibleStudioTools({ tools_enabled: Object.fromEntries(ALL_TOOL_IDS.map((id) => [id, false])) }, "uk"), []);
}

function snow() {
  const winter = { enabled: true, startDate: "2026-12-10", endDate: "2027-01-07", amount: "heavy" };
  const days = ["2026-12-09", "2026-12-10", "2027-01-07", "2027-01-08"];
  eq("snow: first and last day included", days.map((day) => snowNow(winter, day)), [null, "heavy", "heavy", null]);
  eq("snow: switched off", snowNow({ ...winter, enabled: false }, "2026-12-25"), null);
  eq("snow: nothing saved yet → built-in days", [snowNow(undefined, "2026-12-01"), snowNow(undefined, "2027-01-15")], ["normal", null]);
  eq("snow: broken fields fall back one by one", normalizeSnow({ ...winter, startDate: "", amount: "storm", decor: "yes" }), {
    ...winter,
    startDate: DEFAULT_SNOW.startDate,
    amount: DEFAULT_SNOW.amount,
    decor: DEFAULT_SNOW.decor,
    garlandWave: DEFAULT_SNOW.garlandWave,
    garlandBright: DEFAULT_SNOW.garlandBright,
  });
  eq("snow: the garland wave and the brighter bulbs are on until switched off", [normalizeSnow(winter).garlandWave, normalizeSnow({ ...winter, garlandBright: false }).garlandBright], [true, false]);
  eq("snow: decorations are on until switched off", [normalizeSnow(winter).decor, normalizeSnow({ ...winter, decor: false }).decor], [true, false]);
  const errors = (doc: Record<string, unknown>) => validateContent(doc).filter((i) => i.severity === "error").map((i) => i.message);
  eq("days in the wrong order block saving", errors({ snow: { ...winter, endDate: "2026-12-01" } }), ["Сніг: дата початку пізніше за дату кінця"]);
  eq("an empty day blocks saving", errors({ celebration: { startDate: "", endDate: "2026-07-21" } }), ["Святкова анімація: вкажіть обидві дати"]);
  eq("correct days pass", errors({ snow: winter }), []);
}

function newYear() {
  const on = (day: string) => {
    const t = newYearToday(undefined, day);
    return [t.ornaments.on, t.sky.on, t.countdown.on, t.card.on, t.wishes.on];
  };
  const days = ["2026-11-30", "2026-12-01", "2026-12-21", "2027-01-01", "2027-01-03", "2027-01-04", "2027-01-14", "2027-01-15"];
  eq("newyear: nothing saved → the agreed days (ornaments, sky, countdown, card, wishes)", days.map(on), [
    [false, false, false, false, false],
    [true, true, false, false, false],
    [true, true, true, true, false],
    [true, true, true, true, true],
    [true, true, true, true, true],
    [true, true, false, true, true],
    [true, true, false, true, true],
    [false, false, false, false, false],
  ]);
  eq(
    "newyear: the burst is sent a day either side, the browser decides by the person's own day",
    ["2026-12-30", "2026-12-31", "2027-01-04", "2027-01-05"].map((day) => newYearToday(undefined, day).burst.on),
    [false, true, true, false],
  );
  eq("newyear: the snowflake is in the header while anything festive is on", [anyNewYear(newYearToday(undefined, "2026-11-30")), anyNewYear(newYearToday(undefined, "2026-12-01"))], [false, true]);
  eq("newyear: switched off", newYearToday({ countdown: { enabled: false } }, "2026-12-25").countdown.on, false);
  const broken = normalizeNewYear({ countdown: { startDate: "21.12.2026", enabled: "yes", title: { uk: 5, ru: "До", en: "" } }, card: { cover: "none" }, logo: { period: 7 }, wishes: { mode: "often", list: "five" } });
  eq("newyear: broken fields fall back one by one, typed text stays", [broken.countdown.startDate, broken.countdown.enabled, broken.countdown.title, broken.card.cover, broken.logo.period, broken.wishes.mode, broken.wishes.list.length], [
    DEFAULT_NEWYEAR.countdown.startDate,
    true,
    { uk: DEFAULT_NEWYEAR.countdown.title.uk, ru: "До", en: "" },
    "aqua",
    9,
    "visit",
    5,
  ]);
  const cleared = normalizeNewYear({ sky: { startDate: "" } }).sky;
  eq("newyear: a day cleared in the admin stays empty and is off", [cleared.startDate, isOn(cleared, "2026-12-25")], ["", false]);
  eq("newyear: empty wishes are not sent to the site", newYearToday({ wishes: { list: [{ uk: " ", ru: "", en: "" }, { uk: "Тепла", ru: "", en: "" }] } }, "2027-01-02").wishes.list.length, 1);
  eq("newyear: a missing translation shows Ukrainian", inLang({ uk: "Тепла", ru: "", en: " " }, "en"), "Тепла");
  eq(
    "newyear: the card's link gets the page's language",
    ["/studio/year-forecast", "https://example.com/x", "/uk/studio", "studio", "//example.com", "/"].map((h) => cardHref(h, "en")),
    ["/en/studio/year-forecast", "https://example.com/x", "/uk/studio", "/en/studio/year-forecast", "/en/studio/year-forecast", "/en"],
  );
  eq(
    "newyear: midnight of 1 January in the person's zone",
    ["Europe/Kyiv", "America/New_York", "Asia/Kolkata", "Pacific/Auckland"].map((z) => new Date(midnightIn("2027-01-01", z)).toISOString()),
    ["2026-12-31T22:00:00.000Z", "2027-01-01T05:00:00.000Z", "2026-12-31T18:30:00.000Z", "2026-12-31T11:00:00.000Z"],
  );
  eq("newyear: an unknown zone is not used", [validZone("Mars/Olympus"), validZone("Europe/Kyiv"), validZone(null)], [null, "Europe/Kyiv", null]);
  eq("newyear: the person's day", [dayIn(Date.UTC(2026, 11, 31, 23), "Europe/Kyiv"), dayIn(Date.UTC(2026, 11, 31, 23), "America/New_York")], ["2027-01-01", "2026-12-31"]);
  eq("newyear: 2 + 0 + 2 + 7 = 11, a big sum is added up again", [yearArcana(2027), yearArcana(1999).sum], [{ digits: [2, 0, 2, 7], sum: 11 }, 10]);
  eq("newyear: the last festive day", [lastFestiveDay(undefined), lastFestiveDay({ card: { endDate: "2027-01-20" } })], ["2027-01-14", "2027-01-20"]);

  const errors = (doc: Record<string, unknown>) => validateContent(doc).filter((i) => i.severity === "error").map((i) => i.message);
  const warnings = (doc: Record<string, unknown>) =>
    validateContent(doc).filter((i) => i.severity === "warning" && i.section === "celebration").map((i) => i.message);
  eq("newyear: the agreed settings pass", [errors({ newyear: DEFAULT_NEWYEAR }), warnings({ newyear: DEFAULT_NEWYEAR })], [[], []]);
  eq("newyear: days in the wrong order block saving", errors({ newyear: { countdown: { startDate: "2027-01-05", endDate: "2027-01-03" } } }), ["Тихий відлік: дата початку пізніше за дату кінця"]);
  eq("newyear: an empty day blocks saving", errors({ newyear: { burst: { startDate: "" } } }), ["Золотий салют: вкажіть обидві дати"]);
  eq("newyear: a link that is not a page blocks saving", errors({ newyear: { card: { href: "javascript:alert(1)" } } }), ["«Карта 2027»: посилання має починатися з / або https://"]);
  eq("newyear: a wish without Ukrainian blocks saving", errors({ newyear: { wishes: { list: [{ uk: "", ru: "Тепла", en: "" }] } } }), ["Побажання №1: немає тексту українською"]);
  eq("newyear: a missing translation only warns", warnings({ newyear: { sky: { label: { uk: "Загадайте бажання", ru: "", en: "Make a wish" } } } }), ["Зоряний футер, напис: не перекладено російською"]);
}

function seo() {
  const out = jsonLd({ a: "</script><script>alert(1)</script>" }).__html;
  eq("JSON-LD: no raw '<'", out.includes("<"), false);
  eq("JSON-LD: same data after parsing", JSON.parse(out).a, "</script><script>alert(1)</script>");
}

/**
 * Prices live only in the admin (lib/data/services.ts is the fallback copy).
 * A price typed into a page, or a client page that starts from the code list
 * and fetches the admin one later, put old prices into the HTML that search
 * engines and AI assistants read: /services said $20/$60/$100 for months while
 * the admin said $30/$75/$120 (2026-12-06).
 */
function pricesOnlyFromAdmin() {
  const root = process.cwd();
  const skip = /(^|\/)(node_modules|\.next|\.test-build|__sanity__|banana-tarot)(\/|$)|^app\/admin\/|^lib\/data\/services\.ts$/;
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (skip.test(rel)) continue;
      if (e.isDirectory()) walk(rel);
      else if (/\.(tsx?|json|md|txt)$/.test(e.name)) files.push(rel);
    }
  };
  for (const dir of ["app", "components", "lib", "hooks", "contexts", "public"]) {
    try { walk(dir); } catch { /* folder absent */ }
  }
  const typed: string[] = [];
  const clientDefaults: string[] = [];
  for (const rel of files) {
    const text = readFileSync(path.join(root, rel), "utf8");
    text.split("\n").forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comments may quote old prices
      if (/\$\s?\d{2,}|\d+\s?(USD|грн|долар|доллар|dollars?)\b/i.test(line)) typed.push(`${rel}:${i + 1}`);
    });
    if (/^\s*["']use client["']/.test(text) && /\bDEFAULT_(SERVICES|ORG)\b/.test(text)) clientDefaults.push(rel);
  }
  eq("prices: none typed outside the admin and its fallback copy", typed, []);
  eq("prices: no client page starts from the code list", clientDefaults, []);
}

function prices() {
  eq("lowestPrice: admin order does not matter", lowestPrice([{ price: "$120" }, { price: "$30" }, { price: "$75" }]), "$30");
  eq("lowestPrice: blank and text-only prices skipped", lowestPrice([{ price: "" }, { price: "за домовленістю" }, { price: " $40 " }]), "$40");
  eq("lowestPrice: decimals compared as numbers", lowestPrice([{ price: "$9,50" }, { price: "$10" }]), "$9,50");
  eq("lowestPrice: nothing usable", lowestPrice([{ price: "" }]), null);
}

(async () => {
  await contentStore();
  await cdnWait();
  prices();
  pricesOnlyFromAdmin();
  gallery();
  studio();
  toolOrder();
  snow();
  newYear();
  seo();
  console.log("\ncontent sanity checks done");
})();
