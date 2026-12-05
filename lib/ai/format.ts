/**
 * Розбір відповідей AI. Чисті функції — перевіряються в `npm test`.
 *
 * Моделі часом додають розмітку, нумерацію чи назви розділів, хоча промт
 * просить цього не робити. Тут вона знімається, а відповідь не тієї форми чи
 * не тієї мови відкидається (тоді lib/ai/complete.ts питає наступну модель).
 */

/** Прибирає markdown, зводить усі види роздільників до рядка «---». */
export function plainText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/^\s*```[a-z]*[ \t]*\n?/i, "")
    .replace(/\n?```\s*$/, "")
    .replace(/^[ \t]*[*_–—-]{3,}[ \t]*$/gm, "---")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|[\s(«"“])\*([^*\n]+)\*(?=[\s).,!?:;…»"”]|$)/gm, "$1$2")
    .replace(/^#{1,6}[ \t]+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const SECTION_NAMES =
  "intro|introduction|portrait|today|this[_ ]week|this[_ ]month|essence|gifts|work|windows|do|theme|season|focus";
// «essence — …» в англійському тексті може бути звичайним реченням, тож тире
// вважаємо міткою лише тоді, коли сам текст кирилицею.
const LABEL_LATIN = new RegExp(`^(?:${SECTION_NAMES})[ \\t]*(?:[:：][ \\t]*|\\n+)`, "i");
const LABEL_CYRILLIC = new RegExp(`^(?:${SECTION_NAMES})[ \\t]*(?:[:：—–-][ \\t]*|\\n+)`, "i");

function dropSectionLabel(text: string): string {
  return text.replace(/\p{Script=Cyrillic}/u.test(text) ? LABEL_CYRILLIC : LABEL_LATIN, "").trim();
}

/** Рівно n розділів, відокремлених рядком «---»; null — форму не витримано. */
export function splitSections(raw: string, n: number): string[] | null {
  const parts = plainText(raw)
    .split(/^---$/m)
    .map((s) => dropSectionLabel(s.trim()))
    .filter(Boolean);
  if (parts.length < n) return null;
  return [...parts.slice(0, n - 1), parts.slice(n - 1).join("\n\n")];
}

const PARAGRAPH_LABEL =
  /^(?:\d+\s*[).:]\s*)?(?:(?:meaning|energy|concrete advice|advice|affirmation|значення|значение|енергія|энергия|порада|совет|афірмація|аффирмация)\s*(?:\([^)]*\))?\s*[:：.—–-]\s*)?/i;

function paragraph(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(PARAGRAPH_LABEL, "").trim();
}

/** Лапки навколо афірмації зайві: сайт ставить свої. */
function unquote(text: string): string {
  return text.replace(/^[«"“„']+/, "").replace(/[»"”“']+([.!]?)$/, "$1").trim();
}

export interface ReadingParts {
  main: string;
  advice: string;
  affirmation: string;
}

/** Три абзаци «суть, порада, афірмація». Зайві абзаци лишаються в суті. */
export function splitReading(raw: string): ReadingParts | null {
  const text = plainText(raw).replace(/^---$/gm, "");
  let parts = text.split(/\n\s*\n/).map(paragraph).filter(Boolean);
  if (parts.length < 3) {
    const lines = text.split("\n").map(paragraph).filter(Boolean);
    if (lines.length >= 3) parts = lines;
  }
  if (parts.length < 2 || parts[0].length < 20) return null;
  if (parts.length === 2) return { main: parts[0], advice: parts[1], affirmation: "" };
  return {
    main: parts.slice(0, -2).join(" "),
    advice: parts[parts.length - 2],
    affirmation: unquote(parts[parts.length - 1]),
  };
}

/** JSON-обʼєкт із відповіді (з ```-огорожею чи без неї); null — не розібрати. */
export function parseJsonObject(raw: string): Record<string, unknown> | null {
  const body = raw.trim().replace(/^```[a-z]*\s*/i, "").replace(/\s*```$/, "");
  try {
    const data: unknown = JSON.parse(body);
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const words = (text: string): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? [];

/**
 * Чи відповідь справді тією мовою, якою просили. Дивимось на алфавіт: для
 * української російські літери ы/э/ъ/ё (і навпаки) означають, що мову сплутано.
 * Імена не рахуються: «Наталія» в російському тексті чи «Алёна» в українському
 * лишаються такими, як їх написала людина (відмінки впізнаємо за початком слова).
 */
export function inLanguage(text: string, language: string, names: readonly unknown[] = []): boolean {
  const known = new Set(words(names.join(" ")).map((w) => w.slice(0, 3)));
  const own = words(text).filter((w) => !known.has(w.slice(0, 3))).join("");
  if (own.length < 20) return true;
  const cyrillic = (own.match(/\p{Script=Cyrillic}/gu)?.length ?? 0) / own.length;
  if (language === "en") return cyrillic < 0.1;
  if (cyrillic < 0.6) return false;
  const foreign = own.match(language === "ru" ? /[іїєґ]/g : /[ыэъё]/g)?.length ?? 0;
  return foreign <= 2;
}
