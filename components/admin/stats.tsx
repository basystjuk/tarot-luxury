"use client";

/**
 * Деталі екранів статистики: плитка з числом, смуги й стовпчики в часі.
 * Одна серія — один відтінок (--gold-500 на білому читається для дальтоніків),
 * точні числа завжди є текстом або в таблиці поруч, а не лише в підказці.
 */

import { Children, isValidElement, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { percents, unevenColumns, type StatsSeries, type StatsUnit } from "@/lib/analytics/stats-period";
import { cn } from "@/lib/utils";
import { formatDays, plural } from "./format";
import { Button, Card, buttonVariants } from "./ui";

const fmt = (n: number) => n.toLocaleString("uk-UA");
/** Відсоток для екрана: з `percents`, «—» коли ділити нема на що. */
export const pct = (p: number) => (Number.isNaN(p) ? "—" : `${p}%`);

const Empty = () => <p className="text-sm text-[var(--muted)]">Ще немає даних за цей період.</p>;

/**
 * Картки у дві колонки на широкому екрані — колонки, а не сітка: картки дуже різні за висотою.
 * Проміжки — нижнє поле обгортки, а не відступ картки: відступ на межі колонки браузер
 * відкидає, і підпис під колонками налазив на останню картку. Поле останньої картки й є
 * проміжком до наступного блоку, тож `space-y` батька тут вимкнено (`mb-0`).
 */
export function StatsColumns({ children }: { children: ReactNode }) {
  return (
    <div className="mb-0 gap-6 lg:columns-2">
      {Children.toArray(children).map((child, i) => (
        <div key={isValidElement(child) && child.key != null ? child.key : i} className="break-inside-avoid pb-4 sm:pb-6">
          {child}
        </div>
      ))}
    </div>
  );
}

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

/** Горизонтальні смуги з числом і часткою від `total` (частини одного цілого дають рівно 100%). */
export function StatBars({ rows, total }: { rows: { label: string; value: number }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (max === 0) return <Empty />;
  const shares = percents(rows.map((r) => r.value), total);
  return (
    // Розкладка за шириною картки, а не екрана: у вузькій колонці смуга йде під назвою, а не стискається.
    <ul className="@container space-y-3">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm @md:grid-cols-[11rem_1fr_auto]">
          <span className="leading-snug text-[var(--warm-600)]">{r.label}</span>
          <span className="min-w-20 text-right tabular-nums @md:order-last">
            {fmt(r.value)} <span className="inline-block w-9 text-xs text-[var(--muted)]">{pct(shares[i])}</span>
          </span>
          <span className="col-span-2 h-2.5 rounded-[4px] bg-[var(--sand-100)] @md:col-span-1" aria-hidden>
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

/** Стовпчики в часі для вибраної колонки (`pick`); усі колонки — у підказці. */
export function ColumnChart({ columns, points, pick = 0 }: { columns: string[]; points: ColumnPoint[]; pick?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.values[pick] ?? 0), 0);
  if (max === 0) {
    // «Немає даних» — лише коли нулі всюди: інакше графік суперечив би плиткам і таблиці.
    if (!points.some((p) => p.values.some((v) => v > 0))) return <Empty />;
    return <p className="text-sm text-[var(--muted)]">«{columns[pick]}» за цей період — 0.</p>;
  }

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

  const peak = points.reduce((a, b) => (b.values[pick] > a.values[pick] ? b : a));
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
        aria-label={`${columns[pick]}: найбільше ${fmt(peak.values[pick])}, ${peak.title}. Стрілками можна пройти всі стовпчики, а всі числа є в таблиці нижче.`}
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
              {p.values[pick] > 0 && (
                <span
                  className="min-h-0.5 max-w-6 rounded-t-[4px] bg-[var(--gold-500)]"
                  style={{ height: `${(p.values[pick] / top) * 100}%`, width: points.length > 45 ? "calc(100% - 1px)" : "calc(100% - 2px)" }}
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
                <p key={c} className={cn("flex items-baseline gap-1.5", i === pick ? "text-sm text-[var(--warm-900)]" : "text-[var(--warm-600)]")}>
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

const MONTH = new Intl.DateTimeFormat("uk-UA", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEKDAY = new Intl.DateTimeFormat("uk-UA", { weekday: "short", timeZone: "UTC" });

/** Підписи відрізка часу: під віссю, у підказці та в рядку таблиці. */
const SERIES: Record<StatsUnit, { title: string; first: string; labels: (bucket: string) => { tick: string; title: string; row: string } }> = {
  hour: {
    title: "По годинах",
    first: "Година",
    labels: (h) => ({ tick: `${h}:00`, title: `${h}:00–${h}:59`, row: `${h}:00–${h}:59` }),
  },
  day: {
    title: "По днях",
    first: "Дата",
    labels: (d) => {
      const tick = `${d.slice(8)}.${d.slice(5, 7)}`;
      const weekday = WEEKDAY.format(new Date(`${d}T00:00:00Z`));
      return { tick, title: `${weekday}, ${formatDays(d)}`, row: `${weekday}, ${tick}` };
    },
  },
  month: {
    title: "По місяцях",
    first: "Місяць",
    labels: (m) => {
      const title = MONTH.format(new Date(`${m}-01T00:00:00Z`));
      return { tick: `${m.slice(5)}.${m.slice(0, 4)}`, title, row: title };
    },
  },
};

const ROWS = 7;
/** Скільки рядків таблиці згорнуто: «ще 5 днів». */
const HIDDEN: Record<StatsUnit, [string, string, string]> = {
  hour: ["година", "години", "годин"],
  day: ["день", "дні", "днів"],
  month: ["місяць", "місяці", "місяців"],
};

/** Хто є в кожному рядку, а в «Разом» — один раз: «хто був у різні дні, рахується в кожному з них». */
const REPEATS: Record<StatsUnit, { when: string; each: string }> = {
  hour: { when: "у різні години", each: "в кожній" },
  day: { when: "у різні дні", each: "в кожному" },
  month: { when: "у різні місяці", each: "в кожному" },
};
const names = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} і ${list[list.length - 1]}`);

/**
 * Графік за період і таблиця з тими самими числами. Кнопки над графіком вибирають, яку колонку
 * він показує, і несуть число за весь період — те саме, що в плитці й у рядку «Разом».
 */
export function SeriesCard({ unit, series, description }: { unit: StatsUnit; series: StatsSeries; description: string }) {
  const [all, setAll] = useState(false);
  // Назва, а не номер: в іншого інструмента інші колонки, і тоді графік знову показує головну.
  const [picked, setPicked] = useState<string | null>(null);
  const pick = Math.max(0, picked === null ? 0 : series.columns.indexOf(picked));
  const { title, first, labels } = SERIES[unit];
  const points = series.rows.map((r) => ({ ...labels(r.bucket), values: r.values }));
  // Порожні рядки в таблиці лише заважають: на графіку їх і так видно.
  const filled = points.filter((p) => p.values.some((v) => v > 0));
  const rows = unit === "hour" ? filled : filled.reverse();
  const shown = all ? rows : rows.slice(0, ROWS);
  const uneven = unevenColumns(series).map((i) => `«${series.columns[i]}»`);

  return (
    <Card title={title} description={description}>
      <div role="group" aria-label="Що показати на графіку" className="mb-5 flex flex-wrap gap-1.5">
        {series.columns.map((c, i) => (
          <button
            key={c}
            type="button"
            aria-pressed={i === pick}
            onClick={() => setPicked(c)}
            className={buttonVariants({ variant: i === pick ? "primary" : "secondary", size: "sm" })}
          >
            {c} · <span className="tabular-nums">{fmt(series.totals[i] ?? 0)}</span>
          </button>
        ))}
      </div>
      <ColumnChart columns={series.columns} points={points} pick={pick} />
      {rows.length > 0 && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--sand-200)] text-left text-xs text-[var(--muted)]">
                <th className="py-2 pr-4 font-medium">{first}</th>
                {series.columns.map((c) => (
                  <th key={c} className="py-2 pl-3 text-right font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {shown.map((p) => (
                <tr key={p.title} className="border-b border-[var(--sand-100)] last:border-0">
                  <td className="whitespace-nowrap py-2 pr-4 text-[var(--warm-600)]">{p.row}</td>
                  {p.values.map((v, i) => (
                    <td key={i} className={cn("py-2 pl-3 text-right", i === pick && "font-medium")}>
                      {fmt(v)}
                    </td>
                  ))}
                </tr>
              ))}
              {/* Без цього рядка видимі рядки не дають «Разом», і таблиця ніби сама собі суперечить. */}
              {shown.length < rows.length && (
                <tr>
                  <td colSpan={series.columns.length + 1} className="py-2 text-xs text-[var(--muted)]">
                    Ще {plural(rows.length - shown.length, ...HIDDEN[unit])} не показано; «Разом» — за весь період.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="tabular-nums">
              <tr className="border-t border-[var(--sand-400)]">
                <th scope="row" className="py-2 pr-4 text-left font-medium text-[var(--warm-900)]">
                  Разом
                </th>
                {series.totals.map((v, i) => (
                  <td key={i} className="py-2 pl-3 text-right font-semibold text-[var(--warm-900)]">
                    {fmt(v)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {rows.length > ROWS && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(!all)}>
          {all ? "Згорнути" : `Показати всі (${rows.length})`}
        </Button>
      )}
      {rows.length > 0 && uneven.length > 0 && (
        <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
          {names(uneven)} не додаються: хто був {REPEATS[unit].when}, рахується {REPEATS[unit].each} з них, а в «Разом» — один раз.
        </p>
      )}
    </Card>
  );
}
