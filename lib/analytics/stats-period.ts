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

/** Мить, коли в Києві починається цей день (секунди Unix); літній час враховано. */
export function dayStartUnix(iso: string): number {
  for (const offset of [2, 3]) {
    const ms = utc(iso) - offset * 3_600_000;
    if (studioDayISO(new Date(ms)) === iso && studioDayISO(new Date(ms - 1)) !== iso) return ms / 1000;
  }
  return utc(iso) / 1000;
}
