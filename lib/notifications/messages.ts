/**
 * The texts of the Telegram messages the notifications job sends, in the
 * three languages of the site (task C20, owner's message 2026-12-06):
 * «повідомлення мають надсилатись тією мовою, яка буде збережена в кабінеті».
 *
 * Pure functions with relative imports only, so `npm test` can check them
 * (lib/__sanity__/account.ts). The Ukrainian texts are the ones the job sent
 * before; the Russian and English ones say the same thing, approved by the
 * owner on 2026-12-06 («тексти ок», CLAUDE.md rule 8).
 */

import { SIGNS_EN, SIGNS_RU, SIGNS_UA, SIGN_GLYPHS, type Eclipse } from "../astro/calculations";
import { escapeHtml } from "../telegram/html";

export type NotifLang = "uk" | "ru" | "en";
export const NOTIF_LANGS: readonly NotifLang[] = ["uk", "ru", "en"];

/** A stored value, or Ukrainian when there is none (or one we do not know). */
export function notifLangOf(v: unknown): NotifLang {
  return v === "ru" || v === "en" || v === "uk" ? v : "uk";
}

const SITE = "https://ellen-soul.com";
const LOCALE: Record<NotifLang, string> = { uk: "uk-UA", ru: "ru-RU", en: "en-GB" };
const SIGNS: Record<NotifLang, readonly string[]> = { uk: SIGNS_UA, ru: SIGNS_RU, en: SIGNS_EN };

function link(lang: NotifLang, path: string, text: string): string {
  return `<a href="${SITE}/${lang}${path}">${text}</a>`;
}

// ── Dates in the person's own zone and language ────────────────────────────

