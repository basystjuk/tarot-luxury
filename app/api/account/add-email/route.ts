/**
 * POST /api/account/add-email — «Пошта для входу»: an address for an account
 * made by signing in with Telegram (C24), and one account where the person
 * had two (C25).
 * Owner, 2026-12-09.
 *
 *   { step: "send", email, lang }  → Supabase sends its letter with a code.
 *   { step: "verify", email, code } → the code proves the address is theirs.
 *
 * Such an account has a placeholder address (lib/auth/telegram-login-shared.ts),
 * and Supabase's own «change the address» cannot be used: with «Secure email
 * change» on (it is), it also writes to the old address, which nobody gets.
 * So the code is asked the way the sign-in page asks it, by a sign-in to the
 * new address, made here without touching this browser's session. Nobody
 * had the address: Supabase makes an account for it. Somebody had: that is
 * the person's own account from before. Either way, once the code is right,
 * everything of the Telegram account moves into the account of the address
 * (migration 0012, lib/account/merge.ts), Telegram included, this browser is
 * signed in to it, and the Telegram account is deleted.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAnon } from "@/lib/supabase/anon";
import { isTelegramLoginEmail } from "@/lib/auth/telegram-login-shared";
import { emailRedirectFor } from "@/lib/auth/email-redirect";
import { mergeAccountInto } from "@/lib/account/merge";
import { blockedResponse } from "@/lib/account/blocked";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isSameOrigin, readJsonBody } from "@/lib/request-limits";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("forbidden", 403);
  const supa = await getSupabaseServer();
  const anon = getSupabaseAnon();
  if (!supa || !anon) return fail("not_configured", 503);
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return fail("unauthenticated", 401);
  // Only an account made by Telegram: any other already has its address.
  if (!isTelegramLoginEmail(user.email)) return fail("has_email", 409);
  // A blocked account changes nothing (lib/account/blocked.ts).
  const blocked = await blockedResponse(supa, user.id);
  if (blocked) return blocked;

  const read = await readJsonBody<{ step?: unknown; email?: unknown; lang?: unknown; code?: unknown }>(req, 1024);
  if (read.deny) return read.deny;
  const body = read.data;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 254 || isTelegramLoginEmail(email)) return fail("bad_email", 400);

  if (body.step === "send") {
    // Supabase limits letters too; this keeps one account from asking for many.
    if (!(await consumeRateLimit("add-email-send", user.id, 6, 60 * 60))) return fail("rate", 429);
    const { error } = await anon.auth.signInWithOtp({
      email,
      // Its language comes from this address (lib/auth/email-redirect.ts).
      options: { shouldCreateUser: true, emailRedirectTo: emailRedirectFor(req.nextUrl.origin, body.lang) },
    });
    if (error) {
      console.error("[add-email] send failed:", error.code ?? error.status);
      return fail(error.status === 429 ? "rate" : "send_failed", error.status === 429 ? 429 : 502);
    }
    return NextResponse.json({ ok: true });
  }

  if (body.step === "verify") {
    const code = typeof body.code === "string" ? body.code.replace(/\D/g, "") : "";
    if (code.length < 6 || code.length > 10) return fail("bad_code", 400);
    if (!(await consumeRateLimit("add-email-verify", user.id, 10, 60 * 60))) return fail("rate", 429);

    const { data, error } = await anon.auth.verifyOtp({ email, token: code, type: "email" });
    const target = data?.user;
    const session = data?.session;
    if (error || !target || !session) {
      return fail(error?.status === 429 ? "rate" : "bad_code", error?.status === 429 ? 429 : 400);
    }
    if (target.id !== user.id) {
      const merged = await mergeAccountInto(user.id, target.id);
      if (!merged.ok) return fail(merged.reason === "not_migrated" ? "not_ready" : "merge_failed", merged.reason === "not_migrated" ? 503 : 500);
    }
    // This browser now belongs to the account of the address.
    const { error: sessionError } = await supa.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (sessionError) console.error("[add-email] switching the session failed:", sessionError.code ?? sessionError.status);
    return NextResponse.json({ ok: true, signedIn: !sessionError });
  }

  return fail("bad_request", 400);
}
