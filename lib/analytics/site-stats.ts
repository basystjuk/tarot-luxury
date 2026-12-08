/**
 * Відвідування сайту для адмінки: скільки людей заходить, на які сторінки,
 * звідки і з яких пристроїв (запит власника 2026-12-05). Рахуємо події
 * `$pageview`, які шле components/PostHogProvider.tsx на кожну сторінку (крім /admin).
 *
 * Ті самі правила, що й у статистиці інструментів (tool-stats.ts): лише живий
 * ellen-soul.com, без тестових пристроїв, дні за Києвом, назовні — тільки кількості.
 *
 * «Відвідувач» = анонімний distinct_id PostHog (браузер), «візит» = $session_id
 * PostHog (новий після 30 хв без дій), «перегляд» = одна відкрита сторінка.
 * Сторінки рахуємо без мовного префікса: /uk/faq, /ru/faq і /en/faq — одна «/faq»,
 * мову видно окремо.
 */

import { STUDIO_ZONE } from "../time/day";
import { pageLabel, parsePage, sourceLabel } from "./site-pages";
import { addDays, bucketsOf, dayStartUnix, unitOf, type StatsRange, type StatsSeries, type StatsUnit } from "./stats-period";
import { excludedDevices, hogql, realVisitors, statsConfig, type Row, type StatRow } from "./tool-stats";

export interface PageRow {
  path: string;
  label: string;
  views: number;
  visitors: number;
}

export interface SiteStats {
  range: StatsRange;
  unit: StatsUnit;
  /** Сторінка, якою звужено все, крім списку сторінок; null — увесь сайт. */
  page: string | null;
  generatedAt: string;
  tiles: { label: string; value: number; hint: string }[];
  /** Перегляди, Відвідувачі, Візити — по годинах, днях або місяцях; «Разом» дорівнює плиткам. */
  series: StatsSeries;
  /** Усі сторінки за період (без звуження), від найпопулярнішої. */
  pages: PageRow[];
  sources: { rows: StatRow[]; total: number };
  sections: { title: string; description: string; rows: StatRow[]; total: number }[];
}

// ── Запити. У текст потрапляють лише числа з перевірених дат і шлях, що пройшов parsePage ──

const STRIPPED = "replaceRegexpOne(replaceRegexpOne(coalesce(properties.$pathname, '/'), '^/(uk|ru|en)(/|$)', '/'), '/+$', '')";
/** Шлях сторінки без мовного префікса: /uk/faq, /ru/faq і /en/faq — одна «/faq». */
export const PATH = `if(${STRIPPED} = '', '/', ${STRIPPED})`;
const SESSION = "coalesce(toString(properties.$session_id), distinct_id)";
const LANG = "multiIf(properties.$pathname LIKE '/ru%', 'ru', properties.$pathname LIKE '/en%', 'en', 'uk')";
const BUCKET_FORMAT: Record<StatsUnit, string> = { hour: "%H", day: "%Y-%m-%d", month: "%Y-%m" };

export function siteQueries(range: StatsRange, page: string | null, now = new Date(), devices = excludedDevices()) {
  const start = dayStartUnix(range.from);
  const end = dayStartUnix(addDays(range.to, 1));
  const back = Math.max(1, Math.ceil((now.getTime() / 1000 - start) / 86_400) + 1);
  const site = `event = '$pageview' AND timestamp >= now() - INTERVAL ${back} DAY AND toUnixTimestamp(timestamp) >= ${start} AND toUnixTimestamp(timestamp) < ${end} AND ${realVisitors(devices)}`;
  const safe = parsePage(page);
  const where = safe ? `${site} AND ${PATH} = '${safe}'` : site;
  const bucket = `formatDateTime(toTimeZone(timestamp, '${STUDIO_ZONE}'), '${BUCKET_FORMAT[unitOf(range)]}')`;
  const by = (grp: string, key: string, value: string) => `SELECT '${grp}' AS grp, ${key} AS key, ${value} AS n FROM events WHERE ${where} GROUP BY key`;

  return {
    totals: `SELECT count() AS views, uniq(distinct_id) AS visitors, uniq(${SESSION}) AS visits FROM events WHERE ${where}`,
    // Скільки відвідувачів приходили більше ніж одним візитом; ідентифікатори не виходять із підзапиту.
    returning: `SELECT countIf(visits > 1) AS back, count() AS everyone FROM (SELECT distinct_id, uniq(${SESSION}) AS visits FROM events WHERE ${where} GROUP BY distinct_id)`,
    series: `SELECT ${bucket} AS bucket, count() AS views, uniq(distinct_id) AS visitors, uniq(${SESSION}) AS visits FROM events WHERE ${where} GROUP BY bucket ORDER BY bucket LIMIT 1000`,
    pages: `SELECT ${PATH} AS path, count() AS views, uniq(distinct_id) AS visitors FROM events WHERE ${site} GROUP BY path ORDER BY views DESC LIMIT 500`,
    // Звідки почався візит (на цю сторінку, якщо її вибрано): перший перегляд візиту.
    sources: `SELECT src, count() AS visits FROM (SELECT ${SESSION} AS s, argMin(coalesce(properties.$referring_domain, '$direct'), timestamp) AS src FROM events WHERE ${where} GROUP BY s) GROUP BY src ORDER BY visits DESC LIMIT 300`,
    breakdown: [
      by("lang", LANG, "count()"),
      by("device", "coalesce(properties.$device_type, '?')", "uniq(distinct_id)"),
      by("country", "coalesce(properties.$geoip_country_code, '?')", "uniq(distinct_id)"),
    ].join(" UNION ALL "),
  };
}

