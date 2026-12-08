"use client";

/**
 * Статистика → «Заявки»: скільки людей пишуть Еллен через сайт (BACKLOG S11, запит власника 2026-12-08).
 * Агреговані числа з PostHog через /api/admin/lead-stats, див. lib/analytics/lead-stats.ts.
 * Шапка, «Оновити» й період — спільні для розділу (components/admin/stats-section.tsx).
 */

import { useEffect, useState } from "react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { formatDateTime } from "@/components/admin/format";
import { PeriodPicker } from "@/components/admin/period-picker";
import { SeriesCard, StatBars, StatTile, StatsColumns } from "@/components/admin/stats";
import { useStatsSection, useStatsTab } from "@/components/admin/stats-section";
import { Button, Card, Notice, Skeleton } from "@/components/admin/ui";
import type { LeadStats } from "@/lib/analytics/lead-stats";
import { cn } from "@/lib/utils";

type Result = { stats: LeadStats } | { error: string } | { notConfigured: true };

export default function LeadStatsPage() {
  const { range, setRange, attempt, refresh } = useStatsSection();
  const request = `from=${range.from}&to=${range.to}`;

  const [loaded, setLoaded] = useState<{ request: string; attempt: number; result: Result } | null>(null);
  const loading = !loaded || loaded.request !== request || loaded.attempt !== attempt;

  useEffect(() => {
    const ctrl = new AbortController();
    const load = async (): Promise<Result> => {
      const res = await adminFetch(`/api/admin/lead-stats?${request}${attempt > 0 ? "&fresh=1" : ""}`, { signal: ctrl.signal });
      if (!res.ok) return { error: await responseError(res) };
      const data = (await res.json()) as { configured?: boolean; stats: LeadStats };
      return data.configured === false ? { notConfigured: true } : { stats: data.stats };
    };
    load()
      .catch((e: unknown): Result => ({ error: e instanceof Error ? e.message : String(e) }))
      .then((result) => {
        if (!ctrl.signal.aborted) setLoaded({ request, attempt, result });
      });
    return () => ctrl.abort();
  }, [request, attempt]);

  useStatsTab("leads", { busy: loading, siteHref: "/uk/contacts" });

  const result = loaded?.result;
  const stats = result && "stats" in result ? result.stats : null;

  return (
    <>
      <div className="mb-6">
        <PeriodPicker value={range} onChange={setRange} />
      </div>

      {!loading && result && "notConfigured" in result && (
        <Notice tone="warning" title="Потрібен ключ PostHog для читання статистики">
          <p>
            Заявки сайт уже рахує. Щоб бачити їх тут, потрібні змінні <code>POSTHOG_PERSONAL_API_KEY</code> і{" "}
            <code>POSTHOG_PROJECT_ID</code> у Vercel — ті самі, що для «Відвідування сайту».
          </p>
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
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {stats && (
        <div className={cn("space-y-4 transition-opacity sm:space-y-6", loading && "opacity-50")} aria-busy={loading}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {stats.tiles.map((t) => (
              <StatTile key={t.label} {...t} />
            ))}
          </div>

          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Тут лише те, що сталося на сайті: заявки з форми запису, які дійшли до Еллен, і натискання на її Telegram,
            WhatsApp чи Instagram у блоці «Швидкий звʼязок» (сторінка «Контакти» і вікно на сторінці «Питання та
            відповіді») або під формою, яка не відправилась. Чи людина справді написала після переходу, і повідомлення,
            надіслані Еллен напряму, сайт не бачить. Рахуємо з грудня 2026: раніше сайт заявок не записував.
          </p>

          <SeriesCard
            unit={stats.unit}
            series={stats.series}
            description="Кнопки вибирають, що показати на графіку; число на кнопці — за весь період, як у плитках. «Відвідувачів» — скільки різних браузерів, решта — скільки разів."
          />

          <StatsColumns>
            {stats.sections.map((s) => (
              <Card key={s.title} title={s.title} description={s.description}>
                <StatBars rows={s.rows} total={s.total} />
              </Card>
            ))}
          </StatsColumns>

          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Оновлено {formatDateTime(stats.generatedAt)} · дані з PostHog кешуються на 5 хвилин, дні рахуються за Києвом. Лише
            живий сайт ellen-soul.com, без тестових переглядів розробки, без адмінки й без браузерів, які ви не рахуєте. Без імен,
            контактів і текстів заявок — лише кількості. Частина відвідувачів із блокувальниками реклами може не потрапляти в
            статистику.
          </p>
        </div>
      )}
    </>
  );
}
