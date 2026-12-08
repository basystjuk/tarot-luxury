/**
 * GET /api/admin/lead-stats?from=YYYY-MM-DD&to=YYYY-MM-DD[&fresh=1]
 *
 * Заявки на послуги за період (дні за Києвом, обидва включно): агреговані числа з PostHog,
 * див. lib/analytics/lead-stats.ts. Лише для адміна. Без ключа PostHog повертає { configured: false }.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminExcludedBrowsers } from "@/lib/analytics/stats-excluded-server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { loadLeadStats } from "@/lib/analytics/lead-stats";
import { parseRange } from "@/lib/analytics/stats-period";
import { statsConfig } from "@/lib/analytics/tool-stats";

// Три запити разом, кожен до 12 с.
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const headers = { "Cache-Control": "no-store" };
  const q = req.nextUrl.searchParams;
  const range = parseRange(q.get("from"), q.get("to"));
  if (!range) return NextResponse.json({ error: "Невідомий період" }, { status: 400, headers });
  if (!statsConfig()) return NextResponse.json({ configured: false }, { headers });
  try {
    return NextResponse.json({ stats: await loadLeadStats(range, q.get("fresh") === "1", await adminExcludedBrowsers()) }, { headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[lead-stats]", message);
    return NextResponse.json({ error: message }, { status: 502, headers });
  }
}
