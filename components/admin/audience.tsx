"use client";

/**
 * The audience on the admin home page (owner, 2026-12-05, point 8: «у нас є
 * база акаунтів? … скільки зараз їх є? в адмінці має бути база»): accounts,
 * new this week, linked to the bot, confirmed on the channel, blocked, and
 * the latest registrations. Data: /api/admin/users/summary.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch, responseError } from "./admin-fetch";
import { formatDateTime } from "./format";
import { Badge, Card, Notice, Skeleton } from "./ui";

interface Summary {
  total: number;
  newThisWeek: number;
  telegram: number;
  channel: number;
  /** null until migration 0009 */
  blocked: number | null;
  latest: { id: string; name: string | null; created_at: string }[];
}

const fmt = (n: number) => n.toLocaleString("uk-UA");

export function AudienceCard() {
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    adminFetch("/api/admin/users/summary")
      .then(async (r) => {
        if (!r.ok) throw new Error(await responseError(r));
        return (await r.json()) as Summary;
      })
      .then((j) => { if (alive) setData(j); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, []);

  const tiles: { label: string; value: number; hint?: string }[] = data
    ? [
        { label: "Акаунтів", value: data.total },
        { label: "Нових за 7 днів", value: data.newThisWeek },
        { label: "Підключили бота", value: data.telegram },
        { label: "На каналі", value: data.channel, hint: "перевірені в кабінеті" },
      ]
    : [];

  return (
    <Card title="Аудиторія" actions={
      <Link href="/admin/users" className="text-sm text-[var(--gold-600)] hover:underline">Усі користувачі</Link>
    }>
      {error ? (
        <Notice tone="danger">Не вдалося порахувати користувачів ({error}).</Notice>
      ) : !data ? (
        <Skeleton className="h-40" />
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-2.5">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl bg-[var(--cream-100)] p-3">
                <dt className="text-xs leading-snug text-[var(--muted)]">{t.label}</dt>
                <dd className="mt-0.5 text-2xl lining-nums text-[var(--warm-900)]" style={{ fontFamily: "var(--font-cormorant)", fontWeight: 600 }}>
                  {fmt(t.value)}
                </dd>
                {t.hint && <dd className="text-[11px] leading-snug text-[var(--muted)]">{t.hint}</dd>}
              </div>
            ))}
          </dl>

          {data.blocked ? (
            <p className="text-sm"><Badge tone="danger">Заблоковано: {fmt(data.blocked)}</Badge></p>
          ) : null}

          <div>
            <p className="mb-1 text-xs uppercase tracking-wider text-[var(--muted)]">Останні реєстрації</p>
            {data.latest.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Ще ніхто не зареєструвався.</p>
            ) : (
              <ul className="divide-y divide-[var(--sand-100)] text-sm">
                {data.latest.map((u) => (
                  <li key={u.id} className="flex items-baseline justify-between gap-3 py-1.5">
                    <span className="min-w-0 truncate">{u.name || "Без імені"}</span>
                    <span className="shrink-0 text-xs text-[var(--muted)]">{formatDateTime(u.created_at).split(",")[0]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
