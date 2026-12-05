/**
 * GET /api/admin/ai-status[?fresh=1]
 *
 * Чи справді відповідає AI просто зараз. Наявність ключа цього не показує: у
 * серпні 2026 ключ був на місці, а модель уже вимкнули. Кожній моделі йде одне
 * крихітне запитання, відповідь тримаємо 5 хвилин.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminRequest } from "@/lib/admin-auth";
import { checkAi } from "@/lib/ai/complete";

export const maxDuration = 20;

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return adminUnauthorized();
  const models = await checkAi(req.nextUrl.searchParams.get("fresh") === "1");
  return NextResponse.json({ models }, { headers: { "Cache-Control": "no-store" } });
}
