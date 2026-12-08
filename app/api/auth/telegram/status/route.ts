/**
 * POST /api/auth/telegram/status — has the person confirmed in the bot?
 *
 * Body: { id }. The sign-in page asks every 2 seconds while it waits, with the
 * attempt's cookie from /start. Answers { status }:
 *   - "pending"   not confirmed yet;
 *   - "signed_in" confirmed: this browser now has the session cookies;
 *   - "expired"   unknown, expired, used up, or not this browser's attempt;
 *   - "failed"    confirmed, but the account could not be signed in.
 * The flow: lib/auth/telegram-login.ts.
 *
 * Same-site only (middleware). The limit is generous: 10 minutes of asking
 * every 2 seconds, with room for a few tabs.
 */

import { NextRequest, NextResponse } from "next/server";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";
import { readJsonBody } from "@/lib/request-limits";
import { finishTelegramLogin, LOGIN_COOKIE_PATH, loginCookieName } from "@/lib/auth/telegram-login";
import { isLoginId } from "@/lib/auth/telegram-login-shared";

export async function POST(req: NextRequest) {
  const body = await readJsonBody<{ id?: unknown }>(req, 1024);
  if (body.deny) return body.deny;
  const id = body.data.id;
  if (!isLoginId(id)) return NextResponse.json({ error: "bad_id" }, { status: 400 });

  if (!(await consumeRateLimit("tg-login-status", clientIp(req), 1200, 10 * 60))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const status = await finishTelegramLogin(id, req.cookies.get(loginCookieName(id))?.value);
  const res = NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
  // The attempt is over one way or another: its secret is of no further use.
  // A date in the past, not Max-Age=0: Next.js drops that when it merges in
  // the session cookies Supabase wrote (see /account/callback).
  if (status !== "pending") {
    res.cookies.set(loginCookieName(id), "", { path: LOGIN_COOKIE_PATH, expires: new Date(0) });
  }
  return res;
}
