/**
 * GET /api/admin/tool-stats?tool=daily-card&from=YYYY-MM-DD&to=YYYY-MM-DD[&fresh=1]
 *
 * Статистика одного інструмента за період (дні за Києвом, обидва включно):
 * агреговані числа з PostHog, див. lib/analytics/tool-stats.ts. Лише для адміна.
 * Без ключа PostHog повертає { configured: false } — сторінка показує, що додати.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminExcludedBrowsers } from "@/lib/analytics/stats-excluded-server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { parseRange } from "@/lib/analytics/stats-period";
import { loadToolStats, statsConfig } from "@/lib/analytics/tool-stats";
import { ALL_TOOL_IDS } from "@/lib/tools-config";

// Два кроки по два запити, кожен до 12 с.
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const headers = { "Cache-Control": "no-store" };
  const q = req.nextUrl.searchParams;
  const tool = ALL_TOOL_IDS.find((id) => id === q.get("tool"));
  const range = parseRange(q.get("from"), q.get("to"));
  if (!tool || !range) return NextResponse.json({ error: "Невідомий інструмент або період" }, { status: 400, headers });
  if (!statsConfig()) return NextResponse.json({ configured: false }, { headers });
  try {
    return NextResponse.json({ stats: await loadToolStats(tool, range, q.get("fresh") === "1", await adminExcludedBrowsers()) }, { headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[tool-stats]", message);
    return NextResponse.json({ error: message }, { status: 502, headers });
  }
}
