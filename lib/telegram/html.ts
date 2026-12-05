/**
 * Text for Telegram's HTML parse mode. Kept apart from bot.ts, which holds
 * the token: browser code (the admin's preview of a message) can import
 * this file without pulling the bot in.
 */

/** Escapes &, < and > so text cannot break or add markup. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
