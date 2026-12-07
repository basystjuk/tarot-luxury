/**
 * Telegram Bot API helpers (Phase Д).
 *
 * Thin wrappers around the Bot API methods we actually use:
 *   - sendMessage
 *   - editMessageText, answerCallbackQuery (the sign-in button)
 *   - getChatMember (channel subscription check)
 *   - getMe (sanity check)
 *
 * All functions return either the parsed result or `null` on failure —
 * no throwing. The cron job iterates many users and one Telegram hiccup
 * shouldn't abort the run.
 *
 * Env vars:
 *   TELEGRAM_BOT_TOKEN       — from BotFather, never exposed to client
 *   TELEGRAM_CHANNEL_ID      — optional: another channel than
 *                              t.me/ellen_soul_taro (see channelId below)
 *   TELEGRAM_WEBHOOK_SECRET  — random string we set in the webhook URL +
 *                              verify in the X-Telegram-Bot-Api-Secret-Token
 *                              header on inbound updates
 */

const TG_BASE = "https://api.telegram.org";

/**
 * The channel t.me/ellen_soul_taro, unless TELEGRAM_CHANNEL_ID names another
 * (numeric id -100… or @username). Until R5 (2026-12-06) the default sat in
 * next.config.ts and was @ellen_rouge, Ellen's personal profile, so the
 * subscription check and leaving the channel on account deletion could not
 * work. Both also need the bot to be an admin of the channel, allowed to ban.
 */
const CHANNEL_DEFAULT = "@ellen_soul_taro";

function channelId(): string {
  return process.env.TELEGRAM_CHANNEL_ID?.trim() || CHANNEL_DEFAULT;
}

function token(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN || null;
}

export function isTelegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

async function tgFetch<T = unknown>(method: string, params: Record<string, unknown>): Promise<T | null> {
  const t = token();
  if (!t) return null;
  try {
    const res = await fetch(`${TG_BASE}/bot${t}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const errText = await res.text();
      console.error(`telegram ${method} failed:`, res.status, errText);
      return null;
    }
    const data = await res.json() as { ok: boolean; result?: T; description?: string };
    if (!data.ok) {
      console.error(`telegram ${method} not ok:`, data.description);
      return null;
    }
    return data.result ?? null;
  } catch (e) {
    console.error(`telegram ${method} threw:`, e);
    return null;
  }
}

/** Send a plain-text or Markdown message to a chat. */
export async function sendMessage(chatId: number | string, text: string, opts?: {
  parse_mode?: "MarkdownV2" | "HTML";
  disable_web_page_preview?: boolean;
  reply_markup?: unknown;
}): Promise<boolean> {
  const result = await tgFetch("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: opts?.parse_mode ?? "HTML",
    disable_web_page_preview: opts?.disable_web_page_preview ?? true,
    ...(opts?.reply_markup ? { reply_markup: opts.reply_markup } : {}),
  });
  return result !== null;
}

/**
 * Replaces the text of a message the bot sent, and its buttons (none unless
 * given). Used when a sign-in is confirmed: the button must not stay.
 */
export async function editMessageText(
  chatId: number | string,
  messageId: number,
  text: string,
): Promise<boolean> {
  const result = await tgFetch("editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
  return result !== null;
}

/**
 * Every press of an inline button must be answered, or Telegram shows it
 * loading. `text` is a short notice; `alert` shows it as a window.
 */
export async function answerCallbackQuery(
  callbackQueryId: string,
  opts?: { text?: string; alert?: boolean },
): Promise<boolean> {
  const result = await tgFetch("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(opts?.text ? { text: opts.text, show_alert: opts.alert ?? false } : {}),
  });
  return result !== null;
}

/** Check whether a user is a member of a channel (any role except "left"/"kicked"). */
export async function isChannelMember(userChatId: number | string): Promise<boolean | null> {
  type ChatMember = { status: "creator" | "administrator" | "member" | "restricted" | "left" | "kicked" };
  const result = await tgFetch<ChatMember>("getChatMember", {
    chat_id: channelId(),
    user_id: userChatId,
  });
  if (!result) return null;
  return ["creator", "administrator", "member", "restricted"].includes(result.status);
}

/**
 * Takes a person out of the channel at their own request (deleting the
 * account, owner 2026-12-05). Telegram has no "remove" for channel members:
 * the bot bans and at once lifts the ban, which leaves them out of the channel
 * and free to come back. Needs the bot as a channel admin allowed to ban;
 * otherwise "unavailable", and the person leaves by hand. Lifting the ban
 * is retried: a ban left in place would keep them out.
 */
export async function removeFromChannel(
  userChatId: number | string,
): Promise<"removed" | "not_member" | "unavailable"> {
  const channel = channelId();
  const member = await isChannelMember(userChatId);
  if (member === null) return "unavailable";
  if (!member) return "not_member";
  const banned = await tgFetch<boolean>("banChatMember", { chat_id: channel, user_id: userChatId });
  if (!banned) return "unavailable";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await tgFetch<boolean>("unbanChatMember", { chat_id: channel, user_id: userChatId, only_if_banned: true })) {
      return "removed";
    }
  }
  // No id in the log (PII rule): the channel's list of removed users shows who.
  console.error("telegram: removed from the channel, but the ban could not be lifted — lift it in the channel's «Removed users»");
  return "removed";
}

/** Sanity-check the token. Returns the bot username if OK. */
export async function getMe(): Promise<string | null> {
  type Me = { username?: string };
  const result = await tgFetch<Me>("getMe", {});
  return result?.username ?? null;
}

/** Bot deeplink for the cabinet "Connect Telegram" button. */
export function botDeeplink(token: string): string | null {
  const username = process.env.TELEGRAM_BOT_USERNAME;
  if (!username) return null;
  return `https://t.me/${username}?start=${encodeURIComponent(token)}`;
}

// ── HTML escape ────────────────────────────────────────────────────────────
// Lives in ./html so browser code can use it without this file.
export { escapeHtml } from "./html";
