/**
 * GET / POST /api/account/notification-prefs
 *
 * Read or update the current user's Telegram notification preferences.
 * Row is auto-created by trigger when profile is born — we just upsert
 * on POST as a safety net for old profiles that pre-date Phase Д.
 * A blocked account cannot change them (migration 0009).
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { NOTIF_PREF_KEYS, type NotifPrefKey } from "@/lib/notifications/prefs";
import { blockedResponse } from "@/lib/account/blocked";

const KEYS = new Set<string>(NOTIF_PREF_KEYS);

export async function GET() {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const { data, error } = await supa
    .from("notification_prefs")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({ prefs: data });
}

export async function POST(req: NextRequest) {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad_json" }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "bad_body" }, { status: 400 });

  const blocked = await blockedResponse(supa, user.id);
  if (blocked) return blocked;

  const patch: Partial<Record<NotifPrefKey, boolean>> = {};
  for (const [k, v] of Object.entries(body)) {
    if (KEYS.has(k) && typeof v === "boolean") {
      patch[k as NotifPrefKey] = v;
    }
  }

  // Upsert — safe for old profiles missing a prefs row.
  const { data, error } = await supa
    .from("notification_prefs")
    .upsert({ user_id: user.id, ...patch }, { onConflict: "user_id" })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("prefs upsert error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ prefs: data });
}
