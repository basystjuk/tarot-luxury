/**
 * Статистика інструментів для адмінки: агреговані числа з подій у PostHog.
 *
 * Основа однакова для кожного тула (рішення власника 2026-12-04): скільки людей
 * відкрили, скористались і поверталися, що роблять, якою мовою і коли. Що саме
 * рахує кожен тул, описано в tool-stats-specs.ts; тут — запити й розбір.
 *
 * Лише кількості: ні імен, ні питань, ні ідентифікаторів пристроїв назовні.
 * «Пристрій» = анонімний distinct_id PostHog: той самий телефон у двох браузерах
 * — два пристрої; очищені дані браузера — новий пристрій.
 *
 * Потрібні server-only змінні: POSTHOG_PERSONAL_API_KEY (персональний ключ з правом
 * `query:read`), POSTHOG_PROJECT_ID, необовʼязково POSTHOG_API_HOST (типово EU).
 * API: POST /api/projects/{id}/query/ з HogQL — https://posthog.com/docs/api/queries
 */

import { STUDIO_ZONE } from "../time/day";
import type { ToolId } from "../tools-config";
import { addDays, bucketsOf, dayStartUnix, unitOf, type StatsRange, type StatsSeries, type StatsUnit } from "./stats-period";
import { TOOL_STATS, type Breakdown, type Measure, type ToolStatsSpec } from "./tool-stats-specs";

export interface StatRow {
  label: string;
  value: number;
}

export interface ToolStats {
  tool: ToolId;
  range: StatsRange;
  unit: StatsUnit;
  generatedAt: string;
  note?: string;
  /** Чого скільки рахуємо, родовий множини: «карт», «обранців». */
  of: string;
  tiles: { label: string; value: number; hint: string }[];
  /** Скільки пристроїв скористались раз, двічі, 3–4 рази… */
  perDevice: { title: string; rows: StatRow[]; total: number };
  /** Що роблять: дії, яких за період не було, пропущено. null — стежити нема за чим. */
  actions: { rows: StatRow[]; total: number } | null;
  sections: { title: string; groups: { rows: StatRow[]; total: number }[] }[];
  /**
   * По годинах, днях або місяцях: головна дія, колонки з опису, «скористались» і «відкрили»
   * (назви ті самі, що в плитках). «Разом» дорівнює плиткам.
   */
  series: StatsSeries;
}

/** Кошики «скільки разів з одного пристрою». */
const BUCKETS: { label: string; min: number; max: number }[] = [
  { label: "1", min: 1, max: 1 },
  { label: "2", min: 2, max: 2 },
  { label: "3–4", min: 3, max: 4 },
  { label: "5–6", min: 5, max: 6 },
  { label: "7–10", min: 7, max: 10 },
  { label: "11+", min: 11, max: Infinity },
];

// ── Хто рахується ─────────────────────────────────────────────────────────

/** Лише живий сайт: локальні прев'ю й Vercel Preview розробника в статистику не потрапляють. */
const PROD_HOSTS = ["ellen-soul.com", "www.ellen-soul.com"];
/**
 * Тестові пристрої (анонімні distinct_id PostHog), чиї перевірки на живому сайті не рахуємо:
 * браузер, яким Claude перевіряв тул на проді 2026-12-01. Додаткові — через env BANANA_STATS_EXCLUDE_DEVICES (через кому).
 */
export const TEST_DEVICES = ["01a21703-720d-73a3-adc0-bc2694c7d312"];

/** Тестові пристрої з коду й env, а також браузери, виключені кнопкою в адмінці (`fromAdmin`). */
export function excludedDevices(extra = process.env.BANANA_STATS_EXCLUDE_DEVICES ?? "", fromAdmin: string[] = []): string[] {
  const ids = [...TEST_DEVICES, ...extra.split(",").map((x) => x.trim()), ...fromAdmin];
  return [...new Set(ids.filter((x) => /^[A-Za-z0-9-]{8,64}$/.test(x)))];
}

export function realVisitors(devices: string[]): string {
  const hosts = PROD_HOSTS.map((h) => `'${h}'`).join(", ");
  const skip = devices.length ? ` AND distinct_id NOT IN (${devices.map((d) => `'${d}'`).join(", ")})` : "";
  return `properties.$host IN (${hosts})${skip}`;
}

// ── Запити. У текст потрапляють лише числа з перевірених дат і рядки з опису тула ──

const cond = (m: Measure): string => {
  const own = `(event = '${m.event}'${m.where ? ` AND ${m.where}` : ""})`;
  return m.or ? `(${own} OR ${cond(m.or)})` : own;
};
/**
 * «Відкрили» = подія tool_viewed. Від релізу R4 (2026-12-06, 09:43 UTC) до деплою
 * виправлення (2026-12-07, 20:13 UTC) вона губилась при прямому заході на тул
 * (PostHog ще не був запущений), а $pageview доходив, тож у цьому вікні (із запасом)
 * рахуємо й перегляд сторінки тула. Поза вікном — лише tool_viewed: інакше заглушка
 * «Скоро» вимкненого тула теж була б «відкрили».
 */
