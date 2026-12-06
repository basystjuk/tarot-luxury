/**
 * A path on this site to open after signing in, or `fallback`.
 *
 * The address comes from the link, and anyone can write a link: without this
 * check, a genuine sign-in email could end on another site that looks like
 * this one (R5, 2026-12-06). So only a plain path gets through, never another
 * site (`https://…`, `//host`, `/\host`), never a scheme such as
 * `javascript:`. Tabs and line breaks are refused as well, because URL
 * parsing drops them: `/\t/host` would turn into `//host`.
 */
export function safeNextPath(next: string | null | undefined, fallback: string): string {
  if (!next || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;
  const base = "https://ellen-soul.invalid";
  try {
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
