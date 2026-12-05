/**
 * Soul Studio tool cards — built-in texts (uk/ru/en), one entry per tool.
 *
 * Soul Studio and the home page both render visibleStudioTools(); the admin can
 * override the title and description of any tool (stored as `studio_tools` in
 * the site content document — only entries that differ from these defaults are
 * kept, so text improvements made here still reach tools the owner never
 * customised).
 */

import { isToolEnabled, toolsOrder, type ToolId } from "../tools-config";

export interface StudioToolTexts {
  title_uk: string; title_ru: string; title_en: string;
  desc_uk: string; desc_ru: string; desc_en: string;
}

export interface StudioToolCard extends StudioToolTexts {
  id: ToolId;
  subtitle_uk: string; subtitle_ru: string; subtitle_en: string;
  glyph: string;
  accent: string;
}

/** Stored admin override for one tool's card. */
export type StudioToolOverride = StudioToolTexts & { id: string };

// The order on the site comes from the admin (lib/tools-config.ts toolsOrder).
export const STUDIO_TOOL_CARDS: StudioToolCard[] = [
  {
    id: "daily-card", glyph: "✦", accent: "from-[#B8883A] to-[#9A6E28]",
    subtitle_uk: "Таро", subtitle_ru: "Таро", subtitle_en: "Tarot",
    title_uk: "Карта дня", title_ru: "Карта дня", title_en: "Card of the Day",
    desc_uk: "Щоденна карта Таро — ваш орієнтир та медитація на сьогодні. Персональне передбачення від Ellen Soul.",
    desc_ru: "Ежедневная карта Таро — ваш ориентир и медитация на сегодня. Персональное предсказание от Ellen Soul.",
    desc_en: "Daily Tarot card — your guide and meditation for today. Personal reading from Ellen Soul.",
  },
  {
    id: "numerology", glyph: "∞", accent: "from-[#D4A853] to-[#C4A97A]",
    subtitle_uk: "Нумерологія", subtitle_ru: "Нумерология", subtitle_en: "Numerology",
    title_uk: "Нумерологія", title_ru: "Нумерология", title_en: "Numerology",
    desc_uk: "Ваше число Долі, число Шляху, Душа, Особистість та карматичні уроки за ім'ям і датою народження.",
    desc_ru: "Ваше число Судьбы, число Пути, Душа, Личность и карматические уроки по имени и дате рождения.",
    desc_en: "Your Destiny, Life Path, Soul, Personality numbers and karmic lessons by name and date of birth.",
  },
  {
    id: "compatibility", glyph: "♡", accent: "from-[#E8C98A] to-[#C4A97A]",
    subtitle_uk: "Астрологія · Нумерологія", subtitle_ru: "Астрология · Нумерология", subtitle_en: "Astrology · Numerology",
    title_uk: "Карта сумісності", title_ru: "Карта совместимости", title_en: "Compatibility Map",
    desc_uk: "Знаки зодіаку та числа долі двох людей — повний аналіз сумісності пари.",
    desc_ru: "Знаки зодиака и числа судьбы двух людей — полный анализ совместимости пары.",
    desc_en: "Zodiac signs and destiny numbers of two people — full couple compatibility analysis.",
  },
  {
    id: "moon-phase", glyph: "🌙", accent: "from-[#C4A97A] to-[#9A6E28]",
    subtitle_uk: "Місяць · Астрологія", subtitle_ru: "Луна · Астрология", subtitle_en: "Moon · Astrology",
    title_uk: "Місячний провідник", title_ru: "Лунный проводник", title_en: "Moon Guide",
    desc_uk: "Точна фаза, знак і градус Місяця на будь-яку дату. Темний Місяць, Void of Course, вузли, Ліліт — особисте місячне послання.",
    desc_ru: "Точная фаза, знак и градус Луны на любую дату. Тёмная Луна, Void of Course, узлы, Лилит — личное лунное послание.",
    desc_en: "The precise Moon phase, sign and degree for any date. Dark Moon, Void of Course, nodes, Lilith — a personal lunar message.",
  },
  {
    id: "natal-chart", glyph: "✺", accent: "from-[#9A6E28] to-[#5A3E18]",
    subtitle_uk: "Астрологія", subtitle_ru: "Астрология", subtitle_en: "Astrology",
    title_uk: "Натальна карта", title_ru: "Натальная карта", title_en: "Natal Chart",
    desc_uk: "Повний астрологічний портрет: планети, доми, аспекти — ваш космічний паспорт.",
    desc_ru: "Полный астрологический портрет: планеты, дома, аспекты — ваш космический паспорт.",
    desc_en: "A full astrological portrait: planets, houses, aspects — your cosmic passport.",
  },
  {
    id: "horoscope", glyph: "☉", accent: "from-[#E8C98A] to-[#9A6E28]",
    subtitle_uk: "Астрологія + Нумерологія", subtitle_ru: "Астрология + Нумерология", subtitle_en: "Astrology + Numerology",
    title_uk: "Гороскоп дня", title_ru: "Гороскоп дня", title_en: "Daily Horoscope",
    desc_uk: "Персональний гороскоп на сьогодні: конвергенція транзитів до твоєї натальної карти, вікна удачі з точністю до хвилини.",
    desc_ru: "Персональный гороскоп на сегодня: конвергенция транзитов к вашей натальной карте, окна удачи с точностью до минуты.",
    desc_en: "Your personal horoscope for today: transit convergence to your natal chart, windows of luck down to the minute.",
  },
  {
    id: "year-forecast", glyph: "❂", accent: "from-[#D4A853] to-[#9A6E28]",
    subtitle_uk: "Соляр · Прогресії", subtitle_ru: "Соляр · Прогрессии", subtitle_en: "Solar Return · Progressions",
    title_uk: "Прогноз року", title_ru: "Прогноз года", title_en: "Year Forecast",
    desc_uk: "Прогноз на рік: соляр задає тему, прогресивний Місяць — твою емоційну пору. З колесом сонячного повернення.",
    desc_ru: "Прогноз на год: соляр задаёт тему, прогрессивная Луна — вашу эмоциональную пору. С колесом солнечного возвращения.",
    desc_en: "Your year ahead: the Solar Return sets the theme, the progressed Moon your emotional season. With a solar-return wheel.",
  },
  {
    id: "dreams", glyph: "🌙", accent: "from-[#7E6AC8] to-[#3B2E6E]",
    subtitle_uk: "AI-аналіз снів", subtitle_ru: "AI-анализ снов", subtitle_en: "AI dream analysis",
    title_uk: "Сонник", title_ru: "Сонник", title_en: "Dream Interpreter",
    desc_uk: "Опишіть свій сон — AI знайде символи, дасть глибоке психологічне й духовне трактування, послання підсвідомості та афірмацію.",
    desc_ru: "Опишите свой сон — AI найдёт символы, даст глубокое психологическое и духовное толкование, послание подсознания и аффирмацию.",
    desc_en: "Describe your dream — AI detects the symbols, gives a deep psychological and spiritual reading, a message from the subconscious and an affirmation.",
  },
  {
    id: "banana-tarot", glyph: "🍌", accent: "from-[#E8C98A] to-[#B8883A]",
    subtitle_uk: "18+ · Жарт", subtitle_ru: "18+ · Шутка", subtitle_en: "18+ · Just for fun",
    title_uk: "Banana Tarot", title_ru: "Banana Tarot", title_en: "Banana Tarot",
    desc_uk: "Карти знають, який він. Навіть те, про що соромишся спитати 🍌",
    desc_ru: "Карты знают, какой он. Даже то, о чём стесняешься спросить 🍌",
    desc_en: "The cards know what he's like. Even the things you're too shy to ask 🍌",
  },
];

