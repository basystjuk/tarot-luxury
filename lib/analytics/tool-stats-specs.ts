/**
 * Що рахує статистика кожного інструмента. Основа (відкрили, скористались, разів
 * з одного пристрою, мова, по днях) спільна — див. tool-stats.ts.
 *
 * Новий інструмент без запису тут не скомпілюється, а подію, якої сайт не
 * надсилає, зловить `npm test`. Рядки звідси йдуть у запит як є, тож лише
 * константи з цього файлу, нічого з адреси чи форми.
 */

import type { ToolId } from "../tools-config";

/** Подія PostHog, за потреби з умовою на її властивості (HogQL). */
export interface Measure {
  event: string;
  where?: string;
  /** Друга подія, що теж рахується за цю (АБО). */
  or?: Measure;
}

/** Чого скільки: властивість події та підписи до її значень. */
export interface Breakdown {
  of: Measure;
  by: string;
  labels: Record<string, string>;
}

export interface ToolStatsSpec {
  /** Головна дія: хто її зробив, той «скористався». */
  main: Measure;
  /** Плитка «скільки людей»: «Відкрили карту». */
  used: string;
  /** Плитка «скільки разів»: «Карт дня». */
  uses: string;
  /** 1 карта, 2 карти, 5 карт. */
  forms: [one: string, few: string, many: string];
  /** Ширший підрахунок поруч із головним: «усіх витягувань з повторами — 40». */
  total?: { label: string; of: Measure };
  /** Що варто знати, читаючи ці числа. */
  note?: string;
  tiles?: { label: string; of: Measure; hint?: string | { label: string; of: Measure } }[];
  actions?: { label: string; of: Measure }[];
  sections?: { title: string; groups: Breakdown[] }[];
  /**
   * Додаткові колонки графіка й таблиці. Назва — як у плитки з тим самим числом (або слово з її
   * підказки, як «Витягувань»): власник звіряє їх між собою. Перевіряє `npm test`.
   */
  columns?: { label: string; of: Measure }[];
}

const prop = (name: string) => `ifNull(toString(properties.${name}), '?')`;
const is = (name: string, value: string) => `toString(properties.${name}) = '${value}'`;

const cardDrawn: Measure = { event: "daily_card_drawn" };
const cardReading: Measure = { event: "daily_card_reading" };
const cardAi: Measure = { ...cardReading, where: is("source", "ai") };
const cardClassic: Measure = { ...cardReading, where: `NOT (${is("source", "ai")})` };
const cardSaved: Measure = { event: "daily_card_pdf_shared" };
const cardWeekly: Measure = { event: "daily_card_weekly_drawn" };
const cardClarified: Measure = { event: "daily_card_clarify_used" };

/** Новий обранець; «спробувати удачу ще раз» для того самого — attempt 2 і 3. */
const guy: Measure = { event: "banana_drawn", where: "toInt(properties.attempt) = 1" };
const bananaDraws: Measure = { event: "banana_drawn" };
const bananaSaved: Measure = { event: "banana_save" };
const bananaCard2: Measure = { event: "banana_card2" };
const bananaDeclined: Measure = { event: "banana_card2_declined" };
const bananaInsatiable: Measure = { event: "banana_insatiable" };
const bananaSocial: Measure = { event: "banana_social_click" };

const moonMessage: Measure = { event: "moon_ai_message_open" };
const moonTips: Measure = { event: "moon_recs_requested" };
const moonNatal: Measure = { event: "moon_natal_saved" };

/** Сорочка, з якої витягнули карту (W34, перемикач з 11.12.2026; раніше вибору не було). */
const COVER_LABELS = { ellen: "Ellen Soul", standard: "Стандартна", "?": "До перемикача сорочки" };

const CALCULATION: ToolStatsSpec["forms"] = ["розрахунок", "розрахунки", "розрахунків"];
const PORTRAIT: ToolStatsSpec["forms"] = ["портрет", "портрети", "портретів"];

