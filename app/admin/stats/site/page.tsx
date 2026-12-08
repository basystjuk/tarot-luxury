"use client";

/**
 * Статистика → «Відвідування сайту»: увесь сайт або одна сторінка (запит власника 2026-12-05).
 * Агреговані числа з PostHog через /api/admin/site-stats, див. lib/analytics/site-stats.ts.
 * Шапка, «Оновити» й період — спільні для розділу (components/admin/stats-section.tsx).
 */

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, X } from "lucide-react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { formatDateTime } from "@/components/admin/format";
import { PeriodPicker } from "@/components/admin/period-picker";
import { SeriesCard, StatBars, StatTile, pct } from "@/components/admin/stats";
import { useStatsSection, useStatsTab } from "@/components/admin/stats-section";
import { Button, Card, Notice, SelectField, Skeleton } from "@/components/admin/ui";
import { pageLabel, parsePage } from "@/lib/analytics/site-pages";
import type { PageRow, SiteStats } from "@/lib/analytics/site-stats";
import { percents } from "@/lib/analytics/stats-period";
import { ALL_TOOL_IDS } from "@/lib/tools-config";
import { cn } from "@/lib/utils";
import { scrollMotion } from "@/lib/motion";

type Result = { stats: SiteStats } | { error: string } | { notConfigured: true };

const ALL = "";
const PAGE_ROWS = 15;
const fmt = (n: number) => n.toLocaleString("uk-UA");

/** Інструмент, чия це сторінка (/studio/<id>), — для переходу на його статистику. */
const toolOf = (page: string | null) => ALL_TOOL_IDS.find((id) => page === `/studio/${id}`) ?? null;

