/**
 * Тексти Banana Tarot: інтерфейс, описи 78 карт, романтичні рядки про довжину й товщину, друга карта.
 *
 * Джерело — `./texts/<мова>.json` (uk — оригінал; ru/en — переклад після релізу, рішення власника 2026-12-01).
 * Усі три файли мають однакову структуру; `npm test` перевіряє, що ключі й кількість текстів збігаються.
 */

import en from "./texts/en.json";
import ru from "./texts/ru.json";
import uk from "./texts/uk.json";
import type { AgeTier, BananaBase, BananaCard, Card2Status } from "./types";
import { handsKeys } from "./index";

export type Lang = "uk" | "ru" | "en";

export interface BananaUi {
  tag: string;
  title: string;
  subtitle: string;
  intro: string;
  girlNameLabel: string;
  girlNamePlaceholder: string;
  guyNameLabel: string;
  guyNamePlaceholder: string;
  guyAgeLabel: string;
  guyAgePlaceholder: string;
  reveal: string;
  errGirlName: string;
  errGuyName: string;
  errGuyAge: string;
  underageTitle: string;
  underageText: string;
  /** Alt для фото молодих бананів на екрані «ще рано». */
  underageImageAlt: string;
  ageBack: string;
  matureNote: string;
  legendNote: string;
  shuffle: string[];
  /** «{girl}, ось який насправді {guy}». */
  resultFor: string;
  repeatGuy: string;
  lengthLabel: string;
  thicknessLabel: string;
  cm: string;
  /** «{n} см» — підпис шкали біля фото. */
  scaleLabel: string;
  fateSame: string;
  fateSimilar: string;
  fateTriple: string;
  chooseTitle: string;
  chooseText: string;
  chosenNote: string;
  card2Title: string;
  card2Open: string;
  card2No: string;
  card2Labels: Record<Card2Status, string>;
  /** «Спробувати удачу ще раз: {guy}» — без відмінювання імені (його надійно не згенеруєш). */
  retryLuck: string;
  attemptsLeft: string;
  nextGuy: string;
  friend: string;
  save: string;
  saving: string;
  saveDone: string;
  saveError: string;
  goddessTitle: string;
  goddessText: string;
  goddessOk: string;
  insatiableTitle: string;
  insatiableText: string;
  /** Заклик під заголовком «Ненаситна!»: зберегти колекцію. */
  insatiableNote: string;
  insatiableSave: string;
  insatiableOk: string;
  collectionButton: string;
  collectionTitle: string;
  collectionTotal: string;
  collectionJoke: string;
  collectionMore: string;
  socialTitle: string;
  socialInstagram: string;
  socialTiktok: string;
  socialYoutube: string;
  socialTelegram: string;
  disclaimer: string;
  soundOn: string;
  soundOff: string;
  storyTitle: string;
  /** Підпис до картинки при поширенні (далі додається адреса тула). */
  shareText: string;
}

export interface BananaTexts {
  lang: string;
  about: string;
  ui: BananaUi;
  /** Назви архетипів і видів мовою файлу (ключ — key архетипу / code виду з base.json). */
  archetypes: Record<string, string>;
  types: Record<string, string>;
  /** Опис хлопця за картою: ключ — індекс карти 0–77. */
  cards: Record<string, string>;
  /** Короткі описи для обранців 65–89 і 90+ — з нахилом на досвід і спроможність. */
  cardsMature: Record<string, string>;
  cardsLegend: Record<string, string>;
  /** Романтичні рядки: по 3 варіанти на рівень (ключі — з `base.hands`). */
  length: Record<string, string[]>;
  thickness: Record<string, string[]>;
  /** Закріплений варіант рядків для кожної карти: [довжина, товщина]. */
  variants: Record<string, [number, number]>;
  /** Загальний текст стану другої карти — запасний, якщо для карти немає свого. */
  card2: Record<Card2Status, string>;
  /** Текст другої карти під кожну карту (ключ — індекс 0–77), у звʼязку з її сюжетом і станом. */
  card2Cards: Record<string, string>;
}

const BY_LANG: Record<Lang, BananaTexts> = {
  uk: uk as unknown as BananaTexts,
  ru: ru as unknown as BananaTexts,
  en: en as unknown as BananaTexts,
};

export function getBananaTexts(lang: Lang): BananaTexts {
  return BY_LANG[lang] ?? (uk as unknown as BananaTexts);
}

/** Підставити `{ключ}` у рядок: fill("Залишилось спроб: {n}", { n: 2 }). */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Число з комою для uk/ru, з крапкою для en. */
export function formatCm(value: number, lang: Lang): string {
  const s = value.toFixed(1);
  return lang === "en" ? s : s.replace(".", ",");
}

/** Опис карти (за віком обранця) + романтичні рядки про довжину й товщину (сталий варіант для карти). */
export function cardCopy(card: BananaCard, texts: BananaTexts, base?: BananaBase, tier: AgeTier = "adult") {
  const keys = handsKeys(card.lengthCm, card.thicknessCm, base);
  const [lv, tv] = texts.variants[String(card.index)] ?? [0, 0];
  const lines = (pool: string[] | undefined, i: number) => (pool && pool.length ? pool[Math.min(i, pool.length - 1)] : "");
  const id = String(card.index);
  const byAge = tier === "legend" ? texts.cardsLegend[id] : tier === "mature" ? texts.cardsMature[id] : undefined;
  return {
    description: byAge || texts.cards[id] || "",
    lengthLine: lines(texts.length[keys.length], lv),
    thicknessLine: lines(texts.thickness[keys.thickness], tv),
  };
}

/** Текст другої карти: свій для карти, інакше загальний для стану. */
export function card2Copy(cardIndex: number, status: Card2Status, texts: BananaTexts): string {
  return texts.card2Cards?.[String(cardIndex)] || texts.card2[status] || "";
}

// Емодзі разом із модифікаторами (варіант, ZWJ-послідовності, тон шкіри).
const EMOJI = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)/u;

/**
 * Розбити текст на шматки «текст / емодзі». Потрібно, щоб емодзі в курсиві не ставали косими:
 * браузер і canvas нахиляють їх синтетично — тому емодзі малюємо прямим шрифтом.
 */
export function splitEmoji(text: string): { text: string; emoji: boolean }[] {
  return text
    .split(EMOJI)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, emoji: EMOJI.test(part) }));
}
