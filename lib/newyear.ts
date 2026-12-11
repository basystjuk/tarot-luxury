/**
 * «Новий рік 2027» — новорічні прикраси, погоджені з власником на полотні 2026-12-09.
 * Лежить у документі контенту (ключ `newyear`), редагується на /admin/celebration.
 * Кожна прикраса має свій вимикач, свої дні й тексти трьома мовами; сніжинка
 * «Сніг» у шапці (components/snow/useSnow.ts) ховає для відвідувача все це
 * разом зі снігом. Логотип окремо: він такий назавжди, без дат, і сніжинка його
 * не ховає.
 */

import { studioDayISO } from "./time/day";
import { ianaToOffsetHours } from "./astro/timezone";

/** Рік, до якого рахує відлік; його цифри й аркан — у «Карті 2027». */
export const NEW_YEAR = 2027;

export type Lang3 = { uk: string; ru: string; en: string };
export const LANGS3 = ["uk", "ru", "en"] as const;
export type Lang = (typeof LANGS3)[number];

/** Вимикач і дні прикраси: перший і останній день, обидва включно, за Києвом (YYYY-MM-DD). */
export interface Schedule {
  enabled: boolean;
  startDate: string;
  endDate: string;
}

// ── Логотип ──────────────────────────────────────────────────────────────

/** Як часто світло пробігає по літерах логотипа, у секундах. */
export const SHEEN_PERIODS = [6, 9, 12] as const;
export type SheenPeriod = (typeof SHEEN_PERIODS)[number];

export interface LogoConfig {
  /** Відблиск на літерах і зірочка біля «Soul», у шапці й футері. Без дат. */
  enabled: boolean;
  period: SheenPeriod;
}

// ── Зоряний футер і побажання ────────────────────────────────────────────

export interface SkyConfig extends Schedule {
  /** На мить з’являється під логотипом футера, коли пролітає падаюча зірка. */
  label: Lang3;
}

export type WishMode = "visit" | "day";
export const WISH_MODES: { id: WishMode; label: string }[] = [
  { id: "visit", label: "Щоразу інше" },
  { id: "day", label: "Одне на день" },
];

export interface WishesConfig extends Schedule {
  list: Lang3[];
  /** Підпис під побажанням, однаковий усіма мовами. */
  signature: string;
  /** «Щоразу інше» — нове на кожній сторінці; «одне на день» — однакове для всіх цього дня. */
  mode: WishMode;
}

// ── Підвіски ─────────────────────────────────────────────────────────────

/** Підвіски на першому екрані головної: прозора куля зі сніговиком, зірка, куля. */
export type OrnamentId = "globe" | "star" | "ball";

/** У тому порядку, в якому їх показує адмінка. */
export const ORNAMENTS: { id: OrnamentId; label: string }[] = [
  { id: "globe", label: "Прозора куля зі сніговиком" },
  { id: "star", label: "Зірка" },
  { id: "ball", label: "Куля" },
];

export interface OrnamentsConfig extends Schedule {
  /** Android: підвіски гойдаються від нахилу й руху телефона. На ПК та iPhone гойдаються самі. */
  motion: boolean;
  /** Які підвіски висять. На телефоні — лише куля зі сніговиком і зірка з них. */
  symbols: OrnamentId[];
}

// ── Відлік, салют, «Карта 2027» ──────────────────────────────────────────

export interface CountdownConfig extends Schedule {
  title: Lang3;
  /** З опівночі 1 січня за часом людини — замість цифр; його ж показує салют. */
  greeting: Lang3;
}

/** Золотий салют: раз на людину, опівночі за її часом. Дні — за її календарем. */
export type BurstConfig = Schedule;

export type CoverId = "aqua" | "eclipse" | "libra" | "goat" | "mmxxvii";

/** Сорочки «Карти 2027», намальовані на полотні; власник обрав «Аква-деко». */
export const COVERS: { id: CoverId; label: string; note: string }[] = [
  { id: "aqua", label: "Аква-деко", note: "Ар-деко: сонце сходить над водою кольору Aqua Splash, над ним — аркан XI" },
  { id: "eclipse", label: "Затемнення", note: "Ніч, золота корона й аква-обідок: повне затемнення 2 серпня 2027" },
  { id: "libra", label: "Терези", note: "Гравюра: дві колони (11), меч і терези Справедливості, чаші в Aqua Splash" },
  { id: "goat", label: "Вогняна Коза", note: "Червоний лак і золото: роги-спіралі й вогонь — рік Вогняної Кози" },
  { id: "mmxxvii", label: "MMXXVII", note: "Тиша: дві золоті лінії (11) і одна крапля Aqua Splash" },
];

