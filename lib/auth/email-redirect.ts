/**
 * The address Supabase's sign-in letter belongs to (C23, 2026-12-09).
 *
 * Every request for a code passes it as `emailRedirectTo`, and the letter in
 * Supabase picks its language by comparing `{{ .RedirectTo }}` with exactly
 * these strings on ellen-soul.com (supabase/templates/build.mjs; `npm test`
 * checks the two agree). Change the shape here, and the template must be
 * rebuilt and pasted into Supabase again, or every letter turns Ukrainian.
 * Shared by the browser and the server.
 */

export type LetterLang = "uk" | "ru" | "en";

export function letterLang(value: unknown): LetterLang {
  return value === "ru" || value === "en" ? value : "uk";
}

/** `https://ellen-soul.com/ru/account/callback` for `ru` on the live site. */
export function emailRedirectFor(origin: string, lang: unknown): string {
  return `${origin}/${letterLang(lang)}/account/callback`;
}
