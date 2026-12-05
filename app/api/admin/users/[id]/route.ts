/**
 * GET    /api/admin/users/[id]   full per-user detail for the admin user
 *        panel: profile + notification preferences + last 30 tarot pulls +
 *        last 20 notifications sent.
 * DELETE /api/admin/users/[id]   deletes the account for good (owner,
 *        2026-12-05: «в адмінці має бути можливість … видаляти
 *        користувачів»).
 *
 * Auth: same as the list endpoint (admin session or CRON_SECRET); DELETE is
 * refused on read-only preview deployments.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminOrCronRequest, previewWriteBlocked } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!isAdminOrCronRequest(req)) return adminUnauthorized();

  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{30,}$/i.test(id)) {
    return NextResponse.json({ error: "bad_id" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no_admin_client" }, { status: 503 });

  const [profileRes, prefsRes, historyRes, notifRes] = await Promise.all([
    admin.from("profiles").select("*").eq("id", id).maybeSingle(),
    admin.from("notification_prefs").select("*").eq("user_id", id).maybeSingle(),
    admin.from("tarot_history").select("*").eq("user_id", id).order("day", { ascending: false }).limit(30),
    admin.from("notification_log").select("*").eq("user_id", id).order("sent_at", { ascending: false }).limit(20),
  ]);

  if (profileRes.error) {
    return NextResponse.json({ error: "db_error", detail: profileRes.error.message }, { status: 500 });
  }
  if (!profileRes.data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return NextResponse.json({
    profile: profileRes.data,
    prefs: prefsRes.data,
    tarot_history: historyRes.data ?? [],
    notifications: notifRes.data ?? [],
  });
}

/**
 * Deletes the sign-in (auth.users). ON DELETE CASCADE removes the profile,
 * the card journal, the notification settings, the send log and the link
 * tokens with it (migrations 0001, 0002). Nothing is sent to the person.
 */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!isAdminOrCronRequest(req)) return adminUnauthorized();
  const readOnly = previewWriteBlocked();
  if (readOnly) return readOnly;

  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{30,}$/i.test(id)) {
    return NextResponse.json({ error: "bad_id" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no_admin_client" }, { status: 503 });

  const { error } = await admin.auth.admin.deleteUser(id);
  if (!error) return NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });

  if (error.status === 404) {
    // The sign-in is gone already; a profile row may still be there.
    const { error: rowError, count } = await admin.from("profiles").delete({ count: "exact" }).eq("id", id);
    if (rowError) {
      console.error("admin delete profile row error:", rowError.code, rowError.message);
      return NextResponse.json({ error: "db_error" }, { status: 500 });
    }
    return count
      ? NextResponse.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } })
      : NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  console.error("admin delete user error:", error.status, error.message);
  return NextResponse.json({ error: "delete_failed" }, { status: 500 });
}
