/**
 * Where to go after signing in, across a trip away from the site.
 *
 * The tools send people to `/account/sign-in?next=/<lang>/studio/…`, so they
 * come back to the tool. Telegram and the email code finish on the sign-in
 * page itself and go there directly. Google and the link in the letter come
 * back through /account/callback, so the page leaves the path in this cookie
 * and the callback reads it. Supabase's list of allowed return addresses is
 * left as it is: the address it returns to stays the same.
 *
 * Never trusted as it is: the callback lets through only a path on this site
 * (lib/safe-redirect.ts).
 */

export const SIGN_IN_NEXT_COOKIE = "es_signin_next";

/** One hour: how long Supabase's link in the letter works by default. */
export const SIGN_IN_NEXT_MAX_AGE = 60 * 60;

/** The cookie's value back as a path (Next.js may or may not decode it). */
export function readSignInNext(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
