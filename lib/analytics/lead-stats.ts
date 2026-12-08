/**
 * Заявки на послуги для адмінки (BACKLOG S11, запит власника 2026-12-08): скільки людей
 * пишуть Еллен через сайт. Рахуємо дві події, які шле сайт:
 *
 * - `lead_sent` — форма запису надіслана, і Еллен її отримала (`/api/contact` відповів OK;
 *   components/ui/BookingFormContent.tsx). Властивості: `service` — українська назва послуги
 *   або «Особистий запит», `via` — як людина просить звʼязатися (telegram / whatsapp / instagram).
 * - `contact_click` — натиснули Telegram, WhatsApp чи Instagram Еллен у блоці «Швидкий звʼязок»
 *   (components/ui/QuickContactLinks.tsx: сторінка «Контакти» і вікно на FAQ) або під формою, що не
 *   відправилась. Властивість `to`.
 *
 * Особистих даних у подіях немає: ні імені, ні контакту, ні тексту заявки.
 * Ті самі правила, що в site-stats.ts і tool-stats.ts: лише живий ellen-soul.com, без тестових
 * пристроїв і браузерів, які власник не рахує, дні за Києвом, назовні — тільки кількості.
 */

import { STUDIO_ZONE } from "../time/day";
import { pageLabel } from "./site-pages";
import { PATH, merge, top, total } from "./site-stats";
import { addDays, bucketsOf, dayStartUnix, unitOf, type StatsRange, type StatsSeries, type StatsUnit } from "./stats-period";
import { excludedDevices, hogql, realVisitors, statsConfig, type Row, type StatRow } from "./tool-stats";

export interface LeadStats {
  range: StatsRange;
  unit: StatsUnit;
  generatedAt: string;
  tiles: { label: string; value: number; hint: string }[];
  /** Заявки, переходи, відвідувачі — по годинах, днях або місяцях; «Разом» дорівнює плиткам. */
  series: StatsSeries;
  sections: { title: string; description: string; rows: StatRow[]; total: number }[];
}

/** Події заявок — ті самі назви, що шле сайт. */
export const LEAD_EVENTS = { sent: "lead_sent", click: "contact_click" } as const;

const BUCKET_FORMAT: Record<StatsUnit, string> = { hour: "%H", day: "%Y-%m-%d", month: "%Y-%m" };

// ── Запити. У текст потрапляють лише числа з перевірених дат і назви подій звідси ──

export function leadQueries(range: StatsRange, now = new Date(), devices = excludedDevices()) {
  const start = dayStartUnix(range.from);
  const end = dayStartUnix(addDays(range.to, 1));
  const back = Math.max(1, Math.ceil((now.getTime() / 1000 - start) / 86_400) + 1);
  const where = `event IN ('${LEAD_EVENTS.sent}', '${LEAD_EVENTS.click}') AND timestamp >= now() - INTERVAL ${back} DAY AND toUnixTimestamp(timestamp) >= ${start} AND toUnixTimestamp(timestamp) < ${end} AND ${realVisitors(devices)}`;
  const bucket = `formatDateTime(toTimeZone(timestamp, '${STUDIO_ZONE}'), '${BUCKET_FORMAT[unitOf(range)]}')`;
  const counts = `countIf(event = '${LEAD_EVENTS.sent}') AS leads, countIf(event = '${LEAD_EVENTS.click}') AS clicks, uniq(distinct_id) AS people`;
  const by = (grp: string, event: string, prop: string) =>
    `SELECT '${grp}' AS grp, ifNull(toString(properties.${prop}), '?') AS key, count() AS n FROM events WHERE ${where} AND event = '${event}' GROUP BY key`;

  return {
    totals: `SELECT ${counts} FROM events WHERE ${where}`,
    series: `SELECT ${bucket} AS bucket, ${counts} FROM events WHERE ${where} GROUP BY bucket ORDER BY bucket LIMIT 1000`,
    breakdown: [
      by("service", LEAD_EVENTS.sent, "service"),
      by("via", LEAD_EVENTS.sent, "via"),
      by("to", LEAD_EVENTS.click, "to"),
      `SELECT 'page' AS grp, ${PATH} AS key, count() AS n FROM events WHERE ${where} GROUP BY key`,
    ].join(" UNION ALL "),
  };
}

