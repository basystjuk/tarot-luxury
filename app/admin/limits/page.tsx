"use client";

/**
 * «Ліміти сервісів»: що дозволяють тарифи сервісів сайту і скільки вже витрачено.
 * Знімок збирає сервер щодня і після кожного деплою (lib/limits/), тут — лише показ.
 */

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { adminFetch, responseError } from "@/components/admin/admin-fetch";
import { formatAgo, formatDateTime, formatDays, plural } from "@/components/admin/format";
import { Badge, Button, buttonVariants, Card, Notice, PageHeader, Skeleton, useToast } from "@/components/admin/ui";
import type { LimitLevel, LimitRow, LimitsSnapshot, LimitsTrigger, ServiceLimits } from "@/lib/limits/types";
import { cn } from "@/lib/utils";

const TRIGGER: Record<LimitsTrigger, string> = {
  daily: "щоденне оновлення",
  deploy: "після деплою",
  manual: "оновлено вручну",
};

const LEVEL_BADGE: Partial<Record<LimitLevel, { tone: "success" | "gold" | "danger" | "muted"; text: string }>> = {
  ok: { tone: "success", text: "У нормі" },
  warn: { tone: "gold", text: "Понад 70%" },
  danger: { tone: "danger", text: "Майже вичерпано" },
  unknown: { tone: "muted", text: "Невідомо" },
};

const BAR: Partial<Record<LimitLevel, string>> = {
  ok: "bg-[var(--success)]",
  warn: "bg-[var(--gold-500)]",
  danger: "bg-[var(--danger)]",
};

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; snapshot: LimitsSnapshot | null };

export default function LimitsPage() {
  const toast = useToast();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (method: "GET" | "POST") => {
    const r = await adminFetch("/api/admin/service-limits", { method });
    if (!r.ok) throw new Error(await responseError(r));
    return (await r.json()) as { snapshot: LimitsSnapshot | null; saved?: boolean };
  }, []);

  useEffect(() => {
    load("GET")
      .then((j) => setState({ kind: "ready", snapshot: j.snapshot }))
      .catch((e) => setState({ kind: "error", message: e instanceof Error ? e.message : String(e) }));
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const j = await load("POST");
      setState({ kind: "ready", snapshot: j.snapshot });
      toast(
        j.saved === false
          ? { tone: "danger", title: "Оновлено, але не збережено", description: "Наступне відкриття покаже попередній знімок." }
          : { title: "Ліміти оновлено" },
      );
    } catch (e) {
      toast({ tone: "danger", title: "Не вдалося оновити", description: e instanceof Error ? e.message : String(e) });
    }
    setRefreshing(false);
  };

  const snapshot = state.kind === "ready" ? state.snapshot : null;

  return (
    <>
      <PageHeader
        title="Ліміти сервісів"
        description="Скільки дозволяють тарифи сервісів, на яких працює сайт, і скільки вже використано. Таблиця оновлюється сама щодня і після кожного деплою."
        actions={
          <Button size="sm" variant="secondary" onClick={refresh} loading={refreshing} disabled={state.kind === "loading"}>
            {!refreshing && <RefreshCw size={14} aria-hidden />} Оновити зараз
          </Button>
        }
      />

      {state.kind === "loading" ? (
        <div className="space-y-4">
          <Skeleton className="h-16" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : state.kind === "error" ? (
        <Notice tone="danger" title="Ліміти не завантажились">{state.message}</Notice>
      ) : !snapshot ? (
        <Notice tone="warning" title="Ще немає жодного знімка">Натисніть «Оновити зараз».</Notice>
      ) : (
        <Snapshot snapshot={snapshot} />
      )}
    </>
  );
}

