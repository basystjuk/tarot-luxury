/**
 * Сніг на сайті: коли йде і скільки його. Редагується на /admin/celebration,
 * лежить у документі контенту (ключ `snow`). Сам сніг малює components/snow/.
 */

import { studioDayISO } from "./time/day";

export type SnowAmount = "light" | "normal" | "heavy";

export interface SnowConfig {
  enabled: boolean;
  /** Перший і останній день снігу, обидва включно, за Києвом (YYYY-MM-DD). */
  startDate: string;
  endDate: string;
  amount: SnowAmount;
  /** Новорічні прикраси в ті самі дні: гірлянда під шапкою, сани й сніговик над футером. */
  decor: boolean;
  /** Раз за візит лампочки гірлянди загоряються хвилею, зліва направо за 1,2 с. */
  garlandWave: boolean;
  /** Яскравіші лампочки з теплим ореолом, що менше пригасають (полотно 2026-12-09); false — як було. */
  garlandBright: boolean;
}

/** У тому порядку, в якому їх показує адмінка. */
export const SNOW_AMOUNTS: { id: SnowAmount; label: string }[] = [
  { id: "light", label: "Легкий" },
  { id: "normal", label: "Звичайний" },
  { id: "heavy", label: "Густий" },
];

/** Діє, поки в адмінці не збережено інше. */
export const DEFAULT_SNOW: SnowConfig = {
  enabled: true,
  startDate: "2026-12-01",
  endDate: "2027-01-14",
  amount: "normal",
  decor: true,
  garlandWave: true,
  garlandBright: true,
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Повне налаштування з того, що лежить у документі: зіпсоване поле бере значення за замовчуванням. */
export function normalizeSnow(raw: unknown): SnowConfig {
  const c = (raw ?? {}) as Partial<SnowConfig>;
  const day = (value: unknown, fallback: string) => (typeof value === "string" && DAY.test(value) ? value : fallback);
  return {
    enabled: typeof c.enabled === "boolean" ? c.enabled : DEFAULT_SNOW.enabled,
    startDate: day(c.startDate, DEFAULT_SNOW.startDate),
    endDate: day(c.endDate, DEFAULT_SNOW.endDate),
    amount: SNOW_AMOUNTS.some((a) => a.id === c.amount) ? (c.amount as SnowAmount) : DEFAULT_SNOW.amount,
    decor: typeof c.decor === "boolean" ? c.decor : DEFAULT_SNOW.decor,
    garlandWave: typeof c.garlandWave === "boolean" ? c.garlandWave : DEFAULT_SNOW.garlandWave,
    garlandBright: typeof c.garlandBright === "boolean" ? c.garlandBright : DEFAULT_SNOW.garlandBright,
  };
}

/** Чи йде сніг цього дня. Дати ISO порівнюються як рядки. */
export function isSnowing(c: SnowConfig, today = studioDayISO()): boolean {
  return c.enabled && c.startDate <= today && today <= c.endDate;
}

/** Скільки снігу показати зараз; null — сьогодні його немає. */
export function snowNow(raw: unknown, today = studioDayISO()): SnowAmount | null {
  const c = normalizeSnow(raw);
  return isSnowing(c, today) ? c.amount : null;
}
