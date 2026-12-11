import { SIGNS_EN } from "../astro/calculations";
import { sunSignForDate } from "../astro/sun-sign";

/**
 * A card of the deck: its place and name. The picture is not here: every tool takes it
 * from `lib/tarot/deck.ts` (`cardFace(index)`), the one place that knows the deck's files.
 */
export interface TarotCard {
  index: number;   // 0–77
  nameEn: string;  // shown on card face
  suit: string;    // major | wands | cups | swords | pentacles
}

export const TAROT_CARDS: TarotCard[] = [
  // ── Major Arcana ──────────────────────────────────────────────────────────
  { index: 0,  nameEn: "The Fool",             suit: "major" },
  { index: 1,  nameEn: "The Magician",         suit: "major" },
  { index: 2,  nameEn: "The High Priestess",   suit: "major" },
  { index: 3,  nameEn: "The Empress",          suit: "major" },
  { index: 4,  nameEn: "The Emperor",          suit: "major" },
  { index: 5,  nameEn: "The Hierophant",       suit: "major" },
  { index: 6,  nameEn: "The Lovers",           suit: "major" },
  { index: 7,  nameEn: "The Chariot",          suit: "major" },
  { index: 8,  nameEn: "Strength",             suit: "major" },
  { index: 9,  nameEn: "The Hermit",           suit: "major" },
  { index: 10, nameEn: "Wheel of Fortune",     suit: "major" },
  { index: 11, nameEn: "Justice",              suit: "major" },
  { index: 12, nameEn: "The Hanged Man",       suit: "major" },
  { index: 13, nameEn: "Death",                suit: "major" },
  { index: 14, nameEn: "Temperance",           suit: "major" },
  { index: 15, nameEn: "The Devil",            suit: "major" },
  { index: 16, nameEn: "The Tower",            suit: "major" },
  { index: 17, nameEn: "The Star",             suit: "major" },
  { index: 18, nameEn: "The Moon",             suit: "major" },
  { index: 19, nameEn: "The Sun",              suit: "major" },
  { index: 20, nameEn: "Judgement",            suit: "major" },
  { index: 21, nameEn: "The World",            suit: "major" },
  // ── Wands ─────────────────────────────────────────────────────────────────
  { index: 22, nameEn: "Ace of Wands",         suit: "wands" },
  { index: 23, nameEn: "Two of Wands",         suit: "wands" },
  { index: 24, nameEn: "Three of Wands",       suit: "wands" },
  { index: 25, nameEn: "Four of Wands",        suit: "wands" },
  { index: 26, nameEn: "Five of Wands",        suit: "wands" },
  { index: 27, nameEn: "Six of Wands",         suit: "wands" },
  { index: 28, nameEn: "Seven of Wands",       suit: "wands" },
  { index: 29, nameEn: "Eight of Wands",       suit: "wands" },
  { index: 30, nameEn: "Nine of Wands",        suit: "wands" },
  { index: 31, nameEn: "Ten of Wands",         suit: "wands" },
  { index: 32, nameEn: "Page of Wands",        suit: "wands" },
  { index: 33, nameEn: "Knight of Wands",      suit: "wands" },
  { index: 34, nameEn: "Queen of Wands",       suit: "wands" },
  { index: 35, nameEn: "King of Wands",        suit: "wands" },
  // ── Cups ──────────────────────────────────────────────────────────────────
  { index: 36, nameEn: "Ace of Cups",          suit: "cups" },
  { index: 37, nameEn: "Two of Cups",          suit: "cups" },
  { index: 38, nameEn: "Three of Cups",        suit: "cups" },
  { index: 39, nameEn: "Four of Cups",         suit: "cups" },
  { index: 40, nameEn: "Five of Cups",         suit: "cups" },
  { index: 41, nameEn: "Six of Cups",          suit: "cups" },
  { index: 42, nameEn: "Seven of Cups",        suit: "cups" },
  { index: 43, nameEn: "Eight of Cups",        suit: "cups" },
  { index: 44, nameEn: "Nine of Cups",         suit: "cups" },
  { index: 45, nameEn: "Ten of Cups",          suit: "cups" },
  { index: 46, nameEn: "Page of Cups",         suit: "cups" },
  { index: 47, nameEn: "Knight of Cups",       suit: "cups" },
  { index: 48, nameEn: "Queen of Cups",        suit: "cups" },
  { index: 49, nameEn: "King of Cups",         suit: "cups" },
  // ── Swords ────────────────────────────────────────────────────────────────
  { index: 50, nameEn: "Ace of Swords",        suit: "swords" },
  { index: 51, nameEn: "Two of Swords",        suit: "swords" },
  { index: 52, nameEn: "Three of Swords",      suit: "swords" },
  { index: 53, nameEn: "Four of Swords",       suit: "swords" },
  { index: 54, nameEn: "Five of Swords",       suit: "swords" },
  { index: 55, nameEn: "Six of Swords",        suit: "swords" },
  { index: 56, nameEn: "Seven of Swords",      suit: "swords" },
  { index: 57, nameEn: "Eight of Swords",      suit: "swords" },
  { index: 58, nameEn: "Nine of Swords",       suit: "swords" },
  { index: 59, nameEn: "Ten of Swords",        suit: "swords" },
  { index: 60, nameEn: "Page of Swords",       suit: "swords" },
  { index: 61, nameEn: "Knight of Swords",     suit: "swords" },
  { index: 62, nameEn: "Queen of Swords",      suit: "swords" },
  { index: 63, nameEn: "King of Swords",       suit: "swords" },
  // ── Pentacles ─────────────────────────────────────────────────────────────
  { index: 64, nameEn: "Ace of Pentacles",     suit: "pentacles" },
  { index: 65, nameEn: "Two of Pentacles",     suit: "pentacles" },
  { index: 66, nameEn: "Three of Pentacles",   suit: "pentacles" },
  { index: 67, nameEn: "Four of Pentacles",    suit: "pentacles" },
  { index: 68, nameEn: "Five of Pentacles",    suit: "pentacles" },
  { index: 69, nameEn: "Six of Pentacles",     suit: "pentacles" },
  { index: 70, nameEn: "Seven of Pentacles",   suit: "pentacles" },
  { index: 71, nameEn: "Eight of Pentacles",   suit: "pentacles" },
  { index: 72, nameEn: "Nine of Pentacles",    suit: "pentacles" },
  { index: 73, nameEn: "Ten of Pentacles",     suit: "pentacles" },
  { index: 74, nameEn: "Page of Pentacles",    suit: "pentacles" },
  { index: 75, nameEn: "Knight of Pentacles",  suit: "pentacles" },
  { index: 76, nameEn: "Queen of Pentacles",   suit: "pentacles" },
  { index: 77, nameEn: "King of Pentacles",    suit: "pentacles" },
];

