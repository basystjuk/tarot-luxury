"use client";

/**
 * "Today" on the home page: one glance at the day from the Studio tools that
 * are on. Every block belongs to a tool and shows only while that tool is on
 * (admin → «Інструменти»): the Moon and its aspect to the natal Moon
 * (moon-phase), the personal day (numerology), today's card (daily-card).
 * With none of them on there is no widget.
 *
 *   - Signed out: the blocks, and — only while a personal block is on — a line
 *     on what signing in adds here.
 *   - Signed in: the person's name as the heading, the personal versions of the
 *     blocks, and a link to book a session.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, MoonStar, Hash, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";
import { SIGNS_UA, SIGNS_EN } from "@/lib/astro/calculations";
import { ZodiacSign } from "@/components/ui/ZodiacSign";
import { useProfile, type Profile } from "@/hooks/useProfile";
import { firstNameOf } from "@/lib/account/profile-fields";
import { lunarState, type PhaseKey } from "@/lib/astro/moon-state";
import { ianaToOffsetHours } from "@/lib/astro/timezone";
import { calcPersonalDayFromISO } from "@/lib/numerology/calculators";
import { studioDayISO, localDayParts } from "@/lib/time/day";
import { TAROT_CARDS, getCardName } from "@/lib/data/tarot-cards";
import type { ToolId } from "@/lib/tools-config";
import { syncAccountJournal } from "./studio/daily-card/_account-journal";

type Lang = "uk" | "ru" | "en";

// ── Localised content ──────────────────────────────────────────────────────
const SIGNS_RU = [
  "Овен", "Телец", "Близнецы", "Рак", "Лев", "Дева",
  "Весы", "Скорпион", "Стрелец", "Козерог", "Водолей", "Рыбы",
];

const T = {
  uk: {
    chip: "Сьогодні",
    your_weather: "Твоя особиста погода",
    moon_in: "Місяць у",
    moon_phase_full: "Повний Місяць",
    moon_phase_new: "Новий Місяць",
    moon_phase_grow: "Зростаючий",
    moon_phase_wane: "Спадаючий",
    natal_moon: "Натальний",
    personal_day: "Особистий день",
    add_birth_date: "Додай дату народження",
    todays_card: "Твоя карта сьогодні",
    reversed: "перевернута",
    no_card_yet: "Витягни карту дня",
    sign_in: {
      moon: "Увійди в кабінет, щоб бачити тут свій натальний Місяць.",
      day: "Увійди в кабінет, щоб бачити тут свій особистий день.",
      both: "Увійди в кабінет, щоб бачити тут свій натальний Місяць і особистий день.",
    },
    sign_in_cta: "Створити акаунт",
    book_cta: "Потрібна глибша розмова? — Запиши сесію з Ellen",
    aspects: {
      conjunction: "Транзитний Місяць у з'єднанні з твоїм натальним — особиста, насичена тема дня.",
      sextile: "Легкі емоційні можливості — день шепоче, але треба зробити крок.",
      square: "Емоційне напруження — те, що всередині, тиснеться у форму, яка не пасує.",
      trine: "Внутрішній потік — день з тобою заодно. Гарний для тонких рішень.",
      opposition: "Емоційне дзеркало — те, чого ти уникаєш, зустрінеться у іншому.",
      none: "Транзит без точного аспекту до натального — нейтральний день.",
    },
    pday_themes: {
      1: "Початок. День ініціативи, нової теми.",
      2: "Партнерство, дипломатія, мʼяка співпраця.",
      3: "Творчість, спілкування, легкість.",
      4: "Структура, базова робота, фундамент.",
      5: "Зміна, рух, неочікувані повороти.",
      6: "Турбота, дім, стосунки, відповідальність.",
      7: "Тиша, аналіз, внутрішній простір.",
      8: "Сила, гроші, амбіція, реалізація.",
      9: "Завершення, відпускання, підсумок.",
      11: "Майстер-число: інтуїтивний прорив.",
      22: "Майстер-число: великий план у дії.",
    },
  },
  ru: {
    chip: "Сегодня",
    your_weather: "Твоя личная погода",
    moon_in: "Луна в",
    moon_phase_full: "Полнолуние",
    moon_phase_new: "Новолуние",
    moon_phase_grow: "Растущая",
    moon_phase_wane: "Убывающая",
    natal_moon: "Натальная",
    personal_day: "Личный день",
    add_birth_date: "Добавь дату рождения",
    todays_card: "Твоя карта сегодня",
    reversed: "перевёрнута",
    no_card_yet: "Вытяни карту дня",
    sign_in: {
      moon: "Войди в кабинет, чтобы видеть здесь свою натальную Луну.",
      day: "Войди в кабинет, чтобы видеть здесь свой личный день.",
      both: "Войди в кабинет, чтобы видеть здесь свою натальную Луну и личный день.",
    },
    sign_in_cta: "Создать аккаунт",
    book_cta: "Нужен более глубокий разговор? — Запиши сессию с Ellen",
    aspects: {
      conjunction: "Транзитная Луна в соединении с твоей натальной — личная, насыщенная тема дня.",
      sextile: "Лёгкие эмоциональные возможности — день шепчет, но нужно сделать шаг.",
      square: "Эмоциональное напряжение — то, что внутри, давится в форму, которая не подходит.",
      trine: "Внутренний поток — день с тобой заодно. Хорош для тонких решений.",
      opposition: "Эмоциональное зеркало — то, чего ты избегаешь, встретится в другом.",
      none: "Транзит без точного аспекта к натальной — нейтральный день.",
    },
    pday_themes: {
      1: "Начало. День инициативы, новой темы.",
      2: "Партнёрство, дипломатия, мягкое сотрудничество.",
      3: "Творчество, общение, лёгкость.",
      4: "Структура, базовая работа, фундамент.",
      5: "Перемена, движение, неожиданные повороты.",
      6: "Забота, дом, отношения, ответственность.",
      7: "Тишина, анализ, внутреннее пространство.",
      8: "Сила, деньги, амбиция, реализация.",
      9: "Завершение, отпускание, итог.",
      11: "Мастер-число: интуитивный прорыв.",
      22: "Мастер-число: великий план в действии.",
    },
  },
  en: {
    chip: "Today",
    your_weather: "Your personal weather",
    moon_in: "Moon in",
    moon_phase_full: "Full Moon",
    moon_phase_new: "New Moon",
    moon_phase_grow: "Waxing",
    moon_phase_wane: "Waning",
    natal_moon: "Natal",
    personal_day: "Personal Day",
    add_birth_date: "Add your birth date",
    todays_card: "Your card today",
    reversed: "reversed",
    no_card_yet: "Pull today's card",
    sign_in: {
      moon: "Sign in to see your natal Moon here.",
      day: "Sign in to see your personal day here.",
      both: "Sign in to see your natal Moon and personal day here.",
    },
    sign_in_cta: "Create account",
    book_cta: "Need a deeper conversation? — Book a session with Ellen",
    aspects: {
      conjunction: "Today's Moon meets your natal Moon — a personal, intense theme of the day.",
      sextile: "Soft emotional openings — the day whispers, but you must take the step.",
      square: "Emotional friction — what's inside is being pressed into a shape that doesn't fit.",
      trine: "Inner flow — the day is on your side. Good for subtle decisions.",
      opposition: "Emotional mirror — what you avoid will meet you in another.",
      none: "Today's Moon has no exact aspect to your natal — a neutral day.",
    },
    pday_themes: {
      1: "Beginning. Day of initiative, fresh topic.",
      2: "Partnership, diplomacy, gentle cooperation.",
      3: "Creativity, communication, lightness.",
      4: "Structure, foundation work, building.",
      5: "Change, movement, sudden turns.",
      6: "Care, home, relationships, responsibility.",
      7: "Quiet, analysis, inner space.",
      8: "Power, money, ambition, realisation.",
      9: "Completion, release, summing up.",
      11: "Master number: intuitive breakthrough.",
      22: "Master number: a great plan in motion.",
    },
  },
};

type Texts = (typeof T)["uk"];

// Personal Day comes from lib/numerology/calculators — this file held one of
// five implementations, and they disagreed on 9.7% of (birthday, date) pairs.

// ── Aspect detection (re-uses Moon-Guide logic) ──────────────────────────
type AspectKey = "conjunction" | "sextile" | "square" | "trine" | "opposition" | "none";
function detectAspect(a: number, b: number): { key: AspectKey; orb: number } {
  let diff = Math.abs(a - b) % 360;
  if (diff > 180) diff = 360 - diff;
  // Phase М6 — tighter transit-Moon orbs (see Moon Guide _natal-display).
  const candidates: { key: Exclude<AspectKey, "none">; angle: number; orb: number }[] = [
    { key: "conjunction", angle: 0,   orb: 5 },
    { key: "sextile",     angle: 60,  orb: 2 },
    { key: "square",      angle: 90,  orb: 3 },
    { key: "trine",       angle: 120, orb: 3 },
    { key: "opposition",  angle: 180, orb: 5 },
  ];
  for (const c of candidates) {
    const dev = Math.abs(diff - c.angle);
    if (dev <= c.orb) return { key: c.key, orb: dev };
  }
  return { key: "none", orb: diff };
}

// ── Today's card, from the journal the daily card keeps in this browser ──
function getTodayCardIndex(): { idx: number; reversed: boolean } | null {
  try {
    const raw = window.localStorage.getItem("ellen-soul:tarot-history");
    if (!raw) return null;
    const list = JSON.parse(raw) as Array<{ day: string; cardIndex: number; reversed: boolean }>;
    const entry = list.find(e => e.day === studioDayISO());
    return entry ? { idx: entry.cardIndex, reversed: !!entry.reversed } : null;
  } catch { return null; }
}

/** Personal day in the zone the user lives in (as the horoscope tool and the cron count it). */
function personalDayOf(profile: Profile): number | null {
  if (!profile.birth_date) return null;
  const tzHours = profile.tz
    ? ianaToOffsetHours(new Date(), profile.tz)
    : -new Date().getTimezoneOffset() / 60;
  const { y, m, d } = localDayParts(new Date(), tzHours);
  return calcPersonalDayFromISO(profile.birth_date, y, m, d);
}