export const TOOL_VIEW_GAP = { from: 1796549400, to: 1796675400 } as const; // 2026-12-06 09:30 — 2026-12-07 20:30 UTC
const viewOf = (tool: ToolId): Measure => ({
  event: "tool_viewed",
  where: `properties.tool = '${tool}'`,
  or: {
    event: "$pageview",
    where: `properties.$pathname IN (${["uk", "ru", "en"].map((l) => `'/${l}/studio/${tool}'`).join(", ")}) AND toUnixTimestamp(timestamp) >= ${TOOL_VIEW_GAP.from} AND toUnixTimestamp(timestamp) < ${TOOL_VIEW_GAP.to}`,
  },
});

const LANG = "multiIf(properties.$pathname LIKE '/ru/%', 'ru', properties.$pathname LIKE '/en/%', 'en', 'uk')";
const LANG_LABELS = { uk: "Українська", ru: "Російська", en: "Англійська" };
const BUCKET_FORMAT: Record<StatsUnit, string> = { hour: "%H", day: "%Y-%m-%d", month: "%Y-%m" };

/** Усі лічильники тула без повторів: «відкрили», «скористались» і решта з опису, зокрема колонки «Разом». */
function measures(tool: ToolId, spec: ToolStatsSpec): Measure[] {
  const all = [
    viewOf(tool),
    spec.main,
    ...(spec.total ? [spec.total.of] : []),
    ...(spec.tiles ?? []).flatMap((t) => (typeof t.hint === "object" ? [t.of, t.hint.of] : [t.of])),
    ...(spec.actions ?? []).map((a) => a.of),
    ...(spec.columns ?? []).map((c) => c.of),
  ];
  return [...new Map(all.map((m) => [cond(m), m])).values()];
}

const sectionsOf = (spec: ToolStatsSpec): { title: string; groups: Breakdown[] }[] => [
  { title: "Мова", groups: [{ of: spec.main, by: LANG, labels: LANG_LABELS }] },
  ...(spec.sections ?? []),
];

export function statsQueries(tool: ToolId, range: StatsRange, now = new Date(), devices = excludedDevices()) {
  const spec = TOOL_STATS[tool];
  const start = dayStartUnix(range.from);
  const end = dayStartUnix(addDays(range.to, 1));
  // INTERVAL звужує читання таблиці, точні межі — київські дні в секундах.
  const back = Math.max(1, Math.ceil((now.getTime() / 1000 - start) / 86_400) + 1);
  const when = `timestamp >= now() - INTERVAL ${back} DAY AND toUnixTimestamp(timestamp) >= ${start} AND toUnixTimestamp(timestamp) < ${end} AND ${realVisitors(devices)}`;

  const counted = measures(tool, spec);
  const all = (list: Measure[]) => `(${[...new Set(list.map(cond))].join(" OR ")})`;
  const columns = [spec.main, ...(spec.columns ?? []).map((c) => c.of)];
  const bucket = `formatDateTime(toTimeZone(timestamp, '${STUDIO_ZONE}'), '${BUCKET_FORMAT[unitOf(range)]}')`;

  return {
    totals: `SELECT ${counted.map((m, i) => `countIf(${cond(m)}) AS n${i}, uniqIf(distinct_id, ${cond(m)}) AS d${i}`).join(", ")} FROM events WHERE ${when} AND ${all(counted)}`,
    perDevice: `SELECT uses, count() AS devices FROM (SELECT distinct_id, count() AS uses FROM events WHERE ${when} AND ${cond(spec.main)} GROUP BY distinct_id) GROUP BY uses ORDER BY uses LIMIT 1000`,
    series: `SELECT ${bucket} AS bucket, ${columns.map((m, i) => `countIf(${cond(m)}) AS c${i}`).join(", ")}, uniqIf(distinct_id, ${cond(spec.main)}) AS used, uniqIf(distinct_id, ${cond(viewOf(tool))}) AS opened FROM events WHERE ${when} AND ${all([viewOf(tool), ...columns])} GROUP BY bucket ORDER BY bucket LIMIT 1000`,
    breakdown: sectionsOf(spec)
      .flatMap((s, si) => s.groups.map((g, gi) => `SELECT '${si}.${gi}' AS grp, ${g.by} AS key, count() AS n FROM events WHERE ${when} AND ${cond(g.of)} GROUP BY key`))
      .join(" UNION ALL "),
  };
}

// ── Розбір відповідей (чисті функції — перевіряються в npm test) ──

export type Row = unknown[];
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const fmt = (n: number) => n.toLocaleString("uk-UA");
const share = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

