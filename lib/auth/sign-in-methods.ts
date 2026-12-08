/**
 * Which ways to sign in the site offers (owner 2026-12-07): Telegram first,
 * then Google, then email with a code. A way shows only when it works, so
 * nobody meets a button that leads to an error:
 *
 *   - Telegram: the bot and the database are set up (lib/auth/telegram-login).
 *     Whether migration 0011 is applied shows on the page itself: the button
 *     hides when an attempt cannot be started.
 *   - Google: switched on in Supabase (Authentication → Sign In / Providers).
 *     Read from Supabase's public auth settings, which the anon key may read,
 *     at most every 5 minutes.
 *   - Email: always; Supabase sends the letter with the code and the link.
 */

import { isTelegramLoginConfigured } from "./telegram-login";

export type SignInMethods = { telegram: boolean; google: boolean };

type AuthSettings = { external?: Record<string, boolean> };

/** Supabase's `/auth/v1/settings`, or null when it cannot be read. */
export async function supabaseAuthSettings(): Promise<AuthSettings | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anon },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn("[sign-in] Supabase auth settings:", res.status);
      return null;
    }
    return (await res.json()) as AuthSettings;
  } catch {
    console.warn("[sign-in] Supabase auth settings: no answer");
    return null;
  }
}

export async function availableSignInMethods(): Promise<SignInMethods> {
  const settings = await supabaseAuthSettings();
  return {
    telegram: isTelegramLoginConfigured(),
    google: settings?.external?.google === true,
  };
}
