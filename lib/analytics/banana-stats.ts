/**
 * Статистика Banana Tarot для адмінки — з подій `banana_*` у PostHog (рішення власника 2026-12-01:
 * «статистика по використанню, в тому числі по кількості з одного пристрою»).
 *
 * Лише агреговані числа: ні імен, ні віку (їх і в подіях немає), ні ідентифікаторів пристроїв назовні.
 * «Пристрій» = анонімний distinct_id PostHog (localStorage + cookie браузера): той самий телефон у двох
 * браузерах — два пристрої; очищені дані браузера — новий пристрій.
 *
 * Потрібні server-only змінні: POSTHOG_PERSONAL_API_KEY (персональний ключ з правом `query:read`),
 * POSTHOG_PROJECT_ID (номер проєкту), необовʼязково POSTHOG_API_HOST (типово EU: https://eu.posthog.com).
 * API: POST /api/projects/{id}/query/ з HogQL — https://posthog.com/docs/api/queries
 */

export const STATS_PERIODS = [7, 30, 90] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

export type Counts = Record<string, number>;

export interface BananaStats {
  period: StatsPeriod;
  generatedAt: string;
  /** Відкрили сторінку тула (подія tool_viewed). */
  views: { events: number; devices: number };
  /** Кожна подія banana_*: скільки разів і з кількох пристроїв. */
  events: Record<string, { n: number; devices: number }>;
  devices: {
    /** Пристроїв, з яких зроблено хоч один розклад. */
    total: number;
    /** Обранців (нових розкладів) усього. */
    guys: number;
    /** Усіх витягувань (з повторами «ще раз»). */
    draws: number;
    avgGuys: number;
    maxGuys: number;
    /** Скільки пристроїв зробили 1, 2, 3–4 … обранців. */
    buckets: { label: string; devices: number }[];
  };
  daily: { day: string; guys: number; draws: number; devices: number; saves: number }[];
  breakdown: {
    lang: Counts;
    region: Counts;
    ageTier: Counts;
    card2: Counts;
    fate: Counts;
    save: Counts;
    social: Counts;
  };
}

export const BANANA_EVENTS = [
  "banana_drawn",
  "banana_retry",
  "banana_fate",
  "banana_heart_choice",
  "banana_repeat_guy",
  "banana_card2",
  "banana_card2_declined",
  "banana_underage",
  "banana_goddess",
  "banana_insatiable",
  "banana_save",
  "banana_next_guy",
  "banana_friend",
  "banana_social_click",
] as const;

/** Кошики «обранців з одного пристрою». */
export const DEVICE_BUCKETS: { label: string; min: number; max: number }[] = [
  { label: "1", min: 1, max: 1 },
  { label: "2", min: 2, max: 2 },
  { label: "3–4", min: 3, max: 4 },
  { label: "5–6", min: 5, max: 6 },
  { label: "7–10", min: 7, max: 10 },
  { label: "11+", min: 11, max: Infinity },
];

export function parsePeriod(raw: string | null): StatsPeriod {
  const n = Number(raw);
  return (STATS_PERIODS as readonly number[]).includes(n) ? (n as StatsPeriod) : 30;
}

// ── HogQL (період — лише з білого списку, тож у запит не потрапляє довільний текст) ──

const FIRST = "toInt(properties.attempt) = 1";

/** Лише живий сайт: локальні прев'ю й Vercel Preview розробника в статистику не потрапляють. */
export const PROD_HOSTS = ["ellen-soul.com", "www.ellen-soul.com"];
/**
 * Тестові пристрої (анонімні distinct_id PostHog), чиї перевірки на живому сайті не рахуємо:
 * браузер, яким Claude перевіряв тул на проді 2026-12-01. Додаткові — через env BANANA_STATS_EXCLUDE_DEVICES (через кому).
 */
export const TEST_DEVICES = ["01a21703-720d-73a3-adc0-bc2694c7d312"];

export function excludedDevices(extra = process.env.BANANA_STATS_EXCLUDE_DEVICES ?? ""): string[] {
  const ids = [...TEST_DEVICES, ...extra.split(",").map((x) => x.trim())];
  return [...new Set(ids.filter((x) => /^[A-Za-z0-9-]{8,64}$/.test(x)))];
}

/** Умова «реальні відвідувачі»: хост живого сайту й не тестовий пристрій. */
export function realVisitors(devices: string[] = excludedDevices()): string {
  const hosts = PROD_HOSTS.map((h) => `'${h}'`).join(", ");
  const skip = devices.length ? ` AND distinct_id NOT IN (${devices.map((d) => `'${d}'`).join(", ")})` : "";
  return `properties.$host IN (${hosts})${skip}`;
}