export interface YearCardConfig extends Schedule {
  cover: CoverId;
  title: Lang3;
  text: Lang3;
  button: Lang3;
  /** Куди веде кнопка: шлях сайту без мови (/studio/year-forecast) або повна адреса https://. */
  href: string;
}

export interface NewYearConfig {
  logo: LogoConfig;
  sky: SkyConfig;
  wishes: WishesConfig;
  burst: BurstConfig;
  ornaments: OrnamentsConfig;
  countdown: CountdownConfig;
  card: YearCardConfig;
}

/** Діє, поки в адмінці не збережено інше. Тексти — чернетки в стилі Ellen, погоджені на полотні. */
export const DEFAULT_NEWYEAR: NewYearConfig = {
  logo: { enabled: true, period: 9 },
  sky: {
    enabled: true,
    startDate: "2026-12-01",
    endDate: "2027-01-14",
    label: { uk: "Загадайте бажання", ru: "Загадайте желание", en: "Make a wish" },
  },
  wishes: {
    enabled: true,
    startDate: "2027-01-01",
    endDate: "2027-01-14",
    list: [
      {
        uk: "Я справді хочу, щоб ви були щасливі. Не колись, а вже в 2027-му.",
        ru: "Я правда хочу, чтобы вы были счастливы. Не когда-нибудь, а уже в 2027-м.",
        en: "I truly want you to be happy. Not someday — in 2027.",
      },
      {
        uk: "Бажаю вам любові, яку не треба вимолювати чи доводити.",
        ru: "Желаю вам любви, которую не нужно вымаливать или доказывать.",
        en: "I wish you a love you never have to beg for or prove.",
      },
      {
        uk: "Дозвольте собі почути те, що ви в глибині вже знаєте.",
        ru: "Позвольте себе услышать то, что вы в глубине уже знаете.",
        en: "Let yourself hear what you already know deep down.",
      },
      {
        uk: "Нехай у 2027-му все стане на свої місця — чесно й вчасно.",
        ru: "Пусть в 2027-м всё встанет на свои места — честно и вовремя.",
        en: "May everything fall into place in 2027 — honestly and at the right time.",
      },
      {
        uk: "Залиште біль у старому році. У новий беріть лише тепло.",
        ru: "Оставьте боль в старом году. В новый берите только тепло.",
        en: "Leave the pain in the old year. Take only warmth into the new one.",
      },
    ],
    signature: "Ellen Soul",
    mode: "visit",
  },
  burst: { enabled: true, startDate: "2027-01-01", endDate: "2027-01-03" },
  ornaments: {
    enabled: true,
    motion: true,
    symbols: ["globe", "star", "ball"],
    startDate: "2026-12-01",
    endDate: "2027-01-14",
  },
  countdown: {
    enabled: true,
    startDate: "2026-12-21",
    endDate: "2027-01-03",
    title: { uk: "До Нового 2027 року", ru: "До Нового 2027 года", en: "Until New Year 2027" },
    greeting: { uk: "З Новим 2027 роком", ru: "С Новым 2027 годом", en: "Happy New Year 2027" },
  },
  card: {
    enabled: true,
    startDate: "2026-12-21",
    endDate: "2027-01-14",
    cover: "aqua",
    title: { uk: "2027 — рік Справедливості", ru: "2027 — год Справедливости", en: "2027 — the year of Justice" },
    text: {
      uk: "Рік Справедливості — рік рівноваги. Щире повертається до вас, а зайве йде саме. Будьте чесні з собою — і рішення прийдуть легше, ніж здається.",
      ru: "Год Справедливости — год равновесия. Искреннее возвращается к вам, а лишнее уходит само. Будьте честны с собой — и решения придут легче, чем кажется.",
      en: "The year of Justice is a year of balance. What is sincere comes back to you, and what you don't need leaves on its own. Be honest with yourself — and decisions will come more easily than it seems.",
    },
    button: { uk: "Ваш прогноз на 2027", ru: "Ваш прогноз на 2027", en: "Your forecast for 2027" },
    href: "/studio/year-forecast",
  },
};

// ── Читання документа ────────────────────────────────────────────────────

const DAY = /^\d{4}-\d{2}-\d{2}$/;
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const flag = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const str = (v: unknown, fallback: string) => (typeof v === "string" ? v : fallback);
/** Порожній день лишається порожнім: адмінка показує біля нього помилку, а зберегти його не дає перевірка. */
const day = (v: unknown, fallback: string) => (typeof v === "string" && (v === "" || DAY.test(v)) ? v : fallback);
const oneOf = <T extends string | number>(v: unknown, list: readonly T[], fallback: T): T =>
  list.includes(v as T) ? (v as T) : fallback;

