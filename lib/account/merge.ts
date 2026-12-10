/**
 * Two accounts of one person become one (C25, migration 0012). Server only.
 *
 * Call it only once the person has proved both accounts are theirs (see the
 * migration's header for the two ways). Everything of `fromId` moves into
 * `intoId` in one transaction; then `fromId` is deleted through the admin API
 * (its sign-in, sessions and what is left in the tables, by cascade).
 */

import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isTelegramLoginEmail, telegramLoginEmail } from "@/lib/auth/telegram-login-shared";

export type MergeResult =
  | { ok: true; daysMoved: number }
  | { ok: false; reason: "not_configured" | "not_migrated" | "failed" };

export async function mergeAccountInto(fromId: string, intoId: string): Promise<MergeResult> {
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: false, reason: "not_configured" };

  const { data, error } = await admin.rpc("merge_accounts", { p_from: fromId, p_into: intoId });
  if (error) {
    // PGRST202: no such function, migration 0012 is not applied yet.
    console.error("[merge] merge failed:", error.code);
    return { ok: false, reason: error.code === "PGRST202" ? "not_migrated" : "failed" };
  }

  // The data is already in the other account: if this fails, what is left is
  // an empty account that nothing leads to any more (no Telegram, no address
  // anyone has). Worth a log line, not an error for the person.
  const { error: deleteError } = await admin.auth.admin.deleteUser(fromId);
  if (deleteError) console.error("[merge] deleting the merged account failed:", deleteError.code ?? deleteError.status);

  const daysMoved = Number((data as { days_moved?: unknown } | null)?.days_moved ?? 0);
  return { ok: true, daysMoved: Number.isFinite(daysMoved) ? daysMoved : 0 };
}

/**
 * The accounts made by signing in with this Telegram (placeholder address,
 * lib/auth/telegram-login-shared.ts), other than `exceptId`. Only this chat
 * leads into them, so the person who answers in the chat owns them. An
 * account with a real address is never among them, even if the chat is
 * linked to it.
 */
export async function accountsMadeByTelegram(chatId: number, exceptId: string): Promise<string[]> {
  const admin = getSupabaseAdmin();
  if (!admin || !Number.isSafeInteger(chatId) || chatId <= 0) return [];
  const [linked, byAddress] = await Promise.all([
    admin.from("profiles").select("id, email").eq("telegram_chat_id", chatId).limit(20),
    admin.from("profiles").select("id, email").eq("email", telegramLoginEmail(chatId)).limit(1),
  ]);
  if (linked.error || byAddress.error) {
    console.error("[merge] looking up Telegram accounts failed:", (linked.error ?? byAddress.error)?.code);
    return [];
  }
  const ids = new Set<string>();
  for (const row of [...(linked.data ?? []), ...(byAddress.data ?? [])] as { id: string; email: string | null }[]) {
    if (row.id !== exceptId && isTelegramLoginEmail(row.email)) ids.add(row.id);
  }
  return [...ids];
}
