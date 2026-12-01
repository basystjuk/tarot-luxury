/**
 * Типи бази Banana Tarot (`lib/banana-tarot/base.json`).
 *
 * База — джерело правди для розмірів карт і шансів. Її правлять вручну за
 * результатами практики; логіка в `./index.ts` лише читає й рахує.
 */

/** 0 — «Обрізаний чи ні» (окремо від карти), 1–9 — розміри від меншого до більшого. */
export type ArchetypeKey =
  | "cut"
  | "mini"
  | "stocky"
  | "classic"
  | "droop"
  | "curl"
  | "wave"
  | "smile"
  | "long"
  | "giant";

export type SizeArchetypeKey = Exclude<ArchetypeKey, "cut">;

/** Стан для другої карти (напівобрізаного прибрано — рішення власника 2026-12-01). */
export type Card2Status = "uncut" | "cut";

/** Регіон для статистики обрізання: визначається за країною/часовим поясом (UA — за замовчуванням). */
export type RegionKey = "UA" | "EU" | "AS" | "AF" | "NA" | "SA";

/** Ключі жартів «руки»; самі тексти — у `lib/i18n/translations.ts` (3 мови). */
export type LengthHandsKey = "one_palm" | "two_palms" | "two_palms_plus" | "not_enough_hands";
export type ThicknessHandsKey =
  | "fingers_close_easily"
  | "fingers_just_close"
  | "fingers_barely_meet"
  | "fingers_dont_meet";

export interface HandsStep<K extends string> {
  /** Верхня межа включно, см; `null` — без межі (останній крок). */
  maxCm: number | null;
  key: K;
}

export interface BananaCard {
  /** Індекс карти колоди сайту (0–77, як у `lib/data/tarot-cards.ts`). */
  index: number;
  /** Назва англійською — лише для зручності ручного редагування бази. */
  name: string;
  archetype: SizeArchetypeKey;
  /** Код виду, напр. "3.2". */
  type: string;
  lengthCm: number;
  /** Товщина — діаметр, см. */
  thicknessCm: number;
  /** Чиє фото банана показувати (індекс карти-джерела). */
  photo: number;
  card2: Card2Status;
  /** Ручний множник шансу карти (1 — без змін; 0 — карта не випадає першою). */
  weight: number;
}

export interface RegionStats {
  label: string;
  /** Частка обрізаних у житті (0–1). */
  circumcisedShare: number;
  countries: number;
}

export interface BananaBase {
  version: number;
  updated: string;
  about: string;
  standard: {
    lengthCm: number;
    lengthSdCm: number;
    thicknessCm: number;
    thicknessSdCm: number;
    source: string;
  };
  draw: {
    /** Розмʼякшення нормального розподілу: 1 — як у житті, більше — частіше крайні розміри. */
    tau: number;
    tauHelp: string;
    /** Наскільки звична форма архетипу (1 — звичайна). */
    shapeWeights: Record<SizeArchetypeKey, number>;
    /** Сила особистого відбитка обранця (0 — без відбитка; 0,3 — до ±30% на архетип). */
    personalTilt: number;
    personalTiltHelp: string;
    /** З чого складається відбиток: частки імені, віку, країни й системи (сума = 1). */
    imprintWeights: Record<ImprintPart, number>;
    imprintWeightsHelp: string;
    /** Повторна спроба: шанс тієї самої карти й шанс того самого архетипу (решта — звичайне тасування). */
    retry: { sameCard: number; sameArchetype: number };
    retryHelp: string;
  };
  hands: {
    length: HandsStep<LengthHandsKey>[];
    thickness: HandsStep<ThicknessHandsKey>[];
  };
  card2: {
    /** Частка, віддана обрізаним понад статистику (колишній «напівобрізаний»). */
    cutBonus: number;
    cutBonusHelp: string;
    defaultRegion: RegionKey;
    source: string;
    regions: Record<RegionKey, RegionStats>;
  };
  /** Вікові пороги обранця (роки). */
  age: {
    min: number;
    mature: number;
    legend: number;
    max: number;
    help: string;
    source: string;
  };
  archetypes: { key: ArchetypeKey; num: number; labelUk: string; separate?: boolean }[];
  types: { code: string; archetype: ArchetypeKey; nameUk: string }[];
  cards: BananaCard[];
}

/** Генератор випадкових чисел у [0, 1). */
export type Rng = () => number;

/** Вік обранця: «ще рано» / звичайний / «витриманий» / «легенда» / помилка вводу. */
export type AgeTier = "underage" | "adult" | "mature" | "legend" | "invalid";

/** «Доля» на повторних спробах: та сама карта / той самий архетип / утретє те саме. */
export type FateKind = "same" | "similar" | "triple";

/** Множники ваг архетипів для одного обранця (особистий відбиток). */
export type Tilt = Record<SizeArchetypeKey, number>;

/** Складові відбитка: імʼя, вік і країна обранця — сталі; система — нова випадкова частка на кожну спробу. */
export type ImprintPart = "name" | "age" | "country" | "system";

/** Дані обранця для відбитка (імʼя вже нормалізоване, країна — код ISO2 або регіон). */
export interface ImprintInput {
  name: string;
  age: number;
  country: string;
}