export default function SiteStatsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const asked = parsePage(use(searchParams).page ?? null);
  const [page, setPage] = useState<string | null>(asked);
  const { range, setRange, attempt, refresh, restart } = useStatsSection();
  const request = `from=${range.from}&to=${range.to}${page ? `&page=${encodeURIComponent(page)}` : ""}`;

  const [loaded, setLoaded] = useState<{ request: string; attempt: number; result: Result } | null>(null);
  const loading = !loaded || loaded.request !== request || loaded.attempt !== attempt;

  useEffect(() => {
    const ctrl = new AbortController();
    const load = async (): Promise<Result> => {
      const res = await adminFetch(`/api/admin/site-stats?${request}${attempt > 0 ? "&fresh=1" : ""}`, { signal: ctrl.signal });
      if (!res.ok) return { error: await responseError(res) };
      const data = (await res.json()) as { configured?: boolean; stats: SiteStats };
      return data.configured === false ? { notConfigured: true } : { stats: data.stats };
    };
    load()
      .catch((e: unknown): Result => ({ error: e instanceof Error ? e.message : String(e) }))
      .then((result) => {
        if (!ctrl.signal.aborted) setLoaded({ request, attempt, result });
      });
    return () => ctrl.abort();
  }, [request, attempt]);

  useStatsTab("site", {
    busy: loading,
    siteHref: page ? `/uk${page === "/" ? "" : page}` : undefined,
    href: page ? `/admin/stats/site?page=${encodeURIComponent(page)}` : undefined,
  });

  const pickPage = (next: string | null) => {
    setPage(next);
    restart();
    window.history.replaceState(null, "", next ? `?page=${encodeURIComponent(next)}` : window.location.pathname);
    window.scrollTo({ top: 0, behavior: scrollMotion() });
  };

  const result = loaded?.result;
  // Інший період — старі числа лишаються приглушеними; інша сторінка — чужих чисел не показуємо.
  const stats = result && "stats" in result && result.stats.page === page ? result.stats : null;
  // Список сторінок не залежить від вибраної, тож лишаємо останній відомий.
  const lastPages = result && "stats" in result ? result.stats.pages : [];
  const options = [
    { value: ALL, label: "Увесь сайт" },
    ...(page && !lastPages.some((p) => p.path === page) ? [{ value: page, label: pageLabel(page) }] : []),
    ...lastPages.map((p) => ({ value: p.path, label: `${p.label} · ${fmt(p.views)}` })),
  ];

  const tool = toolOf(page);

  return (
    <>
      <div className="mb-6 grid gap-x-6 gap-y-4 lg:grid-cols-[18rem_1fr]">
        <SelectField
          label="Сторінка"
          value={page ?? ALL}
          onChange={(v) => pickPage(v === ALL ? null : v)}
          options={options}
          hint="Число після назви — перегляди за період."
        />
        <PeriodPicker value={range} onChange={setRange} />
      </div>

      {page && (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-[var(--muted)]">Показано лише сторінку</span>
          <span className="font-medium text-[var(--warm-900)]">{pageLabel(page)}</span>
          <code className="text-xs text-[var(--muted)]">{page}</code>
          <Button variant="ghost" size="sm" onClick={() => pickPage(null)}>
            <X size={14} aria-hidden /> Увесь сайт
          </Button>
          {tool && (
            <Link
              href={`/admin/stats/tools?tool=${tool}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[var(--warm-600)] underline-offset-2 hover:text-[var(--warm-900)] hover:underline sm:min-h-8"
            >
              <BarChart3 size={14} aria-hidden /> Статистика інструмента
            </Link>
          )}
        </div>
      )}

      {!loading && result && "notConfigured" in result && (
        <Notice tone="warning" title="Потрібен ключ PostHog для читання статистики">
          <p>
            Перегляди сторінок сайт уже збирає. Щоб бачити їх тут, додайте у Vercel (Settings → Environment Variables,
            Production) дві змінні й перезапустіть деплой:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <code>POSTHOG_PERSONAL_API_KEY</code> — PostHog → Settings → Personal API keys → новий ключ із правом{" "}
              <code>query:read</code> для цього проєкту.
            </li>
            <li>
              <code>POSTHOG_PROJECT_ID</code> — номер проєкту (PostHog → Settings → Project, поле «Project ID»).
            </li>
          </ul>
        </Notice>
      )}

      {!loading && result && "error" in result && (
        <Notice
          tone="danger"
          title="Не вдалося отримати статистику"
          action={
            <Button variant="secondary" size="sm" onClick={refresh}>
              Спробувати ще раз
            </Button>
          }
        >
          <p className="break-words">{result.error}</p>
        </Notice>
      )}

      {loading && !stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {stats && (
        <div className={cn("space-y-4 transition-opacity sm:space-y-6", loading && "opacity-50")} aria-busy={loading}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.tiles.map((t) => (
              <StatTile key={t.label} {...t} />
            ))}
          </div>

          <SeriesCard
            unit={stats.unit}
            series={stats.series}
            description="Кнопки вибирають, що показати на графіку; число на кнопці — за весь період, як у плитках. «Відвідувачі» — скільки різних браузерів, «Візити» — скільки разів заходили (новий візит — після 30 хвилин без дій)."
          />

          <Pages pages={stats.pages} current={page} onPick={pickPage} />

          {/* Колонки, а не сітка: картки дуже різні за висотою. */}
          <div className="-mb-4 gap-6 *:mb-4 *:break-inside-avoid sm:-mb-6 sm:*:mb-6 lg:columns-2">
            <Card
              title="Звідки приходять"
              description={
                `${page ? "Звідки почався візит на цю сторінку." : "Звідки почався візит."} «Напряму» — закладка, введена адреса або посилання із застосунку, який не повідомляє, звідки перехід. Відсоток — від візитів.`
              }
            >
              <StatBars rows={stats.sources.rows} total={stats.sources.total} />
            </Card>
            {stats.sections.map((s) => (
              <Card key={s.title} title={s.title} description={s.description}>
                <StatBars rows={s.rows} total={s.total} />
              </Card>
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Оновлено {formatDateTime(stats.generatedAt)} · дані з PostHog кешуються на 5 хвилин, дні рахуються за Києвом. Лише
            живий сайт ellen-soul.com, без тестових переглядів розробки, без адмінки й без браузерів, які ви не рахуєте. Сторінки рахуються разом для всіх мов
            (/uk/faq, /ru/faq і /en/faq — одна сторінка). Частина відвідувачів із блокувальниками реклами може не потрапляти в
            статистику.
          </p>
        </div>
      )}
    </>
  );
}

/** Усі сторінки за період; рядок звужує екран до цієї сторінки. */
function Pages({ pages, current, onPick }: { pages: PageRow[]; current: string | null; onPick: (path: string) => void }) {
  const [all, setAll] = useState(false);
  const total = pages.reduce((t, p) => t + p.views, 0);
  // Від усіх сторінок, тож у повному списку разом рівно 100%.
  const shares = percents(pages.map((p) => p.views), total);
  const shown = all ? pages : pages.slice(0, PAGE_ROWS);

  return (
    <Card title="Сторінки" description="Усі сторінки за період, від найпопулярнішої. Натисніть на сторінку, щоб побачити лише її.">
      {pages.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Ще немає даних за цей період.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--sand-200)] text-left text-xs text-[var(--muted)]">
                <th className="py-2 pr-4 font-medium">Сторінка</th>
                <th className="py-2 pl-3 text-right font-medium">Перегляди</th>
                <th className="py-2 pl-3 text-right font-medium">Відвідувачі</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {shown.map((p, i) => (
                <tr
                  key={p.path}
                  className={cn("border-b border-[var(--sand-100)] last:border-0", p.path === current && "bg-[var(--sand-100)]")}
                >
                  <td className="py-1 pr-4">
                    <button
                      type="button"
                      onClick={() => onPick(p.path)}
                      aria-current={p.path === current ? "true" : undefined}
                      className="-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left hover:bg-[var(--sand-100)] focus-visible:outline-2 focus-visible:outline-[var(--gold-400)]"
                    >
                      <span className="block leading-snug text-[var(--warm-900)]">{p.label}</span>
                      {p.label !== p.path && <span className="block text-xs text-[var(--muted)]">{p.path}</span>}
                    </button>
                  </td>
                  <td className="py-2 pl-3 text-right align-middle">
                    <span className="font-medium">{fmt(p.views)}</span>{" "}
                    <span className="inline-block w-9 text-xs text-[var(--muted)]">{pct(shares[i])}</span>
                  </td>
                  <td className="py-2 pl-3 text-right align-middle">{fmt(p.visitors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages.length > PAGE_ROWS && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(!all)}>
          {all ? "Згорнути" : `Показати всі (${pages.length})`}
        </Button>
      )}
    </Card>
  );
}
