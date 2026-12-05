/**
 * Назви сторінок і джерел для екрана «Відвідування сайту» (lib/analytics/site-stats.ts).
 * Чисті функції без серверного коду: їх використовує і сторінка адмінки.
 */

import { ALL_TOOL_IDS, TOOL_LABELS } from "../tools-config";

// ── Сторінки ──

/** Шлях без мови й кінцевої «/»: так його рахує запит. Лише безпечні символи — він іде в текст запиту. */
const PAGE = /^\/[a-z0-9\-/]{0,120}$/;

export function parsePage(raw: string | null): string | null {
  if (!raw) return null;
  return PAGE.test(raw) && !raw.includes("//") && (raw === "/" || !raw.endsWith("/")) ? raw : null;
}

const STATIC_PAGES: Record<string, string> = {
  "/": "Головна",
  "/studio": "Soul Studio",
  "/tools": "Інструменти (стара адреса → Soul Studio)",
  "/services": "Послуги та ціни",
  "/about": "Про мене",
  "/faq": "Питання та відповіді",
  "/contacts": "Контакти",
  "/blog": "Блог",
  "/account": "Кабінет",
  "/account/sign-in": "Вхід у кабінет",
  "/dreams": "Сонник: словник символів",
};

/** Назва сторінки для людей; невідомі шляхи — як є. */
export function pageLabel(path: string): string {
  if (STATIC_PAGES[path]) return STATIC_PAGES[path];
  const tool = ALL_TOOL_IDS.find((id) => path === `/studio/${id}`);
  if (tool) return TOOL_LABELS[tool].uk;
  const symbol = /^\/dreams\/([a-z0-9-]+)$/.exec(path);
  if (symbol) return `Сонник: «${symbol[1]}»`;
  return path;
}

// ── Джерела ──

/** Домени, які варто зводити в одне джерело: google.com.ua і google.de — це Google. */
/**
 * Застосунки на Android передають не сайт, а назву пакета (бачили на проді 2026-12-05:
 * `org.telegram.messenger`, `com.google.android.googlequicksearchbox`). Порядок важливий:
 * YouTube і Gmail — теж пакети Google, Threads — пакет Instagram.
 */
const SOURCE_GROUPS: [RegExp, string][] = [
  [/^com\.google\.android\.youtube/, "YouTube"],
  [/^com\.google\.android\.gm$/, "Gmail"],
  [/^com\.instagram\.barcelona$/, "Threads"],
  [/^com\.instagram\./, "Instagram"],
  [/^(org\.telegram\.|org\.thunderdog\.challegram|nekox\.messenger)/, "Telegram"],
  [/^com\.facebook\./, "Facebook"],
  [/^(com\.zhiliaoapp\.musically|com\.ss\.android\.ugc\.)/, "TikTok"],
  [/^com\.viber\./, "Viber"],
  [/^com\.whatsapp/, "WhatsApp"],
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)yandex\./, "Яндекс"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/, "Telegram"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "Facebook"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)(threads\.net|threads\.com)$/, "Threads"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "ChatGPT"],
];

export function sourceLabel(domain: string): string {
  const d = domain.trim().toLowerCase().replace(/^www\./, "");
  if (!d || d === "$direct" || d === "null") return "Напряму";
  if (d === "ellen-soul.com") return "Зі сторінок самого сайту";
  if (d === "localhost" || d.endsWith(".vercel.app")) return "Тестові адреси";
  return SOURCE_GROUPS.find(([re]) => re.test(d))?.[1] ?? d;
}
