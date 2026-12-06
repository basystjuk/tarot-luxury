/**
 * GET / POST /api/account/notification-prefs
 *
 * Read or update the current user's Telegram notification preferences.
 * Row is auto-created by trigger when profile is born — we just upsert
 * on POST as a safety net for old profiles that pre-date Phase Д.
 * A blocked account cannot change them (migration 0009).
 *
 * Besides the switches, POST saves the hour and the language of the messages
 * (notify_hour, notify_lang; migration 0010, task C20). Before 0010 is
 * applied the database has no such columns: the answer is 409 not_ready and
 * the account page does not offer them (it sees no such fields in GET).
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { cleanPrefsPatch } from "@/lib/notifications/prefs";
import { blockedResponse } from "@/lib/account/blocked";
import { readJsonBody } from "@/lib/request-limits";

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

  const read = await readJsonBody<Record<string, unknown>>(req, 4 * 1024);
  if (read.deny) return read.deny;
  const body = read.data;

  const blocked = await blockedResponse(supa, user.id);
  if (blocked) return blocked;

  const patch = cleanPrefsPatch(body);

  // Upsert — safe for old profiles missing a prefs row.
  const { data, error } = await supa
    .from("notification_prefs")
    .upsert({ user_id: user.id, ...patch }, { onConflict: "user_id" })
    .select("*")
    .maybeSingle();
  if (error) {
    // A column the database does not have: 0010 not applied yet.
    if (error.code === "PGRST204" || error.code === "42703") {
      return NextResponse.json({ error: "not_ready" }, { status: 409 });
    }
    console.error("prefs upsert error:", error.code);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  return NextResponse.json({ prefs: data });
}
