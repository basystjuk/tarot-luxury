/**
 * Auth callback — exchanges the `?code=` param from a magic-link email or
 * from Google for a session cookie, then redirects to /account.
 *
 * Supabase appends the code automatically when the user clicks the email
 * link or comes back from Google. After exchange the session cookie is set on
 * the response and subsequent requests treat the user as authenticated.
 *
 * Where to go: `?next=`, else the path the sign-in page left in a cookie
 * (lib/auth/sign-in-next.ts), else the cabinet. Google sends `?error=` when the
 * person cancels: back to the sign-in page, which says so.
 */

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/safe-redirect";
import { readSignInNext, SIGN_IN_NEXT_COOKIE } from "@/lib/auth/sign-in-next";

const LANGS = new Set(["uk", "ru", "en"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ lang: string }> }) {
  // Every address below is built from these two, and both come from the link,
  // so neither may lead off the site: the language must be one of ours, and
  // `next` a path on this site (R5, 2026-12-06).
  const raw = (await ctx.params).lang;
  const lang = LANGS.has(raw) ? raw : "uk";
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safeNextPath(
    url.searchParams.get("next") ?? readSignInNext(req.cookies.get(SIGN_IN_NEXT_COOKIE)?.value),
    `/${lang}/account`,
  );
  // The cookie is read once: whatever happens here, it is done. Deleted by a
  // date in the past: when Supabase writes its own cookies in the same
  // response, Next.js merges ours back without `Max-Age=0` (seen locally,
  // Next 16.4), and the cookie would stay, empty.
  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, req.url));
    if (req.cookies.has(SIGN_IN_NEXT_COOKIE)) res.cookies.set(SIGN_IN_NEXT_COOKIE, "", { path: "/", expires: new Date(0) });
    return res;
  };

  // Back to the sign-in page, still knowing where the person was going.
  const signIn = (err?: string) => {
    const query = new URLSearchParams();
    if (err) query.set("err", err);
    if (next !== `/${lang}/account`) query.set("next", next);
    const q = query.toString();
    return go(`/${lang}/account/sign-in${q ? `?${q}` : ""}`);
  };

  if (!code) {
    return signIn(url.searchParams.has("error") ? "oauth" : undefined);
  }

  const supa = await getSupabaseServer();
  if (!supa) {
    return signIn();
  }
  const { error } = await supa.auth.exchangeCodeForSession(code);
  if (error) {
    return signIn("exchange");
  }
  return go(next);
}
