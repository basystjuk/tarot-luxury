/**
 * GET /api/admin/sign-in-status — which ways to sign in work, for the admin's
 * «Вхід на сайт» card (owner 2026-12-07). Booleans only; null = could not tell.
 *
 *   - telegram.configured: the bot, its name, the webhook secret, the database key
 *   - telegram.table:      migration 0011 is applied
 *   - telegram.buttons:    the webhook receives button presses (callback_query);
 *                          fixed by «Оновити підключення бота» (setup-telegram-webhook)
 *   - google, email:       switched on in Supabase (its public auth settings)
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isTelegramLoginConfigured } from "@/lib/auth/telegram-login";
import { supabaseAuthSettings } from "@/lib/auth/sign-in-methods";

export const maxDuration = 15;

async function webhookTakesButtons(): Promise<boolean | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const info = (await res.json()) as { ok?: boolean; result?: { url?: string; allowed_updates?: string[] } };
    if (!info.ok) return null;
    // No list means Telegram's default, which includes button presses.
    const allowed = info.result?.allowed_updates;
    return Boolean(info.result?.url) && (!allowed || allowed.includes("callback_query"));
  } catch {
    return null; // the address holds the token: nothing of it goes to the log
  }
}

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = getSupabaseAdmin();
  const [settings, buttons, table] = await Promise.all([
    supabaseAuthSettings(),
    webhookTakesButtons(),
    admin
      ? admin.from("telegram_login_requests").select("id", { count: "exact", head: true }).then(({ error }) => !error)
      : Promise.resolve(null),
  ]);

  return NextResponse.json(
    {
      telegram: { configured: isTelegramLoginConfigured(), table, buttons },
      google: settings?.external?.google ?? null,
      email: settings?.external?.email ?? null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
