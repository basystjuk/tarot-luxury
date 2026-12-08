/**
 * One Telegram chat belongs to one account (ADR-010).
 *
 * Both ways of linking the bot write here: «Підключити Telegram» in the
 * cabinet (app/api/telegram/webhook) and signing in with Telegram
 * (lib/auth/telegram-login.ts). The chat is taken off every other profile:
 * the notifications cron writes to each linked profile, so two accounts with
 * one chat would get every message twice — for example, an account made by
 * signing in with Telegram, then another one, with an email, linked to the
 * same bot in the cabinet.
 *
 * Server only: these columns are the server's to write (migration 0008).
 */

import { getSupabaseAdmin } from "@/lib/supabase/admin";

/** Links `chatId` to `userId` only. False when the link was not written. */
export async function linkTelegramChat(userId: string, chatId: number, username: string | null): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return false;

  const { error } = await admin
    .from("profiles")
    .update({ telegram_chat_id: chatId, telegram_username: username })
    .eq("id", userId);
  if (error) {
    console.error("[telegram-link] link failed:", error.code);
    return false;
  }

  // Only after the new link is written, so a failure never leaves the chat
  // linked to no account at all.
  const { error: unlinkError } = await admin
    .from("profiles")
    .update({ telegram_chat_id: null, telegram_username: null })
    .eq("telegram_chat_id", chatId)
    .neq("id", userId);
  if (unlinkError) console.error("[telegram-link] unlink from other accounts failed:", unlinkError.code);
  return true;
}
