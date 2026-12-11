"use client";

/**
 * Monthly Moon calendar grid. Rendered as a standalone section below the
 * AI message block so a daily-returning user has a reason to come back —
 * the visual cycle of phases at a glance.
 *
 * Each cell:
 *   - day number (top)
 *   - phase emoji (middle)
 *   - sign glyph (bottom)
 *
 * Highlights: today (ring), full moon (warm tint), new moon (cool tint).
 * Click a cell to jump the main form to that date and recompute.
 *
 * The Moon calculation per cell uses calcMoonPhase at local noon — that
 * removes intra-day sign-boundary flicker (each day shows the dominant
 * sign of the day) and is cheap enough to do client-side for 28–31 cells.
 */

import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TermHint } from "@/components/ui/TermHint";
import { moonHint } from "./_hints";
import { InlineSign } from "@/components/ui/ZodiacSign";

interface CalcResult {
  emoji: string;
  moonSignIdx: number;
  phaseKey: string; // "new" | "full" | ... — we only branch on a couple
  illumination: number;
}

export interface MoonCalendarProps {
  language: string;
  /** Pass the page's calcMoonPhase fn so we share one ephemeris implementation. */
  calc: (year: number, month: number, day: number, hour: number, minute: number, tz: number) => CalcResult;
  /** Localised phase names, e.g. "Повний Місяць". */
  phaseNameOf: (key: string) => string;
  /** Click handler — jumps the main form to that date. */
  onSelectDate: (year: number, month: number, day: number) => void;
}

const WEEKDAYS: Record<string, string[]> = {
  uk: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};

const LOCALE: Record<string, string> = {
  uk: "uk-UA",
  ru: "ru-RU",
  en: "en-US",
};

/** The visitor's date as "y-m-d" (month 0-based), read in the browser only. */
const noUpdates = () => () => {};
function localDayKey(): string {
  const t = new Date();
  return `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}`;
}

