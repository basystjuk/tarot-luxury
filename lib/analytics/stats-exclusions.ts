/**
 * «Не рахувати цей браузер» (запит власника 2026-12-05): власниця й адміністратор
 * не мають потрапляти в статистику, а IP у них міняється, тож позначаємо браузер.
 *
 * Дві частини:
 *  - прапорець у localStorage сайту (`STATS_OFF_KEY`, stats-off.ts): PostHogProvider тоді взагалі не
 *    вмикає PostHog у цьому браузері — нові відвідування не надсилаються; а вкладки сайту, відкриті
 *    до натискання, викидають кожну подію через `before_send` (`dropWhenStatsOff`);
 *  - список у документі контенту (`STATS_EXCLUDED_KEY`, приватний ключ — на сайт не
 *    віддається): анонімні ідентифікатори PostHog цих браузерів, щоб і їхні минулі
 *    перегляди зникли з усієї статистики (відвідування й інструменти).
 *
 * Очищені дані браузера або приватне вікно = новий браузер: кнопку треба натиснути знову.
 */

export const STATS_OFF_KEY = "es_stats_off";
export const STATS_EXCLUDED_KEY = "stats_excluded_devices";

export interface ExcludedBrowser {
  /** Анонімний distinct_id PostHog; лише літери, цифри й дефіси. */
  id: string;
  /** «Chrome · macOS» — щоб власник упізнав свій браузер у списку. */
  label: string;
  /** ISO-час, коли виключено. */
  at: string;
}

export const ID = /^[A-Za-z0-9-]{8,64}$/;

/** Лише справжні записи з документа; сміття й дублікати відкидаємо. */
export function parseExcluded(raw: unknown): ExcludedBrowser[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ExcludedBrowser[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, label, at } = item as Record<string, unknown>;
    if (typeof id !== "string" || !ID.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      label: typeof label === "string" ? label.slice(0, 80) : "Браузер",
      at: typeof at === "string" ? at.slice(0, 40) : "",
    });
  }
  return out;
}

export const excludedIds = (raw: unknown): string[] => parseExcluded(raw).map((b) => b.id);

/** Коротка назва браузера й системи з userAgent. */
export function browserLabel(ua: string): string {
  const browser =
    /Edg\//.test(ua) ? "Edge"
    : /OPR\/|Opera/.test(ua) ? "Opera"
    : /YaBrowser/.test(ua) ? "Яндекс.Браузер"
    : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox\/|FxiOS/.test(ua) ? "Firefox"
    : /Chrome\/|CriOS/.test(ua) ? "Chrome"
    : /Safari\//.test(ua) ? "Safari"
    : "Браузер";
  const system =
    /iPhone/.test(ua) ? "iPhone"
    : /iPad/.test(ua) ? "iPad"
    : /Android/.test(ua) ? "Android"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS"
    : /Windows/.test(ua) ? "Windows"
    : /Linux/.test(ua) ? "Linux"
    : "";
  return system ? `${browser} · ${system}` : browser;
}
