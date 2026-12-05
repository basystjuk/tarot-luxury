/**
 * Blocking an account from the admin (owner, 2026-12-05): «при блокуванні
 * повинно відправлятись причина блокування, яку я буду вказувати вручну».
 *
 * The reason the admin types goes to the account page and, when the bot is
 * linked, to Telegram in the message below. The admin sees this exact text
 * before confirming (app/admin/users/page.tsx); the server sends it
 * (app/api/admin/users/[id]/block/route.ts).
 *
 * Ukrainian only, like the morning messages (BACKLOG C16): the site does
 * not keep the person's language yet. "Ти", as on the account page.
 */

// Relative path: `npm test` runs this file under plain node.
import { escapeHtml } from "../telegram/html";

/** Longest reason, in characters (the column allows 1000). */
export const BLOCK_REASON_MAX = 500;

const CONTACTS_URL = "https://ellen-soul.com/uk/contacts";

export const BLOCK_NOTICE = {
  text: "Твій акаунт на ellen-soul.com заблоковано.",
  reason: "Причина",
  footer: `Якщо це помилка, напиши Ellen: ${CONTACTS_URL}`,
} as const;

/**
 * The reason as it will be stored and sent: line breaks kept, spaces at line
 * ends and runs of blank lines removed. Null when it is not text, empty, or
 * longer than BLOCK_REASON_MAX.
 */
export function cleanBlockReason(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return s && s.length <= BLOCK_REASON_MAX ? s : null;
}

/** The message as the person will read it, for the admin's preview. */
export function blockNoticePlain(reason: string): string {
  return `${BLOCK_NOTICE.text}\n\n${BLOCK_NOTICE.reason}: ${reason}\n\n${BLOCK_NOTICE.footer}`;
}

/** The same message for Telegram's HTML mode; the reason is escaped. */
export function blockNoticeHtml(reason: string): string {
  return `<b>${escapeHtml(BLOCK_NOTICE.text)}</b>\n\n<b>${BLOCK_NOTICE.reason}:</b> ${escapeHtml(reason)}\n\n${escapeHtml(BLOCK_NOTICE.footer)}`;
}
