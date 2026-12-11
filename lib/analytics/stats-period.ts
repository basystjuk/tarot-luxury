/**
 * Період статистики: «День», 7 / 30 / 90 днів або будь-які дні з календаря.
 * Один для всіх екранів статистики (адмінка показує його через PeriodPicker).
 *
 * Межі завжди цілі дні за Києвом, обидва кінці включно: «День» — це сьогодні
 * від опівночі, а не останні 24 години. Чисті функції, працюють і в браузері.
 */

import { studioDayISO } from "../time/day";

export interface StatsRange {
  /** YYYY-MM-DD */
  from: string;
  to: string;
}

/** Готові періоди: стільки останніх днів разом із сьогоднішнім. */
export const PERIOD_PRESETS = [1, 7, 30, 90] as const;

/** Що показано, коли статистику щойно відкрили: «День», тобто сьогодні (рішення власника 2026-12-11). */
export const DEFAULT_PERIOD_DAYS = 1;

export type StatsUnit = "hour" | "day" | "month";

/** День, коли на сайті зʼявилась аналітика: раніше рахувати нічого. */
export const STATS_SINCE = "2026-05-25";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: string, n: number) => isoOf(utc(iso) + n * DAY_MS);

export const lastDays = (n: number, today = studioDayISO()): StatsRange => ({ from: addDays(today, 1 - n), to: today });

export const daysIn = (r: StatsRange) => Math.round((utc(r.to) - utc(r.from)) / DAY_MS) + 1;

/** Такий самий за довжиною період поруч: -1 — попередній, 1 — наступний (не далі за сьогодні). */
export function shiftRange(r: StatsRange, direction: -1 | 1, today = studioDayISO()): StatsRange {
  const n = daysIn(r);
  const to = addDays(r.to, direction * n);
  if (to > today) return lastDays(n, today);
  const from = addDays(r.from, direction * n);
  return { from: from < STATS_SINCE ? STATS_SINCE : from, to };
}

/** Дні з адреси запиту; null, якщо там не справжні дні або кінець раніше за початок. */
export function parseRange(from: string | null, to: string | null, today = studioDayISO()): StatsRange | null {
  const ok = (d: string | null): d is string => d !== null && DAY.test(d) && !Number.isNaN(utc(d)) && isoOf(utc(d)) === d;
  if (!ok(from) || !ok(to) || from > to || to > today || from < STATS_SINCE) return null;
  return { from, to };
}

/** Один день ділимо на години, до трьох місяців — на дні, далі — на місяці. */
export function unitOf(r: StatsRange): StatsUnit {
  const n = daysIn(r);
  return n === 1 ? "hour" : n <= 92 ? "day" : "month";
}

/** Усі відрізки періоду по порядку, зокрема порожні: "00"…"23", дні або місяці YYYY-MM. */
export function bucketsOf(r: StatsRange): string[] {
  const unit = unitOf(r);
  if (unit === "hour") return Array.from({ length: 24 }, (_, h) => String(h).padStart(2, "0"));
  const days = Array.from({ length: daysIn(r) }, (_, i) => addDays(r.from, i));
  return unit === "day" ? days : [...new Set(days.map((d) => d.slice(0, 7)))];
}

/** Числа по годинах, днях або місяцях і «Разом» за весь період. */
export interface StatsSeries {
  columns: string[];
  rows: { bucket: string; values: number[] }[];
  /** За весь період, по колонці: ті самі числа, що в плитках. */
  totals: number[];
  /**
   * Колонки, що рахують різних (пристрої, відвідувачів, візити). Хто був у кількох годинах
   * (днях), той є в кожному рядку, а в «Разом» — один раз, тож рядки можуть давати більше.
   * Решта колонок — скільки разів (переглядів, обранців): вони складаються в «Разом».
   */
  distinct: number[];
}

/** Колонки з `distinct`, де сума рядків більша за «Разом»: під таблицею це треба пояснити. */
export function unevenColumns(series: StatsSeries): number[] {
  const sum = (i: number) => series.rows.reduce((t, r) => t + (r.values[i] ?? 0), 0);
  return series.distinct.filter((i) => sum(i) !== (series.totals[i] ?? 0));
}

/**
 * Цілі відсотки від `total`. Коли рядки — частини `total` (сума рядків = `total`), разом рівно 100:
 * лишок дістається рядкам із найбільшою дробовою частиною, бо 5 і 3 з 8 — це 62,5% і 37,5%,
 * а окремо округлені 63% + 38% = 101%. Коли не частини (дії, яких буває понад 100%) — звичайне
 * округлення. `total` = 0 — NaN («—» на екрані).
 */
export function percents(values: number[], total: number): number[] {
  if (!total) return values.map(() => NaN);
  const exact = values.map((v) => (v / total) * 100);
  if (values.reduce((t, v) => t + v, 0) !== total) return exact.map(Math.round);
  // 1e-9: 29/100*100 у числах з плаваючою комою — 28,999…, а не 29.
  const whole = exact.map((e) => Math.floor(e + 1e-9));
  const order = exact.map((_, i) => i).sort((a, b) => exact[b] - whole[b] - (exact[a] - whole[a]) || a - b);
  let left = 100 - whole.reduce((t, v) => t + v, 0);
  for (const i of order) {
    if (left <= 0) break;
    whole[i]++;
    left--;
  }
  return whole;
}

/** Мить, коли в Києві починається цей день (секунди Unix); літній час враховано. */
export function dayStartUnix(iso: string): number {
  for (const offset of [2, 3]) {
    const ms = utc(iso) - offset * 3_600_000;
    if (studioDayISO(new Date(ms)) === iso && studioDayISO(new Date(ms - 1)) !== iso) return ms / 1000;
  }
  return utc(iso) / 1000;
}
