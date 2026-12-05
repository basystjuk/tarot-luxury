/**
 * Central registry of Soul Studio tools.
 *
 * Each tool has a stable `id` (also the URL slug under `/studio/`) and a
 * default enabled flag. Admins can toggle tools on/off; the live state lives
 * in the `site-content.json` blob under `tools_enabled`. Disabled tools are
 * hidden from public listings and their pages render a "Coming Soon" stub,
 * unless the visitor has the preview cookie set.
 */

export type ToolId =
  | "daily-card"
  | "numerology"
  | "compatibility"
  | "moon-phase"
  | "natal-chart"
  | "horoscope"
  | "year-forecast"
  | "dreams"
  | "banana-tarot";

/** Every tool, in the built-in order (the admin can renumber them). */
export const ALL_TOOL_IDS: ToolId[] = [
  "daily-card",
  "numerology",
  "compatibility",
  "moon-phase",
  "natal-chart",
  "horoscope",
  "year-forecast",
  "dreams",
  "banana-tarot",
];

/**
 * Defaults. Anything not yet ready ships as disabled so the public never
 * sees a half-built tool.
 *
 * Currently OFF (in active polish — owner can re-enable from admin once
 * admin save is verified working):
 *   - compatibility  (Phase N9 — needs synastry build-out)
 *
 * Natal Chart was enabled in Phase М7+М17 once the planet positions
 * (М1), Placidus algorithm (М7) and AI portrait endpoint were live.
 */
export const DEFAULT_TOOLS_ENABLED: Record<ToolId, boolean> = {
  "daily-card": true,
  numerology: true,
  // Enabled live for iteration (Phase N9 / co-design). The tool's
  // synastry math leans on Phase M1 planet positions which are now
  // correct, so visible-but-being-improved is the right state.
  compatibility: true,
  "moon-phase": true,
  "natal-chart": true,
  // Phase H1 — personalised daily horoscope + Window of Luck.
  // Deterministic core works for everyone; AI synthesis is auth-gated.
  horoscope: true,
  // Phase H2 — Year forecast: Solar Return + Secondary Progressions.
  // Deterministic engine + reused natal wheel; AI synthesis auth-gated.
  "year-forecast": true,
  // Phase D1 — Сонник: deterministic symbol detection (free) + AI dream
  // analysis (auth-gated) + SEO dream dictionary.
  dreams: true,
  // Banana Tarot — жартівливе таро 18+ (без AI). Реліз 2026-12-01 (рішення власника:
  // «відразу заливай і роби доступним»). Лишається noindex і поза sitemap.
  "banana-tarot": true,
};

/** Human-readable labels for the admin toggles (uk/ru/en). */
export const TOOL_LABELS: Record<ToolId, { uk: string; ru: string; en: string }> = {
  "daily-card":   { uk: "Карта дня",          ru: "Карта дня",            en: "Card of the Day" },
  numerology:     { uk: "Нумерологія",        ru: "Нумерология",          en: "Numerology" },
  compatibility:  { uk: "Карта сумісності",   ru: "Карта совместимости",  en: "Compatibility Map" },
  "moon-phase":   { uk: "Місячний провідник", ru: "Лунный проводник",     en: "Moon Guide" },
  "natal-chart":  { uk: "Натальна карта",     ru: "Натальная карта",      en: "Natal Chart" },
  horoscope:      { uk: "Гороскоп дня",       ru: "Гороскоп дня",         en: "Daily Horoscope" },
  "year-forecast":{ uk: "Прогноз року",       ru: "Прогноз года",         en: "Year Forecast" },
  dreams:         { uk: "Сонник",             ru: "Сонник",               en: "Dream Interpreter" },
  "banana-tarot": { uk: "Banana Tarot 18+",   ru: "Banana Tarot 18+",     en: "Banana Tarot 18+" },
};

export function isToolEnabled(
  id: ToolId,
  toolsEnabled: Partial<Record<ToolId, boolean>> | undefined | null
): boolean {
  if (!toolsEnabled) return DEFAULT_TOOLS_ENABLED[id];
  const v = toolsEnabled[id];
  return typeof v === "boolean" ? v : DEFAULT_TOOLS_ENABLED[id];
}

/**
 * Order of the tools in Soul Studio and on the home page, as numbered in the
 * admin (`tools_order` in the content document). Ids the code does not know are
 * dropped; a tool added after the last save goes to the end.
 */
export function toolsOrder(stored: unknown): ToolId[] {
  const known = Array.isArray(stored)
    ? stored.filter((id): id is ToolId => (ALL_TOOL_IDS as unknown[]).includes(id))
    : [];
  return [...new Set([...known, ...ALL_TOOL_IDS])];
}

/** Gives a tool a new number (1 = first); the others move over. */
export function withToolAt(order: readonly ToolId[], id: ToolId, position: number): ToolId[] {
  const rest = order.filter((t) => t !== id);
  const at = Math.min(Math.max(position, 1), order.length) - 1;
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}
