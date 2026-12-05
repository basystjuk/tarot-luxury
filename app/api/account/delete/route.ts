/**
 * POST /api/account/delete — a person deletes their own account.
 *
 * Owner, 2026-12-05: a delete button that says where the data lives and what
 * happens after; then two separate questions, about the Telegram messages and
 * about the channel. Body: { keepTelegram: boolean, leaveChannel: boolean }.
 *
 * - keepTelegram false (the default): the whole account goes. Supabase deletes
 *   the sign-in and the database cascades to the profile, the card journal,
 *   the notification settings and the send log (every table references
 *   auth.users with on delete cascade). The Telegram messages stop with it.
 * - keepTelegram true, when Telegram is linked: the person keeps getting the
 *   messages. Their name, birth data and card journal go; what the messages
 *   need stays: the sign-in email, the Telegram link, the time zone and the
 *   notification settings. Messages built on birth data (Lunar and Solar
 *   Return, the personal horoscope) stop by themselves.
 * - leaveChannel: the bot takes the person out of the channel when it can
 *   (lib/telegram/bot.ts); otherwise the answer says "manual" and the page
 *   shows how to leave by hand.
 *
 * A blocked account may still delete itself.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { removeFromChannel } from "@/lib/telegram/bot";
import { isSameOrigin, readJsonBody } from "@/lib/request-limits";

type ChannelOutcome = "removed" | "not_member" | "manual" | "skipped";

/** The personal fields; birth_time_unknown exists from migration 0009 on. */
const PERSONAL_FIELDS = {
  display_name: null, full_name: null,
  birth_date: null, birth_time: null, birth_place: null,
  birth_lat: null, birth_lon: null, birth_tz: null,
  natal_moon_lon: null, natal_formula_version: null,
};

export async function POST(req: NextRequest) {
  // It cannot be undone: only from the site's own page, only with a clear answer.
  if (!isSameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supa = await getSupabaseServer();
  const admin = getSupabaseAdmin();
  if (!supa || !admin) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });

  const read = await readJsonBody<{ keepTelegram?: unknown; leaveChannel?: unknown }>(req, 1024);
  if (read.deny) return read.deny;
  const body = read.data;
  if (typeof body.keepTelegram !== "boolean" || typeof body.leaveChannel !== "boolean") {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const leaveChannel = body.leaveChannel;

  // The Telegram link, read before anything is gone.
  const { data: row } = await supa
    .from("profiles")
    .select("telegram_chat_id")
    .eq("id", user.id)
    .maybeSingle();
  const chatId = (row as { telegram_chat_id: number | null } | null)?.telegram_chat_id ?? null;
  const keepTelegram = body.keepTelegram === true && chatId != null;

  let channel: ChannelOutcome = "skipped";
  if (leaveChannel) {
    const result = chatId != null ? await removeFromChannel(chatId) : "unavailable";
    channel = result === "unavailable" ? "manual" : result;
  }

  if (keepTelegram) {
    let { error } = await supa
      .from("profiles")
      .update({ ...PERSONAL_FIELDS, birth_time_unknown: false })
      .eq("id", user.id);
    if (error) {
      // Before migration 0009 the column is not there yet.
      ({ error } = await supa.from("profiles").update(PERSONAL_FIELDS).eq("id", user.id));
    }
    const journal = await supa.from("tarot_history").delete().eq("user_id", user.id);
    if (error || journal.error) {
      // Code and message only: a database error's details can quote the row.
      const e = error ?? journal.error;
      console.error("account delete (keep Telegram) failed:", e?.code, e?.message);
      return NextResponse.json({ error: "db_error", channel }, { status: 500 });
    }
    return NextResponse.json({ deleted: "personal", channel });
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("account delete failed:", error.message);
    return NextResponse.json({ error: "delete_failed", channel }, { status: 500 });
  }
  // Clear the session cookies. The sign-in no longer exists, and Supabase
  // treats that as signed out.
  try { await supa.auth.signOut(); } catch { /* the cookies expire anyway */ }
  return NextResponse.json({ deleted: "account", channel });
}
