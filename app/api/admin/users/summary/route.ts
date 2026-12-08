/**
 * GET /api/admin/users/summary
 *
 * The audience in numbers for the admin home page (owner, 2026-12-05,
 * point 8: «у нас є база акаунтів? … скільки зараз їх є?»): accounts,
 * linked to the bot, confirmed on the channel, new in the last 7 days,
 * blocked, and the latest registrations.
 *
 * "On the channel" counts only people who pressed «Перевірити» on the
 * account page: Telegram is asked on demand, not for everyone.
 *
 * Auth: admin session or CRON_SECRET.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminUnauthorized, isAdminOrCronRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { shownEmail } from "@/lib/auth/telegram-login-shared";

const LATEST = 5;

export async function GET(req: NextRequest) {
  if (!isAdminOrCronRequest(req)) return adminUnauthorized();

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "no_admin_client" }, { status: 503 });

  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const head = { count: "exact" as const, head: true };
  const profiles = () => admin.from("profiles");
  const [total, telegram, channel, week, blocked, latest] = await Promise.all([
    profiles().select("id", head),
    profiles().select("id", head).not("telegram_chat_id", "is", null),
    profiles().select("id", head).eq("subscribed_to_channel", true),
    profiles().select("id", head).gte("created_at", weekAgo),
    profiles().select("id", head).not("blocked_at", "is", null),
    profiles().select("id, display_name, full_name, email, telegram_username, created_at").order("created_at", { ascending: false }).limit(LATEST),
  ]);

  const failed = [total, telegram, channel, week, latest].find((r) => r.error)?.error;
  if (failed) {
    console.error("admin users summary error:", failed.code, failed.message);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  return NextResponse.json(
    {
      total: total.count ?? 0,
      telegram: telegram.count ?? 0,
      channel: channel.count ?? 0,
      newThisWeek: week.count ?? 0,
      // null until migration 0009 adds the column
      blocked: blocked.error ? null : (blocked.count ?? 0),
      latest: (latest.data ?? []).map((p) => ({
        id: p.id as string,
        // Not the placeholder address of an account made with Telegram.
        name: (p.display_name || p.full_name || shownEmail(p.email) ||
          (p.telegram_username ? `@${p.telegram_username}` : null)) as string | null,
        created_at: p.created_at as string,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
