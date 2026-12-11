/**
 * GET  /api/admin/service-limits — останній знімок лімітів. Якщо його ще нема
 *      або він зібраний на попередньому деплої, збирає новий одразу.
 *      ?cached=1 — лише прочитати, без збирання (головний екран адмінки).
 * POST /api/admin/service-limits — зібрати заново (кнопка «Оновити зараз»).
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { isStale, readLimits, refreshLimits } from "@/lib/limits/store";

export const maxDuration = 30;

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  let snapshot = await readLimits().catch(() => null);
  if (req.nextUrl.searchParams.get("cached") === "1") return NextResponse.json({ snapshot }, { headers: NO_STORE });
  if (isStale(snapshot)) snapshot = (await refreshLimits("deploy")).snapshot;
  return NextResponse.json({ snapshot }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const { snapshot, saved } = await refreshLimits("manual");
  return NextResponse.json({ snapshot, saved }, { headers: NO_STORE });
}
