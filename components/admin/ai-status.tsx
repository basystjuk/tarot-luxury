"use client";

/** Live state of the AI behind the tools: shown on the dashboard and in settings. */

import { useCallback, useEffect, useState } from "react";
import { CircleCheck, RefreshCw, TriangleAlert } from "lucide-react";
import type { AiHealth, AiProvider } from "@/lib/ai/complete";
import { adminFetch, responseError } from "./admin-fetch";
import { Button, Card, Notice, Skeleton } from "./ui";

const PROVIDERS: Record<AiProvider, string> = { gemini: "Google Gemini", groq: "Groq" };

/** What the provider's error means for the owner. */
function reason(error: string): string {
  if (/^(400|404)\b.*model/i.test(error)) return "Цю модель у провайдера вимкнули або перейменували.";
  if (/^(401|403)\b/.test(error)) return "Ключ не підходить або його відкликали.";
  if (/^429\b/.test(error)) return "Вичерпано ліміт запитів. Він відновиться сам.";
  if (/^5\d\d\b/.test(error)) return "У провайдера збій.";
  if (error === "timeout") return "Не відповіла за 10 секунд.";
  return "Запит не вдався.";
}

export type AiStatus =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; models: AiHealth[] };

export function useAiStatus() {
  const [status, setStatus] = useState<AiStatus>({ kind: "loading" });

  const load = useCallback(async (fresh: boolean) => {
    try {
      const r = await adminFetch(`/api/admin/ai-status${fresh ? "?fresh=1" : ""}`);
      if (!r.ok) throw new Error(await responseError(r));
      const j = (await r.json()) as { models: AiHealth[] };
      setStatus({ kind: "ready", models: j.models });
    } catch (e) {
      setStatus({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load(false);
  }, [load]);

  const refresh = useCallback(() => {
    setStatus({ kind: "loading" });
    void load(true);
  }, [load]);

  return { status, refresh };
}

/** True when visitors get no AI answers at all right now. */
export const aiIsDown = (s: AiStatus) => s.kind === "ready" && !s.models.some((m) => m.ok);

export function AiDownNotice({ status, className }: { status: AiStatus; className?: string }) {
  if (status.kind !== "ready" || !aiIsDown(status)) return null;
  return (
    <Notice tone="danger" title="AI зараз не відповідає" className={className}>
      {status.models.length === 0
        ? "На сервері немає жодного ключа AI."
        : "Жодна модель не дала відповіді."}{" "}
      Карта дня показує класичне значення, а решта AI-інструментів просить спробувати пізніше. Передайте це розробнику.
    </Notice>
  );
}

export function AiStatusCard() {
  const { status, refresh } = useAiStatus();
  return (
    <Card
      title="AI-тлумачення"
      description="Жива перевірка: кожній моделі щойно поставили коротке запитання. Сайт питає їх по черзі згори вниз."
      actions={
        <Button size="sm" variant="secondary" onClick={refresh} loading={status.kind === "loading"}>
          {status.kind !== "loading" && <RefreshCw size={14} aria-hidden />} Перевірити зараз
        </Button>
      }
    >
      {status.kind === "loading" ? (
        <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : status.kind === "error" ? (
        <Notice tone="danger">Перевірка не вдалася: {status.message}</Notice>
      ) : (
        <>
          <AiDownNotice status={status} className="mb-2" />
          <ul className="divide-y divide-[var(--sand-100)]">
            {status.models.map((m) => (
              <li key={m.model} className="flex items-start gap-3 py-3">
                {m.ok ? (
                  <CircleCheck size={18} className="mt-0.5 shrink-0 text-[var(--success)]" aria-hidden />
                ) : (
                  <TriangleAlert size={18} className="mt-0.5 shrink-0 text-[var(--danger)]" aria-hidden />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium">{PROVIDERS[m.provider]}</p>
                    <span className={`shrink-0 text-xs ${m.ok ? "text-[var(--muted)]" : "text-[var(--danger)]"}`}>
                      {m.ok ? `відповіла за ${(m.ms / 1000).toFixed(1).replace(".", ",")} с` : "не відповідає"}
                    </span>
                  </div>
                  <p className="break-words text-xs text-[var(--muted)]">{m.model}</p>
                  {m.error && (
                    <p className="mt-1 text-xs text-[var(--danger)]">
                      {reason(m.error)}
                      <span className="mt-0.5 line-clamp-2 break-words text-[var(--muted)]" title={m.error}>{m.error}</span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
