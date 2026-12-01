/**
 * GET /api/admin/banana-stats?days=7|30|90[&fresh=1]
 *
 * Статистика Banana Tarot для адмінки (агреговані числа з PostHog, див. lib/analytics/banana-stats.ts).
 * Лише для адміна. Без ключа PostHog повертає { configured: false } — сторінка показує, що додати.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { loadBananaStats, parsePeriod, statsConfig } from "@/lib/analytics/banana-stats";

export const maxDuration = 20;

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const headers = { "Cache-Control": "no-store" };
  if (!statsConfig()) return NextResponse.json({ configured: false }, { headers });
  const period = parsePeriod(req.nextUrl.searchParams.get("days"));
  try {
    const stats = await loadBananaStats(period, req.nextUrl.searchParams.get("fresh") === "1");
    return NextResponse.json({ configured: true, stats }, { headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[banana-stats]", message);
    return NextResponse.json({ configured: true, error: message }, { status: 502, headers });
  }
}