const GRID_COLS: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" };
const SERIF = { fontFamily: "var(--font-cormorant)", fontWeight: 500 } as const;

// ── Component ─────────────────────────────────────────────────────────────
/**
 * `embedded`: inside the account page (owner, 2026-12-05: «лишай його на
 * головній і додай в кабінет»), as a card in its column, without the band
 * around it and without the name, which the page shows above.
 */
export function TodayWidget({ enabled, embedded = false }: { enabled: ToolId[]; embedded?: boolean }) {
  const { language } = useLanguage();
  const lang: Lang = language === "ru" ? "ru" : language === "en" ? "en" : "uk";
  const t = T[lang];
  const { profile } = useProfile();

  const showMoon = enabled.includes("moon-phase");
  const showDay = enabled.includes("numerology");
  const showCard = enabled.includes("daily-card");

  // The clock and the card journal are read in effects: calling Date.now() or
  // localStorage during render would make server and client disagree.
  const [moon, setMoon] = useState<{ moonLon: number; signIdx: number; phase: PhaseKey } | null>(null);
  const [todayCard, setTodayCard] = useState<{ idx: number; reversed: boolean } | null>(null);
  const [dateLabel, setDateLabel] = useState("");
  useEffect(() => {
    const s = lunarState(Date.now() / 86_400_000 + 2440587.5);
    setMoon({ moonLon: s.moonLon, signIdx: s.moonSignIdx, phase: s.phase });
    const local = getTodayCardIndex();
    setTodayCard(local);
    // Signed in, today's card may have been drawn on another device.
    if (!local && showCard) {
      syncAccountJournal().then((list) => {
        const today = list?.find((e) => e.day === studioDayISO());
        if (today) setTodayCard({ idx: today.cardIndex, reversed: !!today.reversed });
      });
    }
    setDateLabel(new Date().toLocaleDateString(lang === "ru" ? "ru-RU" : lang === "en" ? "en-US" : "uk-UA",
      { weekday: "long", day: "numeric", month: "long" }));
  }, [lang, showCard]);

  if (!showMoon && !showDay && !showCard) return null;
  if (!moon) return null;

  const signNames = lang === "ru" ? SIGNS_RU : lang === "en" ? SIGNS_EN : SIGNS_UA;
  const phaseLabel =
    moon.phase === "full" ? t.moon_phase_full
    : moon.phase === "new" ? t.moon_phase_new
    : moon.phase === "waxing" ? t.moon_phase_grow
    : t.moon_phase_wane;

  const personal = profile !== null;
  const name = firstNameOf(profile);
  const aspect = showMoon && profile?.natal_moon_lon != null ? detectAspect(moon.moonLon, profile.natal_moon_lon) : null;
  const personalDay = showDay && profile ? personalDayOf(profile) : null;
  // Signed out, the personal day has nothing to count from, so it waits for sign-in.
  const blocks = [showMoon, showDay && personal, showCard].filter(Boolean).length;
  const hint = showMoon && showDay ? t.sign_in.both : showMoon ? t.sign_in.moon : showDay ? t.sign_in.day : null;

  // In the account page's column: its card style (less padding on phones, no lift).
  const card = (
        <div className={embedded ? "card-luxury p-5! sm:p-8! hover:transform-none!" : "card-luxury"}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span className="tag">{personal ? t.your_weather : t.chip}</span>
            <span className="text-xs text-[#7A6A58] first-letter:uppercase">{dateLabel}</span>
          </div>
          {personal && name && !embedded && (
            <p className="-mt-1 mb-5 text-[1.875rem] leading-tight text-[#1C1512] lining-nums break-words sm:text-[2.125rem]" style={SERIF}>
              {name}
            </p>
          )}

          <div className={cn("grid gap-4", GRID_COLS[blocks])}>
            {showMoon && (
              <Block icon={<MoonStar size={12} aria-hidden />} label={t.moon_in}>
                <p className="flex items-center gap-1.5 text-xl text-[#1C1512]" style={SERIF}>
                  {/* A drawing, not the glyph: iPhones show the glyph as a coloured emoji, even with \uFE0E */}
                  <ZodiacSign sign={moon.signIdx} strokeWidth={1.75} className="h-[0.9em] w-[0.9em] shrink-0" />
                  {signNames[moon.signIdx]}
                </p>
                <p className="text-xs text-[#7A6A58] mt-0.5">{phaseLabel}</p>
              </Block>
            )}

            {showDay && personal && (
              <Block icon={<Hash size={12} aria-hidden />} label={t.personal_day}>
                {personalDay != null ? (
                  <>
                    <p className="text-xl text-[#1C1512] lining-nums" style={SERIF}>{personalDay}</p>
                    <p className="text-xs text-[#7A6A58] mt-0.5">
                      {t.pday_themes[personalDay as keyof Texts["pday_themes"]] ?? ""}
                    </p>
                  </>
                ) : (
                  <Link href={`/${lang}/account`} className="inline-flex items-center gap-1 text-sm text-[#9A6E28] hover:text-[#1C1512]">
                    {t.add_birth_date} <ChevronRight size={14} aria-hidden />
                  </Link>
                )}
              </Block>
            )}

            {showCard && (
              <Block icon={<Sparkles size={12} aria-hidden />} label={t.todays_card}>
                {todayCard ? (
                  <CardThumb cardIdx={todayCard.idx} reversed={todayCard.reversed} lang={lang} t={t} />
                ) : (
                  <Link href={`/${lang}/studio/daily-card`}
                        className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#D4A853]/60 px-5 text-sm text-[#9A6E28] transition-colors hover:border-[#B8883A] hover:bg-white hover:text-[#1C1512]">
                    {t.no_card_yet} <ChevronRight size={14} aria-hidden />
                  </Link>
                )}
              </Block>
            )}
          </div>

          {/* The personal signal: today's Moon against the natal one */}
          {aspect && (
            <div className="mt-4 p-4 rounded-xl bg-[rgba(212,168,83,0.10)] border border-[rgba(212,168,83,0.30)]">
              <p className="text-sm text-[#5C4530] leading-relaxed">✦ {t.aspects[aspect.key]}</p>
              {aspect.key !== "none" && profile?.natal_moon_lon != null && (
                <p className="text-[11px] text-[#7A6A58] mt-1">
                  ±{aspect.orb.toFixed(1)}° · {t.natal_moon} {signNames[Math.floor(((profile.natal_moon_lon % 360) + 360) % 360 / 30)]}
                </p>
              )}
            </div>
          )}

          {!personal && hint && (
            <div className="mt-6 p-4 rounded-xl bg-[rgba(212,168,83,0.10)] border border-[rgba(212,168,83,0.30)]">
              <p className="text-sm text-[#5C4530] leading-relaxed">{hint}</p>
              <Link href={`/${lang}/account/sign-in`}
                    className="inline-flex items-center gap-1 text-sm text-[#9A6E28] hover:text-[#1C1512] mt-2 font-medium">
                {t.sign_in_cta} <ChevronRight size={14} aria-hidden />
              </Link>
            </div>
          )}

          {personal && (
            <div data-no-snow className="mt-5 pt-4 border-t border-[rgba(196,169,122,0.18)] text-center">
              <Link href={`/${lang}/services`} className="text-sm text-[#9A6E28] hover:text-[#1C1512] inline-flex items-center gap-1.5">
                {t.book_cta} <ChevronRight size={14} aria-hidden />
              </Link>
            </div>
          )}
        </div>
  );
  if (embedded) return card;
  return (
    <section className="bg-gradient-to-b from-[#FDFBF7] via-[#F8F2E8] to-[#FDFBF7] py-12 border-y border-[rgba(196,169,122,0.18)]">
      <div className="max-w-4xl mx-auto px-6">
        {card}
      </div>
    </section>
  );
}