// ── Розбір відповідей (чисті функції — перевіряються в npm test) ──

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n: number) => n.toLocaleString("uk-UA");
const share = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

const LANG_LABELS: Record<string, string> = { uk: "Українська", ru: "Російська", en: "Англійська" };
const DEVICE_LABELS: Record<string, string> = { Mobile: "Телефон", Desktop: "Компʼютер", Tablet: "Планшет" };

let regions: Intl.DisplayNames | null = null;
function countryLabel(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "Невідомо";
  try {
    regions ??= new Intl.DisplayNames(["uk"], { type: "region" });
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Рядки з однаковою назвою складаємо, сортуємо від більшого. */
export function merge(rows: StatRow[]): StatRow[] {
  const sum = new Map<string, number>();
  for (const r of rows) sum.set(r.label, (sum.get(r.label) ?? 0) + r.value);
  return [...sum].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export const total = (rows: StatRow[]) => rows.reduce((t, r) => t + r.value, 0);

/** Не більше `max` рядків: решта — в «Інші». */
export function top(rows: StatRow[], max: number): StatRow[] {
  if (rows.length <= max) return rows;
  return [...rows.slice(0, max - 1), { label: "Інші", value: total(rows.slice(max - 1)) }];
}

export function shapeSiteStats(
  range: StatsRange,
  page: string | null,
  rows: { totals: Row[]; returning: Row[]; series: Row[]; pages: Row[]; sources: Row[]; breakdown: Row[] },
  now = new Date(),
): SiteStats {
  const [views, visitors, visits] = (rows.totals[0] ?? []).map(num);
  const [back] = (rows.returning[0] ?? []).map(num);
  const v = num(views);
  const people = num(visitors);
  const sessions = num(visits);

  const byBucket = new Map(rows.series.map(([b, ...values]) => [String(b), values.map(num)]));
  const columns = ["Перегляди", "Відвідувачі", "Візити"];

  const group = (grp: string, label: (key: string) => string) =>
    merge(rows.breakdown.filter((r) => String(r[0]) === grp).map(([, key, n]) => ({ label: label(String(key)), value: num(n) })));

  const sources = top(merge(rows.sources.map(([src, n]) => ({ label: sourceLabel(String(src ?? "")), value: num(n) }))), 12);
  const langs = group("lang", (k) => LANG_LABELS[k] ?? k);
  const deviceRows = group("device", (k) => DEVICE_LABELS[k] ?? "Невідомо");
  const countries = top(group("country", countryLabel), 10);

  return {
    range,
    unit: unitOf(range),
    page: parsePage(page),
    generatedAt: now.toISOString(),
    tiles: [
      { label: "Відвідувачі", value: people, hint: "різних браузерів" },
      { label: "Візити", value: sessions, hint: people ? `у середньому ${fmt(Math.round((sessions / people) * 10) / 10)} на відвідувача` : "за період" },
      { label: "Перегляди сторінок", value: v, hint: sessions ? `${fmt(Math.round((v / sessions) * 10) / 10)} за один візит` : "за період" },
      { label: "Поверталися", value: num(back), hint: `відвідувачів · ${share(num(back), people)} від усіх, хто заходив` },
    ],
    series: {
      columns,
      rows: bucketsOf(range).map((bucket) => ({ bucket, values: columns.map((_, i) => byBucket.get(bucket)?.[i] ?? 0) })),
      totals: [v, people, sessions],
      distinct: [1, 2],
    },
    pages: rows.pages
      .map(([path, n, d]) => ({ path: String(path), label: pageLabel(String(path)), views: num(n), visitors: num(d) }))
      .filter((p) => p.views > 0),
    sources: { rows: sources, total: total(sources) },
    sections: [
      { title: "Мова сайту", description: "Відсоток — від переглядів.", rows: langs, total: total(langs) },
      { title: "Пристрої", description: "Відсоток — від відвідувачів.", rows: deviceRows, total: total(deviceRows) },
      { title: "Країни", description: "За IP-адресою, приблизно. Відсоток — від відвідувачів.", rows: countries, total: total(countries) },
    ],
  };
}

// ── Запит до PostHog ──

const cache = new Map<string, { at: number; data: SiteStats }>();
const TTL_MS = 5 * 60_000;
const CACHE_MAX = 100;

/** Відвідування за період (кеш 5 хв на інстанс — ліміти PostHog API). */
export async function loadSiteStats(range: StatsRange, page: string | null, fresh = false, fromAdmin: string[] = []): Promise<SiteStats> {
  const cfg = statsConfig();
  if (!cfg) throw new Error("not_configured");
  const safe = parsePage(page);
  const devices = excludedDevices(undefined, fromAdmin);
  const key = `${range.from}|${range.to}|${safe ?? ""}|${devices.join(",")}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.data;

  // PostHog виконує не більше трьох запитів проєкту одночасно, тому йдемо парами.
  const q = siteQueries(range, safe, new Date(), devices);
  const [totals, returning] = await Promise.all([hogql(cfg, q.totals), hogql(cfg, q.returning)]);
  const [series, pages] = await Promise.all([hogql(cfg, q.series), hogql(cfg, q.pages)]);
  const [sources, breakdown] = await Promise.all([hogql(cfg, q.sources), hogql(cfg, q.breakdown)]);
  const data = shapeSiteStats(range, safe, { totals, returning, series, pages, sources, breakdown });
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, { at: Date.now(), data });
  return data;
}
