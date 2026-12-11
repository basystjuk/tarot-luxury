"use client";

/**
 * Розділ «Статистика» (рішення власника 2026-12-07): відвідування сайту й інструменти
 * в одному місці, з однією шапкою, «Не рахувати цей браузер» і спільним періодом —
 * перейшли на іншу вкладку, а період той самий.
 *
 * Нова вкладка = рядок у STATS_TABS + сторінка app/admin/stats/<id>/page.tsx, яка бере
 * період і «Оновити» з useStatsSection() і повідомляє про себе через useStatsTab().
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { BarChart3, ChartLine, Inbox, RefreshCw } from "lucide-react";
import { DEFAULT_PERIOD_DAYS, lastDays, type StatsRange } from "@/lib/analytics/stats-period";
import { cn } from "@/lib/utils";
import { ExcludeBrowser } from "./exclude-browser";
import { Button, PageHeader, SectionTabs } from "./ui";

export const STATS_TABS = [
  { id: "site", href: "/admin/stats/site", label: "Відвідування сайту", icon: ChartLine },
  { id: "tools", href: "/admin/stats/tools", label: "Інструменти", icon: BarChart3 },
  { id: "leads", href: "/admin/stats/leads", label: "Заявки", icon: Inbox },
] as const;

export type StatsTabId = (typeof STATS_TABS)[number]["id"];

/** Що вкладка каже розділу про себе. */
export interface StatsTabInfo {
  /** Числа вантажаться: «Оновити» крутиться й не натискається. */
  busy: boolean;
  /** Сторінка сайту, яку вона зараз показує («Переглянути на сайті»). */
  siteHref?: string;
  /** Її адреса з вибраним (інструмент, сторінка): вкладка відкриється там само. */
  href?: string;
}

interface StatsSectionValue {
  range: StatsRange;
  /** Інший період; кеш знову годиться. */
  setRange: (range: StatsRange) => void;
  /** Більше нуля — натиснули «Оновити»: свіжі числа, повз 5-хвилинний кеш сервера. */
  attempt: number;
  /** «Оновити» / «Спробувати ще раз». */
  refresh: () => void;
  /** Нове питання (інший інструмент чи сторінка): кеш знову годиться. */
  restart: () => void;
  report: (id: StatsTabId, info: StatsTabInfo) => void;
}

const StatsSectionContext = createContext<StatsSectionValue | null>(null);

export function useStatsSection(): StatsSectionValue {
  const value = useContext(StatsSectionContext);
  if (!value) throw new Error("useStatsSection: лише всередині розділу «Статистика»");
  return value;
}

/** Вкладка повідомляє розділу, чи вантажить, що показує і де відкриватись наступного разу. */
export function useStatsTab(id: StatsTabId, { busy, siteHref, href }: StatsTabInfo): void {
  const { report } = useStatsSection();
  useEffect(() => {
    report(id, { busy, siteHref, href });
  }, [report, id, busy, siteHref, href]);
}

export function StatsSection({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  const current = STATS_TABS.find((t) => t.id === segment)?.id ?? null;

  const [range, setRangeState] = useState<StatsRange>(() => lastDays(DEFAULT_PERIOD_DAYS));
  const [attempt, setAttempt] = useState(0);
  const [tabs, setTabs] = useState<Partial<Record<StatsTabId, StatsTabInfo>>>({});

  const setRange = useCallback((next: StatsRange) => {
    setRangeState(next);
    setAttempt(0);
  }, []);
  const restart = useCallback(() => setAttempt(0), []);
  const refresh = useCallback(() => setAttempt((n) => n + 1), []);
  const report = useCallback((id: StatsTabId, info: StatsTabInfo) => {
    setTabs((prev) => {
      const old = prev[id];
      if (old && old.busy === info.busy && old.siteHref === info.siteHref && old.href === info.href) return prev;
      return { ...prev, [id]: info };
    });
  }, []);

  const value = useMemo(() => ({ range, setRange, attempt, refresh, restart, report }), [range, setRange, attempt, refresh, restart, report]);
  const here = current ? tabs[current] : undefined;
  const busy = here?.busy ?? true;

  return (
    <StatsSectionContext.Provider value={value}>
      <PageHeader
        title="Статистика"
        description="Хто заходить на сайт, як користуються інструментами й скільки пишуть Еллен. Лише кількості, без імен і точного віку. «Відвідувач» і «пристрій» — це браузер: той самий телефон у двох браузерах рахується двічі."
        siteHref={here?.siteHref}
        actions={
          <Button variant="ghost" size="sm" onClick={refresh} disabled={busy}>
            <RefreshCw size={16} className={cn(busy && "animate-spin")} aria-hidden /> Оновити
          </Button>
        }
      />
      <SectionTabs
        label="Розділи статистики"
        current={current}
        tabs={STATS_TABS.map((t) => ({ ...t, href: tabs[t.id]?.href ?? t.href }))}
      />
      <ExcludeBrowser onChange={refresh} />
      {children}
    </StatsSectionContext.Provider>
  );
}
