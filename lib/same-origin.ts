/**
 * The request comes from a page of this site. Browsers send Origin with every
 * POST; without it, Sec-Fetch-Site must not say cross-site. Requests that are
 * not from a browser page (Telegram's webhook, cron, curl) carry neither, and
 * pass.
 *
 * No Node.js APIs here: the middleware uses it too (R5, 2026-12-06).
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === new URL(req.url).host;
  } catch {
    return false;
  }
}