export function MoonCalendar({ language, calc, phaseNameOf, onSelectDate }: MoonCalendarProps) {
  const isRu = language === "ru";
  const isEn = language === "en";

  // Today in the visitor's time zone. Null on the server and while hydrating:
  // the server renders in UTC, so the month and the "today" ring picked there
  // could be another day's, and React does not patch attributes on hydration
  // (R4, 2026-12-06). The grid fills in once the browser knows the date.
  const dayKey = useSyncExternalStore(noUpdates, localDayKey, () => null);
  const today = useMemo(() => {
    if (!dayKey) return null;
    const [y, m, d] = dayKey.split("-").map(Number);
    return { y, m, d };
  }, [dayKey]);
  // The month being browsed (m: 0-based); null — today's month.
  const [picked, setPicked] = useState<{ y: number; m: number } | null>(null);
  const view = useMemo(() => picked ?? (today && { y: today.y, m: today.m }), [picked, today]);

  const monthLabel = useMemo(() => {
    if (!view) return isRu ? "Лунный календарь" : isEn ? "Moon calendar" : "Місячний календар";
    const fmt = new Intl.DateTimeFormat(LOCALE[language] || LOCALE.uk, { month: "long", year: "numeric" });
    return fmt.format(new Date(view.y, view.m, 1));
  }, [view, language, isRu, isEn]);

  // Build the 7-column grid for the visible month with Monday-first weeks.
  const cells = useMemo(() => {
    if (!view) return [];
    const firstDay = new Date(view.y, view.m, 1);
    const lastDay  = new Date(view.y, view.m + 1, 0);
    const startWeekday = (firstDay.getDay() + 6) % 7; // 0 = Mon
    const daysInMonth  = lastDay.getDate();

    const out: ({ day: number; data: CalcResult; isToday: boolean } | null)[] = [];
    for (let i = 0; i < startWeekday; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      // Local noon → stable per-day phase without timezone ambiguity.
      const data = calc(view.y, view.m + 1, d, 12, 0, 0);
      const isToday = today?.y === view.y && today.m === view.m && today.d === d;
      out.push({ day: d, data, isToday });
    }
    // Pad to a full final row so the grid stays rectangular.
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [view, today, calc]);

  // Months are browsed from the one on screen.
  const shift = (delta: number) => {
    if (!view) return;
    const t = view.y * 12 + view.m + delta;
    setPicked({ y: Math.floor(t / 12), m: t % 12 });
  };
  const prev = () => shift(-1);
  const next = () => shift(1);
  const goToday = () => setPicked(null);

  const weekdayLabels = WEEKDAYS[language] || WEEKDAYS.uk;
  const navBtn = "w-9 h-9 rounded-full border border-[rgba(196,169,122,0.3)] text-[#7A6A58] hover:bg-[rgba(196,169,122,0.08)] hover:text-[#B8883A] transition-colors flex items-center justify-center";

  return (
    <div className="card-luxury">
      <div className="flex items-center justify-between mb-4 gap-3">
        <button type="button" onClick={prev} className={navBtn} aria-label={isRu ? "Предыдущий" : isEn ? "Previous" : "Попередній"}>
          <ChevronLeft size={18} />
        </button>
        <div className="text-center flex-1 min-w-0">
          <h3
            className="text-xl text-[#1C1512] capitalize"
            style={{ fontFamily: "var(--font-cormorant)", fontWeight: 500 }}
          >
            <TermHint hint={moonHint(language, "calendar")}>
              🗓 {monthLabel}
            </TermHint>
          </h3>
        </div>
        <button type="button" onClick={next} className={navBtn} aria-label={isRu ? "Следующий" : isEn ? "Next" : "Наступний"}>
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-1.5">
        {weekdayLabels.map((w, i) => (
          <div key={i} className="text-center text-[10px] text-[#9A8A78] uppercase tracking-wider py-1">
            {w}
          </div>
        ))}
      </div>

      <div className={`grid grid-cols-7 gap-1 ${view ? "" : "aspect-[7/5]"}`}>
        {cells.map((c, i) => {
          if (c === null) return <div key={i} aria-hidden="true" />;
          const isFull = c.data.phaseKey === "full";
          const isNew  = c.data.phaseKey === "new";
          const title = `${c.day} · ${phaseNameOf(c.data.phaseKey)} · ${c.data.illumination}%`;
          return (
            <button
              key={i}
              type="button"
              title={title}
              onClick={() => { if (view) onSelectDate(view.y, view.m + 1, c.day); }}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center gap-0.5 transition-all border ${
                c.isToday
                  ? "border-[#B8883A] bg-[rgba(212,168,83,0.12)] shadow-sm"
                  : isFull
                  ? "border-[rgba(232,201,138,0.45)] bg-[rgba(232,201,138,0.15)]"
                  : isNew
                  ? "border-[rgba(28,21,18,0.25)] bg-[rgba(28,21,18,0.05)]"
                  : "border-transparent hover:border-[rgba(196,169,122,0.35)] hover:bg-[rgba(196,169,122,0.08)]"
              }`}
            >
              <span className={`text-[10px] leading-none ${c.isToday ? "text-[#B8883A] font-medium" : "text-[#7A6A58]"}`}>
                {c.day}
              </span>
              <span className="text-base sm:text-lg leading-none">{c.data.emoji}</span>
              <span className="text-[9px] text-[#C4A97A] leading-none">
                <InlineSign sign={c.data.moonSignIdx} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between mt-3 gap-2 flex-wrap">
        <p className="text-[10px] text-[#9A8A78] italic">
          {isRu ? "Нажми на дату — получи послание этого дня" : isEn ? "Tap a date for that day's message" : "Натисни на дату — отримай послання цього дня"}
        </p>
        <button
          type="button"
          onClick={goToday}
          className="text-[10px] text-[#B8883A] hover:text-[#9A6E28] underline-offset-2 hover:underline"
        >
          {isRu ? "К сегодняшнему дню" : isEn ? "Today" : "До сьогодні"}
        </button>
      </div>
    </div>
  );
}