/** "ср, 12 серпня о 20:46". */
export function fmtDateTime(d: Date, tz: string, lang: NotifLang): string {
  return d.toLocaleString(LOCALE[lang], {
    timeZone: tz, weekday: "short", day: "numeric", month: "long",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
}

/** Just "20:46". */
export function fmtTime(d: Date, tz: string, lang: NotifLang): string {
  return d.toLocaleString(LOCALE[lang], { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
}

/** "ср, 12 серпня" — no time. */
export function fmtDate(d: Date, tz: string, lang: NotifLang): string {
  return d.toLocaleString(LOCALE[lang], { timeZone: tz, weekday: "short", day: "numeric", month: "long" });
}

/** "28 серпня 00:13" — for phases that spill onto the neighbouring date. */
export function fmtDayTime(d: Date, tz: string, lang: NotifLang): string {
  return d.toLocaleString(LOCALE[lang], {
    timeZone: tz, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
}

/** Local calendar day "YYYY-MM-DD" in a zone. */
export function localDay(d: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(d);
}

// ── Eclipse ────────────────────────────────────────────────────────────────

const ECLIPSE_KIND: Record<NotifLang, Record<string, string>> = {
  uk: { total: "Повне", annular: "Кільцеве", hybrid: "Гібридне", partial: "Часткове", penumbral: "Напівтіньове" },
  ru: { total: "Полное", annular: "Кольцеобразное", hybrid: "Гибридное", partial: "Частное", penumbral: "Полутеневое" },
  en: { total: "Total", annular: "Annular", hybrid: "Hybrid", partial: "Partial", penumbral: "Penumbral" },
};
const ECLIPSE_NOUN: Record<NotifLang, { solar: string; lunar: string }> = {
  uk: { solar: "сонячне затемнення", lunar: "місячне затемнення" },
  ru: { solar: "солнечное затмение", lunar: "лунное затмение" },
  en: { solar: "solar eclipse", lunar: "lunar eclipse" },
};

/** "Повне сонячне затемнення". */
export function eclipseHeadline(eclipse: Pick<Eclipse, "type" | "kind">, lang: NotifLang): string {
  const noun = ECLIPSE_NOUN[lang][eclipse.type];
  const adj = ECLIPSE_KIND[lang][eclipse.kind] ?? "";
  return adj ? `${adj} ${noun}` : noun.charAt(0).toUpperCase() + noun.slice(1);
}

export function eclipseMessage(
  eclipse: Pick<Eclipse, "type" | "kind" | "date" | "umbralBegin" | "umbralEnd">,
  hoursAhead: number, tz: string, lang: NotifLang,
): string {
  const glyph = eclipse.type === "solar" ? "🌒" : "🌕";
  const { umbralBegin, umbralEnd, date: peak } = eclipse;

  let timing: string;
  if (umbralBegin && umbralEnd) {
    // A lunar eclipse's phases can straddle local midnight — in New York the
    // 28 Aug 2026 eclipse begins on the 27th. Only drop the date when all
    // three instants share one local day.
    const sameDay = localDay(umbralBegin, tz) === localDay(peak, tz)
                 && localDay(umbralEnd,  tz) === localDay(peak, tz);
    const f = (d: Date) => (sameDay ? fmtTime : fmtDayTime)(d, tz, lang);
    timing = {
      uk: `Початок ${f(umbralBegin)} · пік ${f(peak)} · кінець ${f(umbralEnd)}.`,
      ru: `Начало ${f(umbralBegin)} · пик ${f(peak)} · конец ${f(umbralEnd)}.`,
      en: `Begins ${f(umbralBegin)} · peak ${f(peak)} · ends ${f(umbralEnd)}.`,
    }[lang];
  } else {
    // Solar: a single global maximum. Begin and end differ for every point on
    // Earth and need the observer's coordinates, so we publish neither.
    const t = fmtTime(peak, tz, lang);
    timing = { uk: `Пік о ${t}.`, ru: `Пик в ${t}.`, en: `Peak at ${t}.` }[lang];
  }

  const when = fmtDate(peak, tz, lang);
  const lead = {
    uk: `Через ${hoursAhead} год — ${when}.`,
    ru: `Через ${hoursAhead} ч — ${when}.`,
    en: `In ${hoursAhead} h — ${when}.`,
  }[lang];
  const advice = {
    uk: "День затемнення — не для нових починань. Спостерігай, відпускай те, що вже не служить, " +
        "і не довіряй гострим рішенням сьогодні. Поверни увагу всередину.",
    ru: "День затмения — не для новых начинаний. Наблюдай, отпускай то, что уже не служит, " +
        "и не доверяй резким решениям сегодня. Верни внимание внутрь.",
    en: "An eclipse day is not for new beginnings. Watch, let go of what no longer serves you, " +
        "and don't trust sharp decisions today. Turn your attention inward.",
  }[lang];
  return `<b>${glyph} ${eclipseHeadline(eclipse, lang)}</b>\n\n${lead}\n${timing}\n\n${advice}`;
}

// ── Lunar Return ───────────────────────────────────────────────────────────

export function lunarReturnMessage(when: Date, tz: string, lang: NotifLang): string {
  const at = fmtDateTime(when, tz, lang);
  return {
    uk: `<b>🌑 Місячне повернення</b>\n\n` +
        `Твій особистий «місячний новий місяць» починається ${at}.\n\n` +
        `Це початок твого 27-денного емоційного циклу. ` +
        link(lang, "/studio/moon-phase", "Подивитись повний прогноз →"),
    ru: `<b>🌑 Лунное возвращение</b>\n\n` +
        `Твоё личное «лунное новолуние» начинается ${at}.\n\n` +
        `Это начало твоего 27-дневного эмоционального цикла. ` +
        link(lang, "/studio/moon-phase", "Посмотреть полный прогноз →"),
    en: `<b>🌑 Lunar Return</b>\n\n` +
        `Your personal "lunar new moon" begins ${at}.\n\n` +
        `This starts your 27-day emotional cycle. ` +
        link(lang, "/studio/moon-phase", "See the full forecast →"),
  }[lang];
}

// ── Cards ──────────────────────────────────────────────────────────────────

export function weeklyCardMessage(lang: NotifLang): string {
  return {
    uk: `<b>🃏 Карта тижня готова</b>\n\n` +
        `Понеділок — час витягти карту, яка задаватиме тон твого тижня.\n\n` +
        link(lang, "/studio/daily-card", "Витягнути карту тижня →"),
    ru: `<b>🃏 Карта недели готова</b>\n\n` +
        `Понедельник — время вытянуть карту, которая задаст тон твоей неделе.\n\n` +
        link(lang, "/studio/daily-card", "Вытянуть карту недели →"),
    en: `<b>🃏 Your card of the week is ready</b>\n\n` +
        `Monday — time to draw the card that sets the tone for your week.\n\n` +
        link(lang, "/studio/daily-card", "Draw the card of the week →"),
  }[lang];
}

/**
 * The owner's «так», 2026-12-06 (CLAUDE.md rule 8): the Ukrainian text, every
 * morning, to those who switch the daily card on in the cabinet (off by
 * default). Russian and English say the same.
 */
export function dailyCardMessage(lang: NotifLang): string {
  return {
    uk: `<b>🃏 Твоя карта дня чекає</b>\n\n` +
        `Доброго ранку! Витягни карту — вона підкаже, на що звернути увагу сьогодні.\n\n` +
        link(lang, "/studio/daily-card", "Витягнути карту дня →"),
    ru: `<b>🃏 Твоя карта дня ждёт</b>\n\n` +
        `Доброе утро! Вытяни карту — она подскажет, на что обратить внимание сегодня.\n\n` +
        link(lang, "/studio/daily-card", "Вытянуть карту дня →"),
    en: `<b>🃏 Your card of the day is waiting</b>\n\n` +
        `Good morning! Draw a card — it will show you what to pay attention to today.\n\n` +
        link(lang, "/studio/daily-card", "Draw the card of the day →"),
  }[lang];
}

// ── New / Full Moon ────────────────────────────────────────────────────────

export function phasePeakMessage(
  p: { type: "new" | "full"; date: Date }, moonSignIdx: number, tz: string, lang: NotifLang,
): string {
  const at = fmtDateTime(p.date, tz, lang);
  const sign = `${SIGN_GLYPHS[moonSignIdx]} ${SIGNS[lang][moonSignIdx]}`;
  const isNew = p.type === "new";
  return {
    uk: `<b>${isNew ? "🌑 Новий Місяць" : "🌕 Повний Місяць"}</b>\n\n` +
        `${at} — у знаку ${sign}.\n\n` +
        (isNew
          ? "Час нових намірів. Посій бажання — цикл починається з чистого аркуша."
          : "Кульмінація і відпускання. Подивись, що тримає тебе і вже не служить.") +
        `\n\n` + link(lang, "/studio/moon-phase", "Повне послання →"),
    ru: `<b>${isNew ? "🌑 Новолуние" : "🌕 Полнолуние"}</b>\n\n` +
        `${at} — в знаке ${sign}.\n\n` +
        (isNew
          ? "Время новых намерений. Посей желание — цикл начинается с чистого листа."
          : "Кульминация и отпускание. Посмотри, что держит тебя и уже не служит.") +
        `\n\n` + link(lang, "/studio/moon-phase", "Полное послание →"),
    en: `<b>${isNew ? "🌑 New Moon" : "🌕 Full Moon"}</b>\n\n` +
        `${at} — in ${sign}.\n\n` +
        (isNew
          ? "A time for new intentions. Plant a wish — the cycle starts with a clean page."
          : "Culmination and release. Look at what holds you back and no longer serves you.") +
        `\n\n` + link(lang, "/studio/moon-phase", "The full message →"),
  }[lang];
}

// ── Solar Return ───────────────────────────────────────────────────────────

export function solarReturnMessage(name: string | null, lang: NotifLang): string {
  const greet = name ? `, ${escapeHtml(name)}` : "";
  return {
    uk: `<b>☀️ Твоє Соляне повернення</b>\n\n` +
        `З Днем народження${greet}! Сьогодні Сонце повертається у точку, де воно сяяло у мить твого народження — ` +
        `починається твій новий особистий рік.\n\n` +
        `Загадай напрям на 12 місяців уперед. ` +
        link(lang, "/studio/natal-chart", "Подивитись свою натальну карту →"),
    ru: `<b>☀️ Твоё Соляр-возвращение</b>\n\n` +
        `С Днём рождения${greet}! Сегодня Солнце возвращается в точку, где оно сияло в миг твоего рождения — ` +
        `начинается твой новый личный год.\n\n` +
        `Загадай направление на 12 месяцев вперёд. ` +
        link(lang, "/studio/natal-chart", "Посмотреть свою натальную карту →"),
    en: `<b>☀️ Your Solar Return</b>\n\n` +
        `Happy birthday${greet}! Today the Sun returns to the point where it shone at the moment you were born — ` +
        `your new personal year begins.\n\n` +
        `Set a direction for the next 12 months. ` +
        link(lang, "/studio/natal-chart", "See your natal chart →"),
  }[lang];
}

// ── Mercury ────────────────────────────────────────────────────────────────

export function mercuryRetroMessage(
  s: { kind: "retrograde" | "direct"; date: Date }, tz: string, lang: NotifLang,
): string {
  const at = fmtDateTime(s.date, tz, lang);
  if (s.kind === "retrograde") {
    return {
      uk: `<b>☿℞ Меркурій ретроградний</b>\n\n` +
          `З ${at} Меркурій починає зворотний рух.\n\n` +
          `Найближчі тижні — час перепродумати, передомовити, переробити, а не запускати нове. ` +
          `Двічі перечитуй листи, зберігай бекапи, май запас часу в дорозі.`,
      ru: `<b>☿℞ Меркурий ретроградный</b>\n\n` +
          `С ${at} Меркурий начинает обратное движение.\n\n` +
          `Ближайшие недели — время пересмотреть, переобсудить, переделать, а не запускать новое. ` +
          `Дважды перечитывай письма, делай резервные копии, закладывай запас времени в дороге.`,
      en: `<b>☿℞ Mercury retrograde</b>\n\n` +
          `From ${at} Mercury begins to move backwards.\n\n` +
          `The coming weeks are for rethinking, renegotiating and redoing, not for launching anything new. ` +
          `Reread your messages twice, keep backups, allow extra time when travelling.`,
    }[lang];
  }
  return {
    uk: `<b>☿ Меркурій прямий</b>\n\n` +
        `З ${at} Меркурій знову рухається вперед.\n\n` +
        `Туман розсіюється — можна підписувати, запускати, рушати з місця те, що зависло.`,
    ru: `<b>☿ Меркурий директный</b>\n\n` +
        `С ${at} Меркурий снова движется вперёд.\n\n` +
        `Туман рассеивается — можно подписывать, запускать, сдвигать с места то, что зависло.`,
    en: `<b>☿ Mercury direct</b>\n\n` +
        `From ${at} Mercury moves forward again.\n\n` +
        `The fog lifts — time to sign, launch and get moving on whatever got stuck.`,
  }[lang];
}

// ── Daily horoscope (turbulent days only) ──────────────────────────────────

/** Upper-case the first letter — themes are written to follow a name. */
function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * No name in the greeting (owner's call, 2026-08-12). `theme` comes from
 * buildDayReading in the same language.
 */
export function dailyHoroscopeMessage(theme: string, topWindow: string | null, lang: NotifLang): string {
  const head = {
    uk: "<b>⚡ Сьогодні — турбулентний день</b>\n\nДоброго ранку! ",
    ru: "<b>⚡ Сегодня — турбулентный день</b>\n\nДоброе утро! ",
    en: "<b>⚡ Today is a turbulent day</b>\n\nGood morning! ",
  }[lang];
  let body = head + capitalise(theme);
  if (topWindow) {
    const luck = { uk: "Вікно удачі", ru: "Окно удачи", en: "Window of luck" }[lang];
    body += `\n\n🍀 ${luck}: <b>${topWindow}</b>`;
  }
  const more = {
    uk: "Повний гороскоп на сьогодні →",
    ru: "Полный гороскоп на сегодня →",
    en: "Today's full horoscope →",
  }[lang];
  return body + `\n\n` + link(lang, "/studio/horoscope", more);
}
