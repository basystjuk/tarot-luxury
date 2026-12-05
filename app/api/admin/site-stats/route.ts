/**
 * GET /api/admin/site-stats?from=YYYY-MM-DD&to=YYYY-MM-DD[&page=/faq][&fresh=1]
 *
 * Відвідування сайту за період (дні за Києвом, обидва включно), за бажанням —
 * лише однієї сторінки: агреговані числа з PostHog, див. lib/analytics/site-stats.ts.
 * Лише для адміна. Без ключа PostHog повертає { configured: false }.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminExcludedBrowsers } from "@/lib/analytics/stats-excluded-server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { parsePage } from "@/lib/analytics/site-pages";
import { loadSiteStats } from "@/lib/analytics/site-stats";
import { parseRange } from "@/lib/analytics/stats-period";
import { statsConfig } from "@/lib/analytics/tool-stats";

// Три кроки по два запити, кожен до 12 с.
export const maxDuration = 45;

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const headers = { "Cache-Control": "no-store" };
  const q = req.nextUrl.searchParams;
  const range = parseRange(q.get("from"), q.get("to"));
  const rawPage = q.get("page");
  const page = parsePage(rawPage);
  if (!range || (rawPage && !page)) return NextResponse.json({ error: "Невідомий період або сторінка" }, { status: 400, headers });
  if (!statsConfig()) return NextResponse.json({ configured: false }, { headers });
  try {
    return NextResponse.json({ stats: await loadSiteStats(range, page, q.get("fresh") === "1", await adminExcludedBrowsers()) }, { headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[site-stats]", message);
    return NextResponse.json({ error: message }, { status: 502, headers });
  }
}