/** Українська множина: 1 карта, 2 карти, 5 карт. */
function word(n: number, [one, few, many]: [string, string, string]): string {
  const d = n % 10;
  const h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

export function shapeStats(
  tool: ToolId,
  range: StatsRange,
  rows: { totals: Row[]; perDevice: Row[]; series: Row[]; breakdown: Row[] },
  now = new Date(),
): ToolStats {
  const spec = TOOL_STATS[tool];
  const first = rows.totals[0] ?? [];
  const index = new Map(measures(tool, spec).map((m, i) => [cond(m), i]));
  const count = (m: Measure) => num(first[(index.get(cond(m)) ?? 0) * 2]);
  const devices = (m: Measure) => num(first[(index.get(cond(m)) ?? 0) * 2 + 1]);

  const uses = count(spec.main);
  const opened = devices(viewOf(tool));
  let used = 0;
  let sum = 0;
  let max = 0;
  const perDevice = BUCKETS.map((b) => {
    const last = b.max === Infinity ? b.min : b.max;
    return { label: `${b.label} ${word(last, spec.forms)}`, value: 0 };
  });
  for (const [n, d] of rows.perDevice) {
    const times = num(n);
    const people = num(d);
    used += people;
    sum += times * people;
    if (people > 0) max = Math.max(max, times);
    const i = BUCKETS.findIndex((b) => times >= b.min && times <= b.max);
    if (i >= 0) perDevice[i].value += people;
  }

  const found = new Map<string, Map<string, number>>();
  for (const [grp, key, n] of rows.breakdown) {
    const g = found.get(String(grp)) ?? new Map<string, number>();
    g.set(String(key), (g.get(String(key)) ?? 0) + num(n));
    found.set(String(grp), g);
  }

  const byBucket = new Map(rows.series.map(([b, ...values]) => [String(b), values.map(num)]));
  // Ті самі назви й ті самі числа, що в плитках: «Разом» таблиці має з ними збігатися.
  const columns = [spec.uses, ...(spec.columns ?? []).map((c) => c.label), spec.used, "Відкрили"];
  const totals = [uses, ...(spec.columns ?? []).map((c) => count(c.of)), used, opened];

  return {
    tool,
    range,
    unit: unitOf(range),
    generatedAt: now.toISOString(),
    note: spec.note,
    of: spec.forms[2],
    tiles: [
      { label: "Відкрили", value: opened, hint: "пристроїв" },
      { label: spec.used, value: used, hint: `пристроїв · ${share(used, opened)} від тих, хто відкрив` },
      { label: spec.uses, value: uses, hint: spec.total ? `${spec.total.label} — ${fmt(count(spec.total.of))}` : "за період" },
      { label: "На один пристрій", value: used ? Math.round((sum / used) * 10) / 10 : 0, hint: `у середньому · найбільше — ${fmt(max)}` },
      ...(spec.tiles ?? []).map((t) => ({
        label: t.label,
        value: count(t.of),
        hint:
          typeof t.hint === "object" ? `${t.hint.label} — ${fmt(count(t.hint.of))}`
          : t.hint ?? `з ${fmt(devices(t.of))} ${word(devices(t.of), ["пристрою", "пристроїв", "пристроїв"])}`,
      })),
    ],
    perDevice: { title: `Скільки ${spec.forms[2]} з одного пристрою`, rows: perDevice, total: used },
    actions: spec.actions
      ? { rows: spec.actions.map((a) => ({ label: a.label, value: count(a.of) })).filter((r) => r.value > 0), total: uses }
      : null,
    sections: sectionsOf(spec).map((s, si) => ({
      title: s.title,
      groups: s.groups.map((g, gi) => {
        const groupRows = [...(found.get(`${si}.${gi}`) ?? [])]
          .map(([key, value]) => ({ label: g.labels[key] ?? (key === "?" ? "Невідомо" : key), value }))
          .sort((a, b) => b.value - a.value);
        return { rows: groupRows, total: groupRows.reduce((t, r) => t + r.value, 0) };
      }),
    })),
    series: {
      columns,
      rows: bucketsOf(range).map((bucket) => ({ bucket, values: columns.map((_, i) => byBucket.get(bucket)?.[i] ?? 0) })),
      totals,
      distinct: [columns.length - 2, columns.length - 1],
    },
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

export async function hogql(cfg: NonNullable<ReturnType<typeof statsConfig>>, query: string): Promise<Row[]> {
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

const cache = new Map<string, { at: number; data: ToolStats }>();
const TTL_MS = 5 * 60_000;
const CACHE_MAX = 100;

/** Статистика тула за період (кеш 5 хв на інстанс — ліміти PostHog API). */
export async function loadToolStats(tool: ToolId, range: StatsRange, fresh = false, fromAdmin: string[] = []): Promise<ToolStats> {
  const cfg = statsConfig();
  if (!cfg) throw new Error("not_configured");
  const devices = excludedDevices(undefined, fromAdmin);
  const key = `${tool}|${range.from}|${range.to}|${devices.join(",")}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.data;

  // PostHog виконує не більше трьох запитів проєкту одночасно, тому йдемо парами.
  const q = statsQueries(tool, range, new Date(), devices);
  const [totals, perDevice] = await Promise.all([hogql(cfg, q.totals), hogql(cfg, q.perDevice)]);
  const [series, breakdown] = await Promise.all([hogql(cfg, q.series), hogql(cfg, q.breakdown)]);
  const data = shapeStats(tool, range, { totals, perDevice, series, breakdown });
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, { at: Date.now(), data });
  return data;
}