/**
 * Sun sign for a birth date, from the ephemeris.
 *
 * The fixed date table that used to be here (and a second copy in the
 * compatibility tool) disagreed with the actual sky on 2.14% of birth dates,
 * because the Sun's ingress drifts by up to a day and a half across the leap
 * cycle. `year` is now required for exactly that reason.
 */
export function getZodiacSign(day: number, month: number, year: number): string {
  return SIGNS_EN[sunSignForDate(year, month, day)];
}

/**
 * Cryptographically-secure card draw (Phase A overhaul).
 *
 * The previous implementation summed date+time components modulo 78, which
 * is deterministic and biased — two users drawing in the same second got
 * identical cards. Real tarot relies on the entropy of the shuffle itself,
 * so we use `crypto.getRandomValues` (Web Crypto API, available in browsers
 * and modern Node runtimes alike). Falls back to `Math.random` only if
 * `crypto` is somehow unavailable, with a console warning.
 *
 * Optionally returns a `reversed` flag. When `withReversed` is true, each
 * card has a 50% chance of being drawn upside-down — the second half of
 * the RWS tradition we were missing.
 */
export interface PickedCard {
  card: TarotCard;
  reversed: boolean;
}

function secureRandomInt(maxExclusive: number): number {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    // Rejection sampling to avoid modulo bias.
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let n: number;
    do {
      crypto.getRandomValues(buf);
      n = buf[0];
    } while (n >= limit);
    return n % maxExclusive;
  }
  if (typeof console !== "undefined") {
    console.warn("crypto.getRandomValues unavailable — falling back to Math.random");
  }
  return Math.floor(Math.random() * maxExclusive);
}

/** Backwards-compatible single-card pick (upright always). */
export function pickCard(): TarotCard {
  return TAROT_CARDS[secureRandomInt(78)];
}

