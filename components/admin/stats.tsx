"use client";

/**
 * Деталі екранів статистики: плитка з числом, смуги й стовпчики в часі.
 * Одна серія — один відтінок (--gold-500 на білому читається для дальтоніків),
 * точні числа завжди є текстом або в таблиці поруч, а не лише в підказці.
 */

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

const fmt = (n: number) => n.toLocaleString("uk-UA");
const share = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : "—");

const Empty = () => <p className="text-sm text-[var(--muted)]">Ще немає даних за цей період.</p>;

export function StatTile({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-[var(--sand-200)] bg-white p-3.5 sm:p-4">
      <p className="text-xs leading-snug text-[var(--muted)]">{label}</p>
      <p className="mt-1 text-3xl lining-nums text-[var(--warm-900)]" style={{ fontFamily: "var(--font-cormorant)", fontWeight: 600 }}>
        {fmt(value)}
      </p>
      {hint && <p className="mt-1 text-xs leading-snug text-[var(--muted)]">{hint}</p>}
    </div>
  );
}

/** Горизонтальні смуги з числом і часткою від `total`. */
export function StatBars({ rows, total }: { rows: { label: string; value: number }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (max === 0) return <Empty />;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[11rem_1fr_auto]">
          <span className="leading-snug text-[var(--warm-600)]">{r.label}</span>
          <span className="min-w-20 text-right tabular-nums sm:order-last">
            {fmt(r.value)} <span className="inline-block w-9 text-xs text-[var(--muted)]">{share(r.value, total)}</span>
          </span>
          <span className="col-span-2 h-2.5 rounded-[4px] bg-[var(--sand-100)] sm:col-span-1" aria-hidden>
            {r.value > 0 && (
              <span className="block h-full min-w-1 rounded-[4px] bg-[var(--gold-500)]" style={{ width: `${(r.value / max) * 100}%` }} />
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Крок шкали 1, 2, 5, 10, 20, 50…: не більше чотирьох ліній над нулем. */
function ticksFor(max: number): number[] {
  let step = 1;
  while (max / step > 4) step *= String(step).startsWith("2") ? 2.5 : 2;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export interface ColumnPoint {
  /** Підпис під віссю: "28.11", "14:00". */
  tick: string;
  /** Повна назва в підказці: "28 листопада". */
  title: string;
  values: number[];
}

/** Стовпчики в часі для першої колонки; решта колонок — у підказці. */
export function ColumnChart({ columns, points }: { columns: string[]; points: ColumnPoint[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.values[0]), 0);
  if (max === 0) return <Empty />;

  const ticks = ticksFor(max);
  const top = ticks[ticks.length - 1];
  const slot = 100 / points.length;
  // Чотири підписи під віссю (до восьми стовпчиків — усі): на телефоні більше не стане.
  const every = points.length <= 8 ? 1 : Math.ceil(points.length / 4);
  const active = at === null ? null : points[at];
  const center = at === null ? 0 : (at + 0.5) * slot;

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * points.length);
    setAt(Math.min(points.length - 1, Math.max(0, i)));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setAt(null);
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((i) => (i === null ? points.length - 1 : Math.min(points.length - 1, Math.max(0, i + step))));
  };

  const peak = points.reduce((a, b) => (b.values[0] > a.values[0] ? b : a));
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 text-xs text-[var(--muted)]">
      <div className="relative h-44 min-w-5 tabular-nums sm:h-52" aria-hidden>
        <span className="invisible">{fmt(top)}</span>
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(t / top) * 100}%` }}>
            {fmt(t)}
          </span>
        ))}
      </div>

      <div
        role="group"
        tabIndex={0}
        aria-label={`${columns[0]}: найбільше ${fmt(peak.values[0])}, ${peak.title}. Стрілками можна пройти всі стовпчики, а всі числа є в таблиці нижче.`}
        className="relative h-44 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-400)] sm:h-52"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={onKeyDown}
      >
        {ticks.map((t) => (
          <span
            key={t}
            className={cn("absolute inset-x-0 h-px", t === 0 ? "bg-[var(--sand-400)]" : "bg-[var(--sand-100)]")}
            style={{ bottom: `${(t / top) * 100}%` }}
            aria-hidden
          />
        ))}
        {at !== null && <span className="absolute inset-y-0 bg-[var(--sand-100)]/70" style={{ left: `${at * slot}%`, width: `${slot}%` }} aria-hidden />}
        <div className="absolute inset-0 flex items-end" aria-hidden>
          {points.map((p, i) => (
            <span key={i} className="flex h-full flex-1 items-end justify-center">
              {p.values[0] > 0 && (
                <span
                  className="min-h-0.5 max-w-6 rounded-t-[4px] bg-[var(--gold-500)]"
                  style={{ height: `${(p.values[0] / top) * 100}%`, width: points.length > 45 ? "calc(100% - 1px)" : "calc(100% - 2px)" }}
                />
              )}
            </span>
          ))}
        </div>

        <div aria-live="polite">
          {active && (
            <div
              className="pointer-events-none absolute -top-2 z-10 w-max max-w-[13rem] rounded-xl border border-[var(--sand-200)] bg-white px-3 py-2 shadow-lg"
              style={{ left: `${center}%`, transform: `translateX(${center < 25 ? "-10%" : center > 75 ? "-90%" : "-50%"})` }}
            >
              <p className="mb-1 text-[var(--muted)]">{active.title}</p>
              {columns.map((c, i) => (
                <p key={c} className={cn("flex items-baseline gap-1.5", i === 0 ? "text-sm text-[var(--warm-900)]" : "text-[var(--warm-600)]")}>
                  <span className="font-semibold tabular-nums">{fmt(active.values[i])}</span> {c}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>

      <span aria-hidden />
      <div className="relative mt-2 h-4 tabular-nums" aria-hidden>
        {points.map((p, i) =>
          i % every === 0 ? (
            <span
              key={i}
              className={cn("absolute whitespace-nowrap", points.length <= 14 || i > 0 ? "-translate-x-1/2" : "")}
              style={{ left: `${(points.length <= 14 || i > 0 ? i + 0.5 : 0) * slot}%` }}
            >
              {p.tick}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
