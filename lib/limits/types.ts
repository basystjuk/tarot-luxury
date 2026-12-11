/**
 * Ліміти сервісів, на яких стоїть сайт, — для вкладки адмінки «Ліміти сервісів».
 * Знімок збирає lib/limits/collect.ts, зберігає lib/limits/store.ts.
 */

/** ok < 70 %, warn 70–89 %, danger ≥ 90 %; info — лише довідка, unknown — виміряти не вдалося. */
export type LimitLevel = "ok" | "warn" | "danger" | "info" | "unknown";

export interface LimitRow {
  id: string;
  /** Що обмежено: «Запити до AI за добу». */
  name: string;
  /** Скільки дозволено: «1 000 на добу». */
  limit: string;
  /** Виміряне використання (для смужки). Немає — сервіс не дає цих даних. */
  used?: number;
  max?: number;
  /** Як показати використання: «312», «48 МБ». Немає used — пояснення, де дивитись. */
  usedText: string;
  /** Що станеться, якщо перевищити, або підказка. */
  note?: string;
  level: LimitLevel;
}

export type ServiceState = "ok" | "error" | "off";

export interface ServiceLimits {
  id: string;
  name: string;
  /** Тариф: «Безкоштовний (Free)». */
  plan: string;
  /** Що сервіс робить для сайту. */
  role: string;
  /** Кабінет сервісу, де видно точне використання. */
  link?: { href: string; label: string };
  state: ServiceState;
  /** Чому сервіс не перевірився (без ключів і без даних людей). */
  error?: string;
  rows: LimitRow[];
}

export type LimitsTrigger = "daily" | "deploy" | "manual";

export interface LimitsSnapshot {
  version: 1;
  generatedAt: string;
  trigger: LimitsTrigger;
  /** VERCEL_DEPLOYMENT_ID, з яким знімок зібрано: інший деплой — знімок застарів. */
  deployment: string | null;
  /** Перші 7 знаків коміту, якщо Vercel його дав. */
  commit: string | null;
  /** Коли ліміти тарифів звірено з сайтами сервісів (вручну). */
  catalogCheckedAt: string;
  services: ServiceLimits[];
  /**
   * Про які рядки (`сервіс/рядок`) уже написали в Telegram, що ліміт ≥ 90 %:
   * повторно не пишемо, доки рядок не повернеться в норму (lib/limits/alerts.ts).
   */
  alerted?: string[];
}

export function levelOf(used: number, max: number): LimitLevel {
  if (!(max > 0)) return "unknown";
  const share = used / max;
  if (share >= 0.9) return "danger";
  if (share >= 0.7) return "warn";
  return "ok";
}

/** Знімок зібрано на іншому деплої (або його ще нема) — треба зібрати новий. Локально деплою нема: лише коли знімка нема. */
export function isStaleFor(snapshot: Pick<LimitsSnapshot, "deployment"> | null, deployment: string | null): boolean {
  if (!snapshot) return true;
  return deployment !== null && snapshot.deployment !== deployment;
}
