"use client";

/**
 * Період для будь-якої статистики в адмінці: «День», 7 / 30 / 90 днів або
 * скільки завгодно днів із календаря. Стрілки гортають такий самий період
 * назад і вперед. Дні рахуються за Києвом, див. lib/analytics/stats-period.ts.
 */

import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { PERIOD_PRESETS, STATS_SINCE, addDays, daysIn, lastDays, shiftRange, type StatsRange } from "@/lib/analytics/stats-period";
import { studioDayISO } from "@/lib/time/day";
import { cn } from "@/lib/utils";
import { formatDays, plural } from "./format";
import { Button, IconButton, buttonVariants } from "./ui";

const daysLabel = (r: StatsRange) => plural(daysIn(r), "день", "дні", "днів");

export function PeriodPicker({ value, onChange }: { value: StatsRange; onChange: (range: StatsRange) => void }) {
  const [open, setOpen] = useState(false);
  const today = studioDayISO();
  const preset = PERIOD_PRESETS.find((n) => value.to === today && daysIn(value) === n);
  const near = value.from !== value.to ? "" : value.to === today ? "Сьогодні, " : value.to === addDays(today, -1) ? "Вчора, " : "";

  return (
    <div className="space-y-1">
      <div role="group" aria-label="Період" className="flex flex-wrap gap-1.5">
        {PERIOD_PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={preset === n}
            onClick={() => onChange(lastDays(n))}
            className={buttonVariants({ variant: preset === n ? "primary" : "secondary", size: "sm" })}
          >
            {n === 1 ? "День" : `${n} днів`}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={!preset}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={buttonVariants({ variant: preset ? "secondary" : "primary", size: "sm" })}
        >
          <CalendarDays size={16} aria-hidden /> Обрати період
        </button>
      </div>

      <div className="-ml-2 flex items-center">
        <IconButton label="Попередній період" disabled={value.from <= STATS_SINCE} onClick={() => onChange(shiftRange(value, -1))}>
          <ChevronLeft size={18} aria-hidden />
        </IconButton>
        <p className="px-1 text-sm" aria-live="polite">
          {near}
          {formatDays(value.from, value.to)}
          {!preset && value.from !== value.to && <span className="whitespace-nowrap text-[var(--muted)]"> · {daysLabel(value)}</span>}
        </p>
        <IconButton label="Наступний період" disabled={value.to >= today} onClick={() => onChange(shiftRange(value, 1))}>
          <ChevronRight size={18} aria-hidden />
        </IconButton>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[300] bg-[var(--warm-900)]/40 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[301] max-h-[calc(100dvh-1rem)] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl focus:outline-none sm:max-w-2xl sm:p-6">
            <Calendar
              value={value}
              today={today}
              onCancel={() => setOpen(false)}
              onApply={(range) => {
                setOpen(false);
                onChange(range);
              }}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

// ── Календар ──────────────────────────────────────────────────────────────

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];
const MONTH = new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric", timeZone: "UTC" });
const KEY_STEP: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const monthOf = (iso: string) => iso.slice(0, 7);
const shiftMonth = (month: string, n: number) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);

function Calendar({
  value,
  today,
  onApply,
  onCancel,
}: {
  value: StatsRange;
  today: string;
  onApply: (range: StatsRange) => void;
  onCancel: () => void;
}) {
  // Перше натискання обирає день, друге — протилежний край періоду.
  const [range, setRange] = useState(value);
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [month, setMonth] = useState(monthOf(value.to));
  const grid = useRef<HTMLDivElement>(null);

  const to = (day: string): StatsRange => (day < range.from ? { from: day, to: range.from } : { from: range.from, to: day });
  const shown = picking && hover ? to(hover) : range;

  const pick = (day: string) => {
    setRange(picking ? to(day) : { from: day, to: day });
    setPicking(!picking);
    setHover(null);
  };

  const cell = (day: string) => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`);
  const onKeyDown = (e: KeyboardEvent) => {
    const from = (e.target as HTMLElement).dataset.day;
    const step = KEY_STEP[e.key];
    if (!from || !step) return;
    e.preventDefault();
    const day = addDays(from, step);
    if (day > today || day < STATS_SINCE) return;
    // На телефоні видно лише один місяць із двох.
    if (!cell(day)?.offsetParent) flushSync(() => setMonth(monthOf(day)));
    cell(day)?.focus();
    if (picking) setHover(day);
  };

  // Одна зупинка Tab на весь календар, далі — стрілками.
  const tabStop = [range.to, range.from, today].find((d) => monthOf(d) === month) ?? (month === monthOf(STATS_SINCE) ? STATS_SINCE : `${month}-01`);

  return (
    <>
      <Dialog.Title className="text-2xl leading-snug" style={{ fontFamily: "var(--font-cormorant)", fontWeight: 600 }}>
        Обрати період
      </Dialog.Title>
      <Dialog.Description className="mt-1 text-sm text-[var(--muted)]">
        {picking ? "Тепер натисніть останній день. Якщо досить одного, натисніть «Показати»." : "Натисніть перший день, тоді останній."}
      </Dialog.Description>

      <div className="relative mt-4">
        <IconButton
          label="Попередній місяць"
          className="absolute left-0 top-0"
          disabled={month <= monthOf(STATS_SINCE)}
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft size={18} aria-hidden />
        </IconButton>
        <IconButton
          label="Наступний місяць"
          className="absolute right-0 top-0"
          disabled={month >= monthOf(today)}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight size={18} aria-hidden />
        </IconButton>

        <div ref={grid} onKeyDown={onKeyDown} onPointerLeave={() => setHover(null)} className="grid gap-8 sm:grid-cols-2">
          {[shiftMonth(month, -1), month].map((m, i) => {
            const first = new Date(`${m}-01T00:00:00Z`);
            const weekday = (first.getUTCDay() + 6) % 7; // понеділок — 0
            const days = daysIn({ from: `${m}-01`, to: addDays(`${shiftMonth(m, 1)}-01`, -1) });
            return (
              <div key={m} className={i === 0 ? "hidden sm:block" : undefined}>
                <p className="flex h-11 items-center justify-center text-sm font-medium sm:h-9" aria-live="polite">
                  {MONTH.format(first)}
                </p>
                <div className="grid grid-cols-7 gap-y-1">
                  {WEEKDAYS.map((d) => (
                    <span key={d} className="pb-1 text-center text-xs text-[var(--muted)]" aria-hidden>
                      {d}
                    </span>
                  ))}
                  {Array.from({ length: days }, (_, n) => {
                    const day = `${m}-${String(n + 1).padStart(2, "0")}`;
                    const inside = day >= shown.from && day <= shown.to;
                    const edge = day === shown.from || day === shown.to;
                    return (
                      <button
                        key={day}
                        type="button"
                        data-day={day}
                        tabIndex={day === tabStop ? 0 : -1}
                        disabled={day > today || day < STATS_SINCE}
                        aria-label={formatDays(day)}
                        aria-pressed={inside}
                        aria-current={day === today ? "date" : undefined}
                        style={n === 0 ? { gridColumnStart: weekday + 1 } : undefined}
                        onClick={() => pick(day)}
                        onPointerEnter={() => picking && setHover(day)}
                        className={cn(
                          "h-11 text-sm tabular-nums transition-colors disabled:text-[var(--sand-400)]/70 sm:h-10",
                          "focus-visible:relative focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold-400)]",
                          edge ? "bg-[var(--gold-600)] font-medium text-white"
                          : inside ? "bg-[var(--gold-300)]/35"
                          : "rounded-xl enabled:hover:bg-[var(--sand-100)]",
                          day === shown.from && "rounded-l-xl",
                          day === shown.to && "rounded-r-xl",
                          day === today && !edge && "font-semibold text-[var(--gold-600)] underline underline-offset-4",
                        )}
                      >
                        {n + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-[var(--sand-100)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm" aria-live="polite">
          {formatDays(shown.from, shown.to)} <span className="text-[var(--muted)]">· {daysLabel(shown)}</span>
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button variant="secondary" onClick={onCancel}>
            Скасувати
          </Button>
          <Button onClick={() => onApply(range)}>Показати</Button>
        </div>
      </div>
    </>
  );
}