/**
 * Draw a card with optional reversed orientation.
 *
 * @param withReversed when true (default), 50% chance the card is reversed.
 */
export function drawCard(withReversed: boolean = true): PickedCard {
  return {
    card: TAROT_CARDS[secureRandomInt(78)],
    reversed: withReversed ? secureRandomInt(2) === 1 : false,
  };
}

/** Cryptographic Fisher-Yates shuffle of the deck — returns ordered indices. */
export function shuffleDeck(): number[] {
  const deck = Array.from({ length: 78 }, (_, i) => i);
  for (let i = 77; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// ── Localised card names ──────────────────────────────────────────────────────

const MAJOR_NAMES: Record<number, { uk: string; ru: string }> = {
  0:  { uk: "Блазень",          ru: "Шут" },
  1:  { uk: "Маг",              ru: "Маг" },
  2:  { uk: "Верховна Жриця",   ru: "Верховная Жрица" },
  3:  { uk: "Імператриця",      ru: "Императрица" },
  4:  { uk: "Імператор",        ru: "Император" },
  5:  { uk: "Ієрофант",         ru: "Иерофант" },
  6:  { uk: "Закохані",         ru: "Влюблённые" },
  7:  { uk: "Колісниця",        ru: "Колесница" },
  8:  { uk: "Сила",             ru: "Сила" },
  9:  { uk: "Відлюдник",        ru: "Отшельник" },
  10: { uk: "Колесо Фортуни",   ru: "Колесо Фортуны" },
  11: { uk: "Справедливість",   ru: "Справедливость" },
  12: { uk: "Повішений",        ru: "Повешенный" },
  13: { uk: "Смерть",           ru: "Смерть" },
  14: { uk: "Поміркованість",   ru: "Умеренность" },
  15: { uk: "Диявол",           ru: "Дьявол" },
  16: { uk: "Вежа",             ru: "Башня" },
  17: { uk: "Зірка",            ru: "Звезда" },
  18: { uk: "Місяць",           ru: "Луна" },
  19: { uk: "Сонце",            ru: "Солнце" },
  20: { uk: "Суд",              ru: "Суд" },
  21: { uk: "Світ",             ru: "Мир" },
};

const RANK_NAMES: Record<string, { uk: string; ru: string }> = {
  Ace:    { uk: "Туз",       ru: "Туз" },
  Two:    { uk: "Двійка",    ru: "Двойка" },
  Three:  { uk: "Трійка",    ru: "Тройка" },
  Four:   { uk: "Четвірка",  ru: "Четвёрка" },
  Five:   { uk: "П'ятірка",  ru: "Пятёрка" },
  Six:    { uk: "Шістка",    ru: "Шестёрка" },
  Seven:  { uk: "Сімка",     ru: "Семёрка" },
  Eight:  { uk: "Вісімка",   ru: "Восьмёрка" },
  Nine:   { uk: "Дев'ятка",  ru: "Девятка" },
  Ten:    { uk: "Десятка",   ru: "Десятка" },
  Page:   { uk: "Паж",       ru: "Паж" },
  Knight: { uk: "Лицар",     ru: "Рыцарь" },
  Queen:  { uk: "Королева",  ru: "Королева" },
  King:   { uk: "Король",    ru: "Король" },
};

const SUIT_NAMES: Record<string, { uk: string; ru: string }> = {
  Wands:     { uk: "Жезлів",     ru: "Жезлов" },
  Cups:      { uk: "Кубків",     ru: "Кубков" },
  Swords:    { uk: "Мечів",      ru: "Мечей" },
  Pentacles: { uk: "Пентаклів",  ru: "Пентаклей" },
};

export function getCardName(card: TarotCard, lang: string): string {
  if (lang === "en") return card.nameEn;
  if (card.suit === "major") {
    const n = MAJOR_NAMES[card.index];
    return n ? (lang === "ru" ? n.ru : n.uk) : card.nameEn;
  }
  const [rank, suit] = card.nameEn.split(" of ");
  const r = RANK_NAMES[rank];
  const s = SUIT_NAMES[suit];
  if (!r || !s) return card.nameEn;
  return lang === "ru" ? `${r.ru} ${s.ru}` : `${r.uk} ${s.uk}`;
}
