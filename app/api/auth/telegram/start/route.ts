/**
 * POST /api/auth/telegram/start — a new attempt to sign in with Telegram.
 *
 * Body: { lang: "uk" | "ru" | "en" } (the language of the bot's replies).
 * Answers { id, deeplink, expiresIn } (seconds: the page counts them on its
 * own clock, which may be set wrong) and gives this browser the attempt's
 * secret in an httpOnly cookie, which only /api/auth/telegram/* receives.
 * The flow: lib/auth/telegram-login.ts.
 *
 * Same-site only (middleware). 20 attempts per 10 minutes per address: the
 * sign-in page asks for one when it opens and again only when one expires.
 */

import { NextRequest, NextResponse } from "next/server";
import { clientIp, consumeRateLimit } from "@/lib/rate-limit";
import { readJsonBody } from "@/lib/request-limits";
import {
  isTelegramLoginConfigured,
  LOGIN_COOKIE_MAX_AGE,
  LOGIN_COOKIE_PATH,
  LOGIN_TTL_SECONDS,
  loginCookieName,
  startTelegramLogin,
} from "@/lib/auth/telegram-login";
import { loginLang } from "@/lib/auth/telegram-login-shared";

export async function POST(req: NextRequest) {
  if (!isTelegramLoginConfigured()) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  const body = await readJsonBody<{ lang?: unknown }>(req, 1024);
  if (body.deny) return body.deny;

  if (!(await consumeRateLimit("tg-login-start", clientIp(req), 20, 10 * 60))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const started = await startTelegramLogin(loginLang(body.data.lang));
  if (!started) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const res = NextResponse.json(
    { id: started.id, deeplink: started.deeplink, expiresIn: LOGIN_TTL_SECONDS },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(loginCookieName(started.id), started.secret, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: LOGIN_COOKIE_PATH,
    maxAge: LOGIN_COOKIE_MAX_AGE,
  });
  return res;
}