const TEXT_KEYS = ["title_uk", "title_ru", "title_en", "desc_uk", "desc_ru", "desc_en"] as const;

/**
 * Descriptions the admin used to save by itself: until December 2026 these were
 * the code default, so they sit in the stored document as if the owner had
 * written them, and hid the current texts. They do not count as an override.
 */
const SAVED_BY_OLD_ADMIN = new Set([
  "Перевірте астрологічну сумісність двох знаків Зодіаку. Сильні сторони, виклики та загальна оцінка пари.",
  "Щоденна карта Старшого Аркану — ваш орієнтир та медитація на сьогодні. Оновлюється щодня.",
  "Ваше число Долі та число Життєвого Шляху за ім'ям і датою народження. З детальною інтерпретацією.",
]);

/** The owner's own texts for a tool, if any. */
export function studioOverride(id: ToolId, overrides: StudioToolOverride[] | null | undefined): StudioToolOverride | undefined {
  const ov = overrides?.find((o) => o.id === id);
  return ov && !SAVED_BY_OLD_ADMIN.has(ov.desc_uk) ? ov : undefined;
}

/** Texts shown for a tool: the stored override if there is one, else the default. */
export function studioToolTexts(card: StudioToolCard, overrides: StudioToolOverride[] | null | undefined): StudioToolTexts {
  const ov = studioOverride(card.id, overrides);
  const out = {} as StudioToolTexts;
  for (const k of TEXT_KEYS) out[k] = ov?.[k]?.trim() ? ov[k] : card[k];
  return out;
}

/** Overrides to store: one entry per tool whose texts differ from the defaults. */
export function studioOverridesFrom(texts: Record<string, StudioToolTexts>): StudioToolOverride[] {
  return STUDIO_TOOL_CARDS.flatMap((card) => {
    const t = texts[card.id];
    if (!t || TEXT_KEYS.every((k) => (t[k] ?? "").trim() === card[k])) return [];
    return [{ id: card.id, ...t }];
  });
}

// ── What visitors see ─────────────────────────────────────────────────────

export interface StudioToolItem {
  id: ToolId;
  href: string;
  glyph: string;
  accent: string;
  subtitle: string;
  title: string;
  desc: string;
}

/**
 * Tool cards for visitors, the same list for Soul Studio and the home page:
 * only tools that are on, in the admin's order, with the admin's texts. The
 * owner's preview mode does not change it, so the owner sees what visitors see.
 */
export function visibleStudioTools(
  content: {
    tools_enabled?: Partial<Record<ToolId, boolean>> | null;
    tools_order?: unknown;
    studio_tools?: StudioToolOverride[] | null;
  },
  lang: "uk" | "ru" | "en",
): StudioToolItem[] {
  return toolsOrder(content.tools_order)
    .filter((id) => isToolEnabled(id, content.tools_enabled))
    .flatMap((id) => {
      const card = STUDIO_TOOL_CARDS.find((c) => c.id === id);
      if (!card) return [];
      const texts = studioToolTexts(card, content.studio_tools);
      return [{
        id,
        href: `/${lang}/studio/${id}`,
        glyph: card.glyph,
        accent: card.accent,
        subtitle: card[`subtitle_${lang}`],
        title: texts[`title_${lang}`],
        desc: texts[`desc_${lang}`],
      }];
    });
}
