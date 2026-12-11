/**
 * Попередження про ліміти ≥ 90 %: на головному екрані адмінки і в Telegram.
 *
 * У Telegram пишемо один раз, коли рядок уперше став червоним, і ще раз, коли
 * він повернувся в норму. Що вже надіслано, памʼятає сам знімок (`alerted`),
 * тому щоденне оновлення й оновлення після деплою не повторюють повідомлення.
 * Якщо сервіс зараз не перевірився, його попередження вважаємо чинним: інакше
 * збій перевірки виглядав би як «знову в нормі», а наступна — як новий алерт.
 *
 * Тут лише логіка й тексти (їх бере і браузер головного екрана);
 * надсилає lib/limits/store.ts.
 */

import { escapeHtml } from "../telegram/html";
import type { LimitRow, LimitsSnapshot, ServiceLimits } from "./types";

export interface LimitAlert {
  key: string;
  service: Pick<ServiceLimits, "id" | "name">;
  row: LimitRow;
}

export interface AlertPlan {
  /** Щойно стали ≥ 90 % — написати. */
  raised: LimitAlert[];
  /** Були ≥ 90 %, тепер нижче — написати, що в нормі. */
  cleared: LimitAlert[];
  /** Лишаються ≥ 90 % (або сервіс не перевірився) — уже написано, мовчимо. */
  kept: string[];
}

const keyOf = (serviceId: string, rowId: string) => `${serviceId}/${rowId}`;

/** Ключ → [сервіс, рядок]. Ділимо лише по першій «/»: у назвах моделей Groq вона буває (виробник/модель). */
function splitKey(key: string): [string, string] {
  const at = key.indexOf("/");
  return at < 0 ? [key, ""] : [key.slice(0, at), key.slice(at + 1)];
}

/** Усі рядки ≥ 90 % у знімку — для головного екрана адмінки й Telegram. */
export function dangerRows(snapshot: Pick<LimitsSnapshot, "services">): LimitAlert[] {
  return snapshot.services.flatMap((s) =>
    s.rows.filter((r) => r.level === "danger").map((row) => ({ key: keyOf(s.id, row.id), service: { id: s.id, name: s.name }, row })),
  );
}

export function planAlerts(prevAlerted: readonly string[], next: Pick<LimitsSnapshot, "services">): AlertPlan {
  const before = new Set(prevAlerted);
  const now = dangerRows(next);
  const nowKeys = new Set(now.map((a) => a.key));
  const failed = new Set(next.services.filter((s) => s.state !== "ok").map((s) => s.id));

  const raised = now.filter((a) => !before.has(a.key));
  const kept = [...before].filter((k) => nowKeys.has(k) || failed.has(splitKey(k)[0]));
  const cleared: LimitAlert[] = [];
  for (const k of before) {
    if (kept.includes(k)) continue;
    const [serviceId, rowId] = splitKey(k);
    const service = next.services.find((s) => s.id === serviceId);
    const row = service?.rows.find((r) => r.id === rowId);
    // Рядка вже нема (модель прибрали) — нічого писати, просто забуваємо.
    if (service && row) cleared.push({ key: k, service: { id: service.id, name: service.name }, row });
  }
  return { raised, cleared, kept };
}

function percent(row: LimitRow): string {
  return row.used !== undefined && row.max ? ` (${Math.round((row.used / row.max) * 100)}%)` : "";
}

function line(a: LimitAlert): string {
  return `• <b>${escapeHtml(a.service.name)}</b> — ${escapeHtml(a.row.name)}: ${escapeHtml(a.row.usedText)} з ${escapeHtml(a.row.limit)}${percent(a.row)}`;
}

export function raisedText(alerts: LimitAlert[], adminUrl: string): string {
  const notes = alerts.filter((a) => a.row.note).map((a) => `${escapeHtml(a.row.name)}: ${escapeHtml(a.row.note!)}`);
  return [
    alerts.length === 1 ? "⚠️ Ліміт сервісу майже вичерпано (≥ 90%)" : "⚠️ Ліміти сервісів майже вичерпано (≥ 90%)",
    "",
    ...alerts.map(line),
    ...(notes.length ? ["", ...notes] : []),
    "",
    `Деталі: ${adminUrl}`,
  ].join("\n");
}

export function clearedText(alerts: LimitAlert[], adminUrl: string): string {
  return ["✅ Знову в межах ліміту", "", ...alerts.map(line), "", `Деталі: ${adminUrl}`].join("\n");
}