function Snapshot({ snapshot }: { snapshot: LimitsSnapshot }) {
  const rows = snapshot.services.flatMap((s) => s.rows.map((r) => ({ service: s, row: r })));
  const danger = rows.filter((x) => x.row.level === "danger");
  const warn = rows.filter((x) => x.row.level === "warn");
  const failed = snapshot.services.filter((s) => s.state === "error");
  const measuredCount = rows.filter((x) => x.row.used !== undefined).length;

  return (
    <div className="space-y-5">
      <p className="text-sm text-[var(--muted)]">
        Оновлено <span className="font-medium text-[var(--warm-900)]">{formatAgo(snapshot.generatedAt)}</span>
        {" "}({formatDateTime(snapshot.generatedAt)}, {TRIGGER[snapshot.trigger]}
        {snapshot.trigger === "deploy" && snapshot.commit ? ` ${snapshot.commit}` : ""}). Виміряно наживо:{" "}
        {plural(measuredCount, "показник", "показники", "показників")}; решта — ліміти тарифів, звірені з сайтами сервісів{" "}
        {formatDays(snapshot.catalogCheckedAt)}
      </p>

      {danger.length > 0 && (
        <Notice tone="danger" title="Майже вичерпано">
          <AlertList items={danger} />
        </Notice>
      )}
      {warn.length > 0 && (
        <Notice tone="warning" title="Використано понад 70%">
          <AlertList items={warn} />
        </Notice>
      )}
      {failed.length > 0 && (
        <Notice tone="warning" title="Не вдалося перевірити">
          <ul className="space-y-0.5">
            {failed.map((s) => (
              <li key={s.id}>
                <span className="font-medium">{s.name}</span>: {s.error}
              </li>
            ))}
          </ul>
        </Notice>
      )}
      {danger.length === 0 && warn.length === 0 && failed.length === 0 && (
        <Notice tone="success" title="Усе в межах лімітів">Жоден виміряний показник не перевищив 70%.</Notice>
      )}

      {snapshot.services.map((s) => (
        <ServiceCard key={s.id} service={s} />
      ))}
    </div>
  );
}

function AlertList({ items }: { items: { service: ServiceLimits; row: LimitRow }[] }) {
  return (
    <ul className="space-y-0.5">
      {items.map(({ service, row }) => (
        <li key={row.id}>
          <span className="font-medium">{service.name}</span> — {row.name}: {row.usedText} з {row.limit}
          {row.used !== undefined && row.max ? ` (${percent(row.used, row.max)})` : ""}
        </li>
      ))}
    </ul>
  );
}

function percent(used: number, max: number): string {
  const p = (used / max) * 100;
  if (p > 0 && p < 1) return "<1%";
  return `${Math.round(p)}%`;
}

function ServiceCard({ service }: { service: ServiceLimits }) {
  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          {service.name}
          {service.plan !== "—" && <Badge tone="neutral">{service.plan}</Badge>}
          {service.state === "off" && <Badge tone="muted">Не підключено</Badge>}
        </span>
      }
      description={service.role}
      actions={
        service.link && (
          <a
            href={service.link.href}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            {service.link.label} <ArrowUpRight size={14} aria-hidden />
          </a>
        )
      }
      className={service.state === "off" ? "opacity-80" : undefined}
    >
      {service.state === "off" ? (
        <p className="text-sm text-[var(--muted)]">{service.error}</p>
      ) : service.state === "error" ? (
        <Notice tone="warning" title="Цього разу не перевірився">{service.error}</Notice>
      ) : (
        <div>
          <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)] gap-4 border-b border-[var(--sand-200)] pb-2 text-xs uppercase tracking-[0.12em] text-[var(--sand-400)] sm:grid">
            <span>Що обмежено</span>
            <span>Ліміт</span>
            <span>Використано</span>
          </div>
          <ul className="divide-y divide-[var(--sand-100)]">
            {service.rows.map((row) => (
              <LimitLine key={row.id} row={row} />
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function LimitLine({ row }: { row: LimitRow }) {
  const badge = LEVEL_BADGE[row.level];
  const hasBar = row.used !== undefined && row.max !== undefined && row.max > 0;
  const width = hasBar ? Math.min(100, Math.max(2, (row.used! / row.max!) * 100)) : 0;
  return (
    <li className="grid gap-1.5 py-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)] sm:gap-4">
      <div className="min-w-0">
        <p className="text-sm font-medium break-words">{row.name}</p>
        {row.note && <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{row.note}</p>}
      </div>
      <p className="text-sm break-words">
        <span className="text-[var(--muted)] sm:hidden">Ліміт: </span>
        {row.limit}
      </p>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p className={cn("text-sm break-words", !hasBar && "text-[var(--muted)]")}>
            <span className="text-[var(--muted)] sm:hidden">Використано: </span>
            {row.usedText}
            {hasBar && <span className="text-[var(--muted)]"> · {percent(row.used!, row.max!)}</span>}
          </p>
          {badge && <Badge tone={badge.tone}>{badge.text}</Badge>}
        </div>
        {hasBar && (
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--sand-100)]"
            role="img"
            aria-label={`Використано ${percent(row.used!, row.max!)}`}
          >
            <div className={cn("h-full rounded-full", BAR[row.level] ?? "bg-[var(--sand-400)]")} style={{ width: `${width}%` }} />
          </div>
        )}
      </div>
    </li>
  );
}