function Block({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="p-4 rounded-xl bg-[rgba(196,169,122,0.06)] border border-[rgba(196,169,122,0.18)]">
      <p className="text-[10px] text-[#9A6E28] tracking-widest uppercase mb-1.5 flex items-center gap-1.5">
        {icon} {label}
      </p>
      {children}
    </div>
  );
}

function CardThumb({ cardIdx, reversed, lang, t }: { cardIdx: number; reversed: boolean; lang: Lang; t: Texts }) {
  const card = TAROT_CARDS[cardIdx];
  return (
    <Link href={`/${lang}/studio/daily-card`} className="flex items-center gap-3 hover:opacity-90">
      <span className={cn("block h-24 w-14 shrink-0 overflow-hidden rounded-lg border border-[#C4A97A]/40 bg-[#F5F0E8]", reversed && "rotate-180")}>
        <Image src={card.image} alt={getCardName(card, lang)} width={56} height={96} className="h-full w-full object-contain" />
      </span>
      <span className="min-w-0">
        <span className="block text-lg leading-snug text-[#1C1512]" style={SERIF}>{getCardName(card, lang)}</span>
        {reversed && <span className="mt-0.5 block text-[11px] tracking-widest uppercase text-[#9A6E28]">{t.reversed}</span>}
      </span>
    </Link>
  );
}