// ── Розбір відповідей (чисті функції — перевіряються в npm test) ──

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const CHANNELS: Record<string, string> = { telegram: "Telegram", whatsapp: "WhatsApp", instagram: "Instagram" };
const unknown = (key: string) => (key === "?" || key === "" ? "Невідомо" : key);

export function shapeLeadStats(range: StatsRange, rows: { totals: Row[]; series: Row[]; breakdown: Row[] }, now = new Date()): LeadStats {
  const [leads, clicks, people] = [0, 1, 2].map((i) => num(rows.totals[0]?.[i]));
  // Ті самі назви, що в плитках: «Разом» таблиці має з ними збігатися.
  const columns = ["Заявок з форми", "Переходів до Еллен", "Відвідувачів"];
  const byBucket = new Map(rows.series.map(([b, ...values]) => [String(b), values.map(num)]));
  const group = (grp: string, label: (key: string) => string) =>
    merge(rows.breakdown.filter((r) => String(r[0]) === grp).map(([, key, n]) => ({ label: label(String(key ?? "?")), value: num(n) })));
  const services = group("service", unknown);
  const via = group("via", (k) => CHANNELS[k] ?? unknown(k));
  const to = group("to", (k) => CHANNELS[k] ?? unknown(k));
  const pages = top(group("page", pageLabel), 10);

  return {
    range,
    unit: unitOf(range),
    generatedAt: now.toISOString(),
    tiles: [
      { label: columns[0], value: leads, hint: "дійшли до Еллен у Telegram" },
      { label: columns[1], value: clicks, hint: "натиснули її Telegram, WhatsApp чи Instagram" },
      { label: columns[2], value: people, hint: "різних браузерів, що написали чи перейшли" },
    ],
    series: {
      columns,
      rows: bucketsOf(range).map((bucket) => ({ bucket, values: columns.map((_, i) => byBucket.get(bucket)?.[i] ?? 0) })),
      totals: [leads, clicks, people],
      distinct: [2],
    },
    sections: [
      { title: "Які послуги", description: "Що вибрали у формі. Відсоток — від заявок з форми.", rows: services, total: total(services) },
      { title: "Як просять звʼязатися", description: "Що вибрали у формі. Відсоток — від заявок з форми.", rows: via, total: total(via) },
      { title: "Куди переходять", description: "Відсоток — від переходів до Еллен.", rows: to, total: total(to) },
      {
        title: "На якій сторінці",
        description: "Де надіслали форму чи натиснули контакт. Відсоток — від усіх заявок і переходів.",
        rows: pages,
        total: total(pages),
      },
    ],
  };
}

// ── Запит до PostHog ──

const cache = new Map<string, { at: number; data: LeadStats }>();
const TTL_MS = 5 * 60_000;
const CACHE_MAX = 100;

/** Заявки за період (кеш 5 хв на інстанс — ліміти PostHog API). */
export async function loadLeadStats(range: StatsRange, fresh = false, fromAdmin: string[] = []): Promise<LeadStats> {
  const cfg = statsConfig();
  if (!cfg) throw new Error("not_configured");
  const devices = excludedDevices(undefined, fromAdmin);
  const key = `${range.from}|${range.to}|${devices.join(",")}`;
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < TTL_MS) return hit.data;

  // PostHog виконує не більше трьох запитів проєкту одночасно.
  const q = leadQueries(range, new Date(), devices);
  const [totals, series, breakdown] = await Promise.all([hogql(cfg, q.totals), hogql(cfg, q.series), hogql(cfg, q.breakdown)]);
  const data = shapeLeadStats(range, { totals, series, breakdown });
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, { at: Date.now(), data });
  return data;
}
