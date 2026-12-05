/**
 * POST   /api/admin/users/[id]/block   { reason }   block the account
 * DELETE /api/admin/users/[id]/block                unblock it
 *
 * Owner, 2026-12-05: «в адмінці має бути можливість блокувати та видаляти
 * користувачів. При блокуванні повинно відправлятись причина блокування,
 * яку я буду вказувати вручну».
 *
 * A block writes blocked_at and the reason (migration 0009). The person sees
 * the reason on the account page and, when the bot is linked, gets it in
 * Telegram (lib/account/block-notice.ts); the message is logged in
 * notification_log as "account_blocked". What a block stops:
 * lib/account/blocked.ts. Unblocking sends nothing: the admin can write to
 * the person from «Персональне повідомлення».
 *
 * Before migration 0009 the columns do not exist: 409 migration_missing.
 *
 * Auth: admin session (SameSite=Strict cookie) or the CRON_SECRET bearer;
 * read-only on preview deployments.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminOrCronRequest, previewWriteBlocked } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isTelegramConfigured, sendMessage } from "@/lib/telegram/bot";
import { blockNoticeHtml, cleanBlockReason } from "@/lib/account/block-notice";
import { readJsonBody } from "@/lib/request-limits";

type Ctx = { params: Promise<{ id: string }> };
type AdminClient = NonNullable<ReturnType<typeof getSupabaseAdmin>>;
type Guard = { deny: NextResponse; id?: undefined; admin?: undefined } | { deny?: undefined; id: string; admin: AdminClient };
type TelegramOutcome = "sent" | "failed" | "not_linked" | "not_configured";

const NO_STORE = { "Cache-Control": "no-store" };

async function guard(req: NextRequest, ctx: Ctx): Promise<Guard> {
  if (!isAdminOrCronRequest(req)) return { deny: adminUnauthorized() };
  const readOnly = previewWriteBlocked();
  if (readOnly) return { deny: readOnly };
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{30,}$/i.test(id)) return { deny: NextResponse.json({ error: "bad_id" }, { status: 400 }) };
  const admin = getSupabaseAdmin();
  if (!admin) return { deny: NextResponse.json({ error: "no_admin_client" }, { status: 503 }) };
  return { id, admin };
}

/** The columns of migration 0009 are not there yet. */
function migrationMissing(error: { code?: string } | null): boolean {
  // 42703: Postgres "column does not exist"; PGRST204: PostgREST does not know the column.
  return error?.code === "42703" || error?.code === "PGRST204";
}

const MIGRATION_MISSING = () =>
  NextResponse.json({ error: "migration_missing", migration: "0009" }, { status: 409, headers: NO_STORE });

export async function POST(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx);
  if (g.deny) return g.deny;
  const { id, admin } = g;

  const read = await readJsonBody<{ reason?: unknown }>(req, 4 * 1024);
  if (read.deny) return read.deny;
  const reason = cleanBlockReason(read.data.reason);
  if (!reason) return NextResponse.json({ error: "bad_reason" }, { status: 400 });

  const { data, error } = await admin
    .from("profiles")
    .update({ blocked_at: new Date().toISOString(), blocked_reason: reason })
    .eq("id", id)
    .select("telegram_chat_id")
    .maybeSingle();
  if (migrationMissing(error)) return MIGRATION_MISSING();
  if (error) {
    console.error("admin block error:", error.code, error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const chatId = (data as { telegram_chat_id: number | null }).telegram_chat_id;
  let telegram: TelegramOutcome = "not_linked";
  if (chatId != null) {
    if (!isTelegramConfigured()) {
      telegram = "not_configured";
    } else {
      const ok = await sendMessage(chatId, blockNoticeHtml(reason));
      telegram = ok ? "sent" : "failed";
      if (ok) {
        // The send log: what went to whom and when.
        const { error: logError } = await admin.from("notification_log").insert({
          user_id: id,
          kind: "account_blocked",
          key: `blocked:${Date.now()}`,
          payload: { reason },
        });
        if (logError) console.error("notification_log insert error:", logError.code);
      }
    }
  }

  return NextResponse.json({ blocked: true, telegram }, { headers: NO_STORE });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const g = await guard(req, ctx);
  if (g.deny) return g.deny;
  const { id, admin } = g;

  const { data, error } = await admin
    .from("profiles")
    .update({ blocked_at: null, blocked_reason: null })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (migrationMissing(error)) return MIGRATION_MISSING();
  if (error) {
    console.error("admin unblock error:", error.code, error.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

  return NextResponse.json({ blocked: false }, { headers: NO_STORE });
}