export function statsQueries(days: StatsPeriod, devices: string[] = excludedDevices()) {
  const since = `timestamp >= now() - INTERVAL ${days} DAY AND ${realVisitors(devices)}`;
  const list = BANANA_EVENTS.map((e) => `'${e}'`).join(", ");
  return {
    events: `SELECT event, count() AS n, uniq(distinct_id) AS devices FROM events WHERE ${since} AND (event IN (${list}) OR (event = 'tool_viewed' AND properties.tool = 'banana-tarot')) GROUP BY event`,
    perDevice: `SELECT guys, count() AS devices, sum(draws) AS draws FROM (SELECT distinct_id, countIf(${FIRST}) AS guys, count() AS draws FROM events WHERE event = 'banana_drawn' AND ${since} GROUP BY distinct_id) GROUP BY guys ORDER BY guys LIMIT 1000`,
    daily: `SELECT toString(toDate(timestamp)) AS day, countIf(event = 'banana_drawn' AND ${FIRST}) AS guys, countIf(event = 'banana_drawn') AS draws, uniqIf(distinct_id, event = 'banana_drawn') AS devices, countIf(event = 'banana_save') AS saves FROM events WHERE event IN ('banana_drawn', 'banana_save') AND ${since} GROUP BY day ORDER BY day`,
    breakdown: [
      `SELECT 'lang' AS kind, multiIf(properties.$pathname LIKE '/ru/%', 'ru', properties.$pathname LIKE '/en/%', 'en', 'uk') AS key, count() AS n FROM events WHERE event = 'banana_drawn' AND ${FIRST} AND ${since} GROUP BY key`,
      `SELECT 'region' AS kind, ifNull(toString(properties.region), '?') AS key, count() AS n FROM events WHERE event = 'banana_drawn' AND ${FIRST} AND ${since} GROUP BY key`,
      `SELECT 'ageTier' AS kind, ifNull(toString(properties.age_tier), '?') AS key, count() AS n FROM events WHERE event = 'banana_drawn' AND ${FIRST} AND ${since} GROUP BY key`,
      `SELECT 'card2' AS kind, ifNull(toString(properties.status), '?') AS key, count() AS n FROM events WHERE event = 'banana_card2' AND ${since} GROUP BY key`,
      `SELECT 'fate' AS kind, ifNull(toString(properties.kind), '?') AS key, count() AS n FROM events WHERE event = 'banana_fate' AND ${since} GROUP BY key`,
      `SELECT 'save' AS kind, concat(ifNull(toString(properties.kind), '?'), ' · ', ifNull(toString(properties.result), '?')) AS key, count() AS n FROM events WHERE event = 'banana_save' AND ${since} GROUP BY key`,
      `SELECT 'social' AS kind, ifNull(toString(properties.network), '?') AS key, count() AS n FROM events WHERE event = 'banana_social_click' AND ${since} GROUP BY key`,
    ].join(" UNION ALL "),
  };
}

// ── Розбір відповідей (чисті функції — перевіряються в npm test) ──

type Row = unknown[];
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export function shapeStats(
  period: StatsPeriod,
  rows: { events: Row[]; perDevice: Row[]; daily: Row[]; breakdown: Row[] },
  now = new Date(),
): BananaStats {
  const events: BananaStats["events"] = {};
  let views = { events: 0, devices: 0 };
  for (const [event, n, devices] of rows.events) {
    if (event === "tool_viewed") views = { events: num(n), devices: num(devices) };
    else events[String(event)] = { n: num(n), devices: num(devices) };
  }

  let total = 0;
  let guys = 0;
  let draws = 0;
  let maxGuys = 0;
  const buckets = DEVICE_BUCKETS.map((b) => ({ label: b.label, devices: 0 }));
  for (const [g, devices, d] of rows.perDevice) {
    const gn = num(g);
    const dn = num(devices);
    total += dn;
    guys += gn * dn;
    draws += num(d);
    if (dn > 0) maxGuys = Math.max(maxGuys, gn);
    const i = DEVICE_BUCKETS.findIndex((b) => gn >= b.min && gn <= b.max);
    if (i >= 0) buckets[i].devices += dn;
  }

  const breakdown: BananaStats["breakdown"] = { lang: {}, region: {}, ageTier: {}, card2: {}, fate: {}, save: {}, social: {} };
  for (const [kind, key, n] of rows.breakdown) {
    const k = String(kind) as keyof BananaStats["breakdown"];
    if (k in breakdown) breakdown[k][String(key)] = (breakdown[k][String(key)] ?? 0) + num(n);
  }

  return {
    period,
    generatedAt: now.toISOString(),
    views,
    events,
    devices: {
      total,
      guys,
      draws,
      avgGuys: total ? Math.round((guys / total) * 10) / 10 : 0,
      maxGuys,
      buckets,
    },
    daily: rows.daily.map(([day, g, d, dev, s]) => ({
      day: String(day),
      guys: num(g),
      draws: num(d),
      devices: num(dev),
      saves: num(s),
    })),
    breakdown,
  };
}

// ── Запит до PostHog ──

export function statsConfig(): { key: string; project: string; host: string } | null {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const project = process.env.POSTHOG_PROJECT_ID?.trim();
  if (!key || !project || !/^\d+$/.test(project)) return null;
  const host = (process.env.POSTHOG_API_HOST?.trim() || "https://eu.posthog.com").replace(/\/+$/, "");
  return { key, project, host };
}

async function hogql(cfg: NonNullable<ReturnType<typeof statsConfig>>, query: string): Promise<Row[]> {
  const res = await fetch(`${cfg.host}/api/projects/${cfg.project}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    // Текст помилки PostHog — без ключа (ключ у заголовку, не в тілі).
    const body = (await res.text()).slice(0, 300);
    throw new Error(`PostHog ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { results?: Row[] };
  return Array.isArray(data.results) ? data.results : [];
}

const cache = new Map<StatsPeriod, { at: number; data: BananaStats }>();
const TTL_MS = 5 * 60_000;

/** Статистика за період (кеш 5 хв на інстанс — ліміти PostHog API). */
export async function loadBananaStats(period: StatsPeriod, fresh = false): Promise<BananaStats> {
  const cfg = statsConfig();
  if (!cfg) throw new Error("not_configured");
  const hit = cache.get(period);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.data;
  const q = statsQueries(period);
  const [events, perDevice, daily, breakdown] = await Promise.all([
    hogql(cfg, q.events),
    hogql(cfg, q.perDevice),
    hogql(cfg, q.daily),
    hogql(cfg, q.breakdown),
  ]);
  const data = shapeStats(period, { events, perDevice, daily, breakdown });
  cache.set(period, { at: Date.now(), data });
  return data;
}