function lang3(v: unknown, fallback: Lang3): Lang3 {
  const o = obj(v);
  return { uk: str(o.uk, fallback.uk), ru: str(o.ru, fallback.ru), en: str(o.en, fallback.en) };
}

function schedule(o: Raw, d: Schedule): Schedule {
  return { enabled: flag(o.enabled, d.enabled), startDate: day(o.startDate, d.startDate), endDate: day(o.endDate, d.endDate) };
}

/**
 * Повне налаштування з того, що лежить у документі: відсутнє чи зіпсоване поле
 * бере значення за замовчуванням, а введене в адмінці лишається як є, навіть
 * порожнє, — щоб редагування не стрибало. Тому ним користується й адмінка.
 */
export function normalizeNewYear(raw: unknown): NewYearConfig {
  const doc = obj(raw);
  const D = DEFAULT_NEWYEAR;
  const logo = obj(doc.logo);
  const sky = obj(doc.sky);
  const wishes = obj(doc.wishes);
  const burst = obj(doc.burst);
  const orn = obj(doc.ornaments);
  const cd = obj(doc.countdown);
  const card = obj(doc.card);
  return {
    logo: { enabled: flag(logo.enabled, D.logo.enabled), period: oneOf(logo.period, SHEEN_PERIODS, D.logo.period) },
    sky: { ...schedule(sky, D.sky), label: lang3(sky.label, D.sky.label) },
    wishes: {
      ...schedule(wishes, D.wishes),
      list: Array.isArray(wishes.list) ? wishes.list.map((w) => lang3(w, { uk: "", ru: "", en: "" })) : D.wishes.list,
      signature: str(wishes.signature, D.wishes.signature),
      mode: oneOf(wishes.mode, WISH_MODES.map((m) => m.id), D.wishes.mode),
    },
    burst: schedule(burst, D.burst),
    ornaments: {
      ...schedule(orn, D.ornaments),
      motion: flag(orn.motion, D.ornaments.motion),
      symbols: Array.isArray(orn.symbols)
        ? ORNAMENTS.map((s) => s.id).filter((id) => (orn.symbols as unknown[]).includes(id))
        : D.ornaments.symbols,
    },
    countdown: { ...schedule(cd, D.countdown), title: lang3(cd.title, D.countdown.title), greeting: lang3(cd.greeting, D.countdown.greeting) },
    card: {
      ...schedule(card, D.card),
      cover: oneOf(card.cover, COVERS.map((c) => c.id), D.card.cover),
      title: lang3(card.title, D.card.title),
      text: lang3(card.text, D.card.text),
      button: lang3(card.button, D.card.button),
      href: str(card.href, D.card.href),
    },
  };
}

/** Чи діє прикраса цього дня. Дати ISO порівнюються як рядки. */
export function isOn(c: Schedule, today = studioDayISO()): boolean {
  return c.enabled && c.startDate !== "" && c.endDate !== "" && c.startDate <= today && today <= c.endDate;
}

