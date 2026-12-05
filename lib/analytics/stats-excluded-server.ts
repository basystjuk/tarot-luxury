/**
 * Браузери, які власник виключив зі статистики кнопкою в адмінці: читаємо зі
 * збереженого документа контенту (приватний ключ), без кешу сторінок — лише на сервері.
 */

import { loadStoredContent } from "../public-content";
import { STATS_EXCLUDED_KEY, excludedIds } from "./stats-exclusions";

export async function adminExcludedBrowsers(): Promise<string[]> {
  try {
    const doc = await loadStoredContent();
    return excludedIds(doc?.[STATS_EXCLUDED_KEY]);
  } catch (err) {
    // Без списку статистика все одно показується, лише з цими браузерами.
    console.error("[stats] excluded browsers unreadable:", err instanceof Error ? err.message : err);
    return [];
  }
}
