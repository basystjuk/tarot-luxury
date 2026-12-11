/**
 * GET /api/cron/service-limits[?after=deploy]
 *
 * Оновлює знімок для вкладки адмінки «Ліміти сервісів». Запускають:
 *   - Vercel Cron щодня (vercel.json);
 *   - GitHub Actions після кожного успішного деплою на прод
 *     (.github/workflows/service-limits-after-deploy.yml, з ?after=deploy).
 * Ще адмінка сама оновлює знімок, якщо він зібраний на попередньому деплої.
 *
 * Доступ: Authorization: Bearer CRON_SECRET (або сесія адміна).
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminOrCronRequest } from "@/lib/admin-auth";
import { refreshLimits } from "@/lib/limits/store";

export const maxDuration = 30;

export async function GET(req: NextRequest) {
  if (!isAdminOrCronRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const trigger = req.nextUrl.searchParams.get("after") === "deploy" ? "deploy" : "daily";
  const { snapshot, saved } = await refreshLimits(trigger);
  const problems = snapshot.services.filter((s) => s.state === "error").map((s) => s.id);
  const alerts = snapshot.services.flatMap((s) => s.rows.filter((r) => r.level === "warn" || r.level === "danger").map((r) => r.id));
  return NextResponse.json(
    { ok: true, saved, trigger, generatedAt: snapshot.generatedAt, problems, alerts, notified: snapshot.alerted ?? [] },
    { headers: { "Cache-Control": "no-store" } },
  );
}
