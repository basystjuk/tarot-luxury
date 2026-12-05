"use client";

/**
 * Статистика інструментів: той самий екран для кожного (рішення власника 2026-12-04).
 * Що рахує конкретний тул, описано в lib/analytics/tool-stats-specs.ts, дані —
 * агреговані числа з PostHog через /api/admin/tool-stats, без імен і пристроїв.
 */

import { use, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { useAdminContent, useContentKey } from "@/components/admin/content-context";
import { formatDateTime } from "@/components/admin/format";
import { ExcludeBrowser } from "@/components/admin/exclude-browser";
import { PeriodPicker } from "@/components/admin/period-picker";
import { SeriesCard, StatBars, StatTile } from "@/components/admin/stats";
import { Button, Card, Notice, PageHeader, SelectField, Skeleton } from "@/components/admin/ui";
import { lastDays, type StatsRange } from "@/lib/analytics/stats-period";
import type { ToolStats } from "@/lib/analytics/tool-stats";
import { ALL_TOOL_IDS, DEFAULT_TOOLS_ENABLED, TOOL_LABELS, isToolEnabled, toolsOrder, type ToolId } from "@/lib/tools-config";
import { cn } from "@/lib/utils";

type Result = { stats: ToolStats } | { error: string } | { notConfigured: true };

export default function StatsPage({ searchParams }: { searchParams: Promise<{ tool?: string }> }) {
  const asked = use(searchParams).tool;
  const { status: content } = useAdminContent();
  const [enabled] = useContentKey<Partial<Record<ToolId, boolean>>>("tools_enabled", DEFAULT_TOOLS_ENABLED);
  const [storedOrder] = useContentKey<ToolId[]>("tools_order", ALL_TOOL_IDS);
  const order = toolsOrder(storedOrder);
  const isOn = (id: ToolId) => isToolEnabled(id, enabled);
  const tools = [...order.filter(isOn), ...order.filter((id) => !isOn(id))];

  const [picked, setPicked] = useState<ToolId | null>(ALL_TOOL_IDS.find((id) => id === asked) ?? null);
  const tool = picked ?? (content === "loading" ? null : tools[0]);
  const [range, setRange] = useState<StatsRange>(() => lastDays(30));
  const [attempt, setAttempt] = useState(0);
  const request = tool && `tool=${tool}&from=${range.from}&to=${range.to}`;

  const [loaded, setLoaded] = useState<{ request: string; attempt: number; result: Result } | null>(null);
  const loading = !loaded || loaded.request !== request || loaded.attempt !== attempt;

  useEffect(() => {
    if (!request) return;
    const ctrl = new AbortController();
    const load = async (): Promise<Result> => {
      const res = await adminFetch(`/api/admin/tool-stats?${request}${attempt > 0 ? "&fresh=1" : ""}`, { signal: ctrl.signal });
      if (!res.ok) return { error: await responseError(res) };
      const data = (await res.json()) as { configured?: boolean; stats: ToolStats };
      return data.configured === false ? { notConfigured: true } : { stats: data.stats };
    };
    load()
      .catch((e: unknown): Result => ({ error: e instanceof Error ? e.message : String(e) }))
      .then((result) => {
        if (!ctrl.signal.aborted) setLoaded({ request, attempt, result });
      });
    return () => ctrl.abort();
  }, [request, attempt]);

  const pickTool = (id: ToolId) => {
    setPicked(id);
    setAttempt(0);
    window.history.replaceState(null, "", `?tool=${id}`);
  };
  const pickRange = (next: StatsRange) => {
    setRange(next);
    setAttempt(0);
  };

  const result = loaded?.result;
  // Інший період — старі числа лишаються приглушеними; інший інструмент — чужих чисел не показуємо.
  const stats = result && "stats" in result && result.stats.tool === tool ? result.stats : null;

  return (
    <>
      <PageHeader
        title="Статистика інструментів"
        description="Скільки людей користується інструментом і як. Лише кількості, без імен і віку. «Пристрій» — це браузер: той самий телефон у двох браузерах рахується двічі."
        siteHref={tool ? `/uk/studio/${tool}` : undefined}
        actions={
          <Button variant="ghost" size="sm" onClick={() => setAttempt((n) => n + 1)} disabled={loading}>
            <RefreshCw size={16} className={cn(loading && "animate-spin")} aria-hidden /> Оновити
          </Button>
        }
      />

      <ExcludeBrowser onChange={() => setAttempt((n) => n + 1)} />

      <div className="mb-6 grid gap-x-6 gap-y-4 lg:grid-cols-[15rem_1fr]">
        <SelectField
          label="Інструмент"
          value={tool ?? ""}
          onChange={(id) => pickTool(id as ToolId)}
          options={tools.map((id) => ({ value: id, label: isOn(id) ? TOOL_LABELS[id].uk : `${TOOL_LABELS[id].uk} (вимкнено)` }))}
        />
        <PeriodPicker value={range} onChange={pickRange} />
      </div>

      {!loading && result && "notConfigured" in result && (
        <Notice tone="warning" title="Потрібен ключ PostHog для читання статистики">
          <p>
            Події сайт уже збирає. Щоб бачити їх тут, додайте у Vercel (Settings → Environment Variables, Production) дві
            змінні й перезапустіть деплой:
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
            <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
              Спробувати ще раз
            </Button>
          }
        >
          <p className="break-words">{result.error}</p>
        </Notice>
      )}

      {loading && !stats && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {stats && (
        <div className={cn("space-y-4 transition-opacity sm:space-y-6", loading && "opacity-50")} aria-busy={loading}>
          <div>
            <div
              className={cn(
                "grid grid-cols-2 gap-3 *:last:odd:col-span-2 lg:*:last:odd:col-span-1",
                stats.tiles.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4",
              )}
            >
              {stats.tiles.map((t) => (
                <StatTile key={t.label} {...t} />
              ))}
            </div>
            {stats.note && <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">{stats.note}</p>}
          </div>

          <SeriesCard
            unit={stats.unit}
            series={stats.series}
            description={`На графіку — кількість ${stats.of}. «Скористались» і «Відкрили» — скільки пристроїв.`}
          />

          {/* Колонки, а не сітка: картки дуже різні за висотою. */}
          <div className="-mb-4 gap-6 *:mb-4 *:break-inside-avoid sm:-mb-6 sm:*:mb-6 lg:columns-2">
            <Card title={stats.perDevice.title} description="Хто скористався раз, двічі й більше. Відсоток — від усіх, хто скористався.">
              <StatBars rows={stats.perDevice.rows} total={stats.perDevice.total} />
            </Card>
            {stats.actions && (
              <Card title="Що роблять" description={`Відсоток — від кількості ${stats.of}.`}>
                <StatBars rows={stats.actions.rows} total={stats.actions.total} />
              </Card>
            )}
            {stats.sections.map((s) => (
              <Card key={s.title} title={s.title}>
                <div className="space-y-6">
                  {s.groups.map((g, i) => (
                    <StatBars key={i} rows={g.rows} total={g.total} />
                  ))}
                </div>
              </Card>
            ))}
          </div>

          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Оновлено {formatDateTime(stats.generatedAt)} · дані з PostHog кешуються на 5 хвилин, дні рахуються за Києвом. Лише
            живий сайт ellen-soul.com, без тестових переглядів розробки й без браузерів, які ви не рахуєте. Частина відвідувачів із блокувальниками реклами може
            не потрапляти в статистику.
          </p>
        </div>
      )}
    </>
  );
}
