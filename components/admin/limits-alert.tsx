"use client";

/**
 * Головний екран адмінки: червоне попередження, коли якийсь ліміт сервісу
 * використано на 90 % і більше. Читає останній знімок без перезбирання
 * (?cached=1), тож головний екран не чекає на сервіси. Немає таких
 * лімітів, знімка чи доступу — нічого не показує: деталі на /admin/limits.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch } from "@/components/admin/admin-fetch";
import { formatAgo } from "@/components/admin/format";
import { buttonVariants, Notice } from "@/components/admin/ui";
import { dangerRows, type LimitAlert } from "@/lib/limits/alerts";
import type { LimitsSnapshot } from "@/lib/limits/types";

export function LimitsAlert({ className }: { className?: string }) {
  const [alerts, setAlerts] = useState<{ rows: LimitAlert[]; at: string } | null>(null);

  useEffect(() => {
    let alive = true;
    adminFetch("/api/admin/service-limits?cached=1")
      .then((r) => (r.ok ? (r.json() as Promise<{ snapshot: LimitsSnapshot | null }>) : null))
      .then((data) => {
        if (alive && data?.snapshot) setAlerts({ rows: dangerRows(data.snapshot), at: data.snapshot.generatedAt });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!alerts?.rows.length) return null;
  const many = alerts.rows.length > 1;
  return (
    <Notice
      tone="danger"
      className={className}
      title={many ? "Ліміти сервісів майже вичерпано" : "Ліміт сервісу майже вичерпано"}
      action={
        <Link href="/admin/limits" className={buttonVariants({ variant: "danger", size: "sm" })}>
          Відкрити «Ліміти сервісів»
        </Link>
      }
    >
      <ul className="space-y-0.5">
        {alerts.rows.map(({ key, service, row }) => (
          <li key={key}>
            <span className="font-medium">{service.name}</span> — {row.name}: {row.usedText} з {row.limit}
            {row.used !== undefined && row.max ? ` (${Math.round((row.used / row.max) * 100)}%)` : ""}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs opacity-80">Використано 90% і більше · перевірено {formatAgo(alerts.at)}</p>
    </Notice>
  );
}