/** День ISO, зсунутий на `days` (у календарі, без поясів). */
export function shiftDay(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Текст мовою сторінки; порожній переклад — українською. */
export function inLang(t: Lang3, lang: Lang): string {
  return t[lang].trim() || t.uk.trim();
}

/** Побажання, у якому є хоч одна мова. */
const said = (w: Lang3) => LANGS3.some((l) => w[l].trim() !== "");

/** Адреса кнопки «Карти 2027»: шлях сайту отримує мову сторінки, повна адреса лишається як є. */
export function cardHref(href: string, lang: Lang): string {
  const h = href.trim();
  if (/^https?:\/\//i.test(h)) return h;
  if (!h.startsWith("/") || h.startsWith("//")) return `/${lang}${DEFAULT_NEWYEAR.card.href}`;
  if (/^\/(uk|ru|en)(\/|$|\?|#)/.test(h)) return h;
  return h === "/" ? `/${lang}` : `/${lang}${h}`;
}

// ── Що є на сайті сьогодні ───────────────────────────────────────────────

/**
 * Що з новорічного діє сьогодні; для сторінок, шапки й футера. Разом з `on`
 * кожна прикраса несе й свої тексти: кнопка «Переглянути» в адмінці (`?ny=`)
 * показує прикрасу в будь-який день.
 */
export interface NewYearToday {
  logo: LogoConfig;
  sky: { on: boolean; label: Lang3 };
  wishes: { on: boolean; list: Lang3[]; signature: string; mode: WishMode };
  /**
   * Салют вирішує браузер, за календарем самої людини: тут `on` — день у Києві
   * не далі за добу від днів салюту, бо пояси світу розходяться з Києвом менше ніж на добу.
   */
  burst: { on: boolean; startDate: string; endDate: string; greeting: Lang3 };
  ornaments: { on: boolean; symbols: OrnamentId[]; motion: boolean };
  countdown: { on: boolean; title: Lang3; greeting: Lang3 };
  card: { on: boolean; cover: CoverId; title: Lang3; text: Lang3; button: Lang3; href: string };
}

export function newYearToday(raw: unknown, today = studioDayISO()): NewYearToday {
  const c = normalizeNewYear(raw);
  const list = c.wishes.list.filter(said);
  const dated = c.burst.startDate !== "" && c.burst.endDate !== "";
  const burstWide = dated ? { ...c.burst, startDate: shiftDay(c.burst.startDate, -1), endDate: shiftDay(c.burst.endDate, 1) } : c.burst;
  return {
    logo: c.logo,
    sky: { on: isOn(c.sky, today), label: c.sky.label },
    wishes: { on: isOn(c.wishes, today) && list.length > 0, list, signature: c.wishes.signature, mode: c.wishes.mode },
    burst: { on: isOn(burstWide, today), startDate: c.burst.startDate, endDate: c.burst.endDate, greeting: c.countdown.greeting },
    ornaments: { on: isOn(c.ornaments, today) && c.ornaments.symbols.length > 0, symbols: c.ornaments.symbols, motion: c.ornaments.motion },
    countdown: { on: isOn(c.countdown, today), title: c.countdown.title, greeting: c.countdown.greeting },
    card: { on: isOn(c.card, today), cover: c.card.cover, title: c.card.title, text: c.card.text, button: c.card.button, href: c.card.href },
  };
}

/** Чи є сьогодні хоч одна прикраса, яку ховає сніжинка (логотип — ні). */
export function anyNewYear(t: NewYearToday): boolean {
  return t.sky.on || t.wishes.on || t.burst.on || t.ornaments.on || t.countdown.on || t.card.on;
}

/** Найпізніший день увімкнених новорічних прикрас; порожньо, якщо жодної. */
export function lastFestiveDay(raw: unknown): string {
  const c = normalizeNewYear(raw);
  return [c.sky, c.wishes, c.burst, c.ornaments, c.countdown, c.card]
    .filter((s) => s.enabled && s.endDate !== "")
    .reduce((last, s) => (s.endDate > last ? s.endDate : last), "");
}

// ── Час людини ───────────────────────────────────────────────────────────

/** Пояс, який знає цей браузер; інакше null. */
export function validZone(zone: string | null | undefined): string | null {
  if (!zone) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return null;
  }
}

/** Мить опівночі дня `iso` у поясі `zone`, мс від епохи; без поясу — за годинником браузера. */
export function midnightIn(iso: string, zone: string | null): number {
  const [y, m, d] = iso.split("-").map(Number);
  const z = validZone(zone);
  if (!z) return new Date(y, m - 1, d).getTime();
  // Зсув поясу саме тієї миті: двох кроків досить, бо він змінюється не більше ніж на години.
  const wall = Date.UTC(y, m - 1, d);
  const first = wall - ianaToOffsetHours(new Date(wall), z) * 3_600_000;
  return wall - ianaToOffsetHours(new Date(first), z) * 3_600_000;
}

/** День людини (YYYY-MM-DD) у мить `ms`: у поясі `zone`, без нього — за годинником браузера. */
export function dayIn(ms: number, zone: string | null): string {
  const z = validZone(zone);
  const date = new Date(ms);
  if (z) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: z, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  }
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Опівніч 1 січня NEW_YEAR за часом людини: до неї рахує відлік. */
export function newYearMoment(zone: string | null): number {
  return midnightIn(`${NEW_YEAR}-01-01`, zone);
}

/** 2027 → цифри 2, 0, 2, 7 і сума 11; сума понад 22 складається ще раз (аркани 1–22). */
export function yearArcana(year = NEW_YEAR): { digits: number[]; sum: number } {
  const digits = String(year).split("").map(Number);
  let sum = digits.reduce((a, b) => a + b, 0);
  while (sum > 22) sum = String(sum).split("").map(Number).reduce((a, b) => a + b, 0);
  return { digits, sum };
}