export const TOOL_STATS: Record<ToolId, ToolStatsSpec> = {
  "daily-card": {
    main: cardDrawn,
    used: "Відкрили карту",
    uses: "Карт дня",
    forms: ["карта", "карти", "карт"],
    note: "Карта дня одна на добу, тож «карт з одного пристрою» — це скільки днів людина поверталась. Звідки взялось тлумачення, рахуємо з грудня 2026: раніше сайт цього не записував.",
    tiles: [
      { label: "Особистих тлумачень", of: cardAi, hint: { label: "класичних значень замість AI", of: cardClassic } },
      { label: "Карт тижня", of: cardWeekly },
      { label: "Уточнень", of: cardClarified },
      { label: "Збережено картинок", of: cardSaved },
    ],
    actions: [
      { label: "Поставили питання до карти", of: { ...cardDrawn, where: is("has_question", "true") } },
      { label: "Отримали особисте тлумачення", of: cardAi },
      { label: "Отримали класичне значення", of: cardClassic },
      { label: "Уточнили карту", of: cardClarified },
      { label: "Відкрили карту тижня", of: cardWeekly },
      { label: "Зберегли картинку", of: cardSaved },
    ],
    sections: [
      {
        title: "Питання · звідки тлумачення",
        groups: [
          { of: cardDrawn, by: prop("has_question"), labels: { true: "З питанням", false: "Без питання" } },
          {
            of: cardReading,
            by: prop("source"),
            labels: {
              ai: "Особисте від AI",
              limit: "Класичне: денний ліміт AI",
              down: "Класичне: AI не відповів",
              network: "Класичне: зник інтернет",
            },
          },
        ],
      },
      {
        title: "Сорочка карт",
        groups: [{ of: cardDrawn, by: prop("cover"), labels: COVER_LABELS }],
      },
    ],
    columns: [
      { label: "Особистих тлумачень", of: cardAi },
      { label: "Збережено картинок", of: cardSaved },
    ],
  },

  numerology: {
    main: { event: "numerology_calculated" },
    used: "Розрахували",
    uses: "Розрахунків",
    forms: CALCULATION,
    tiles: [{ label: "Розгорнули повний портрет", of: { event: "numerology_expanded" } }],
    actions: [{ label: "Розгорнули повний портрет", of: { event: "numerology_expanded" } }],
    sections: [
      {
        title: "Вік",
        groups: [
          {
            of: { event: "numerology_calculated" },
            by: prop("age_bucket"),
            labels: { u18: "До 18", "18-29": "18–29", "30-44": "30–44", "45-59": "45–59", "60+": "60+" },
          },
        ],
      },
    ],
  },

  compatibility: {
    main: { event: "compatibility_calculated" },
    used: "Розрахували",
    uses: "Розрахунків",
    forms: CALCULATION,
    note: "Розрахунки й AI-аналіз рахуємо з грудня 2026: раніше сайт їх не записував.",
    tiles: [{ label: "AI-аналізів пари", of: { event: "compatibility_reading" } }],
    actions: [{ label: "Отримали AI-аналіз пари", of: { event: "compatibility_reading" } }],
    sections: [
      {
        title: "Стосунки",
        groups: [
          {
            of: { event: "compatibility_calculated" },
            by: prop("type"),
            labels: { romantic: "Романтичні", business: "Ділові", friendship: "Дружба" },
          },
        ],
      },
    ],
  },

  "moon-phase": {
    main: { event: "moon_event_calculated" },
    used: "Розрахували",
    uses: "Розрахунків",
    forms: CALCULATION,
    note: "Місяць на сьогодні видно одразу, тож багатьом досить відкрити сторінку.",
    tiles: [
      { label: "Послань Місяця", of: moonMessage },
      { label: "Порад на день", of: moonTips },
      { label: "Зберегли натальні дані", of: moonNatal },
    ],
    actions: [
      { label: "Відкрили послання Місяця", of: moonMessage },
      { label: "Попросили поради", of: moonTips },
      { label: "Зберегли натальні дані", of: moonNatal },
    ],
    sections: [
      {
        title: "Що розраховують",
        groups: [
          {
            of: { event: "moon_event_calculated" },
            by: prop("mode"),
            labels: { today: "Сьогодні", event: "Інша дата", natal: "Натал" },
          },
        ],
      },
    ],
  },

  "natal-chart": {
    main: { event: "natal_chart_computed" },
    used: "Побудували карту",
    uses: "Карт",
    forms: ["карта", "карти", "карт"],
    tiles: [{ label: "AI-портретів", of: { event: "natal_chart_portrait" } }],
    actions: [{ label: "Отримали AI-портрет", of: { event: "natal_chart_portrait" } }],
  },

  horoscope: {
    main: { event: "horoscope_portrait" },
    used: "Отримали AI-портрет",
    uses: "AI-портретів дня",
    forms: PORTRAIT,
    note: "Гороскоп видно одразу, без кнопки, тож головне число тут — «Відкрили». AI-портрет дня доступний після входу в кабінет.",
  },

  "year-forecast": {
    main: { event: "year_forecast_portrait" },
    used: "Отримали AI-портрет",
    uses: "AI-портретів року",
    forms: PORTRAIT,
    note: "Прогноз видно одразу, без кнопки, тож головне число тут — «Відкрили». AI-портрет року доступний після входу в кабінет.",
  },

  dreams: {
    main: { event: "dream_analyzed" },
    used: "Розтлумачили сон",
    uses: "Снів",
    forms: ["сон", "сни", "снів"],
    tiles: [{ label: "Збережено в щоденник", of: { event: "dream_saved" } }],
    actions: [{ label: "Зберегли сон у щоденник", of: { event: "dream_saved" } }],
  },

  "banana-tarot": {
    main: guy,
    used: "Зробили розклад",
    uses: "Обранців",
    forms: ["обранець", "обранці", "обранців"],
    total: { label: "усіх витягувань з повторами", of: bananaDraws },
    note: "Обранці — нові розклади; витягування — разом із «ще раз».",
    tiles: [
      { label: "Збережено картинок", of: bananaSaved },
      { label: "Друга карта", of: bananaCard2, hint: { label: "відмовились", of: bananaDeclined } },
      { label: "«Ненаситна»", of: bananaInsatiable, hint: "7+ обранців з пристрою" },
      { label: "У соцмережі", of: bananaSocial, hint: "переходів" },
    ],
    actions: [
      { label: "«Спробувати удачу ще раз»", of: { event: "banana_retry" } },
      { label: "Випала «доля»", of: { event: "banana_fate" } },
      { label: "Обрали серцем (три різні карти)", of: { event: "banana_heart_choice" } },
      { label: "Повернулись до того самого обранця", of: { event: "banana_repeat_guy" } },
      { label: "Відкрили другу карту", of: bananaCard2 },
      { label: "Відмовились від другої карти", of: bananaDeclined },
      { label: "Вік обранця < 18", of: { event: "banana_underage" } },
      { label: "«Богиня» (3-й обранець)", of: { event: "banana_goddess" } },
      { label: "«Ненаситна» (7-й обранець)", of: bananaInsatiable },
      { label: "Збереження картинки", of: bananaSaved },
      { label: "«Подивитись ще на одного»", of: { event: "banana_next_guy" } },
      { label: "«Погадати подрузі»", of: { event: "banana_friend" } },
      { label: "Переходи в соцмережі", of: bananaSocial },
    ],
    sections: [
      {
        title: "Регіон · вік обранця",
        groups: [
          {
            of: guy,
            by: prop("region"),
            labels: { UA: "Україна", EU: "Європа", AS: "Азія", AF: "Африка", NA: "Північна Америка", SA: "Південна Америка" },
          },
          { of: guy, by: prop("age_tier"), labels: { adult: "18–64", mature: "65–89", legend: "90+" } },
        ],
      },
      {
        title: "Друга карта · «доля»",
        groups: [
          { of: bananaCard2, by: prop("status"), labels: { cut: "Обрізаний", uncut: "Необрізаний" } },
          {
            of: { event: "banana_fate" },
            by: prop("kind"),
            labels: { same: "Та сама карта", similar: "Той самий тип", triple: "Утретє той самий тип" },
          },
        ],
      },
      {
        title: "Сорочка карт",
        groups: [{ of: bananaDraws, by: prop("cover"), labels: COVER_LABELS }],
      },
      {
        title: "Збереження · соцмережі",
        groups: [
          {
            of: bananaSaved,
            by: `concat(${prop("kind")}, ' · ', ${prop("result")})`,
            labels: {
              "result · shared": "Картинка · поділилась",
              "result · downloaded": "Картинка · завантажила",
              "result · cancelled": "Картинка · скасувала",
              "collection · shared": "Колекція · поділилась",
              "collection · downloaded": "Колекція · завантажила",
              "collection · cancelled": "Колекція · скасувала",
            },
          },
          {
            of: bananaSocial,
            by: prop("network"),
            labels: { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", telegram: "Telegram" },
          },
        ],
      },
    ],
    columns: [
      { label: "Витягувань", of: bananaDraws },
      { label: "Збережено картинок", of: bananaSaved },
    ],
  },
};
