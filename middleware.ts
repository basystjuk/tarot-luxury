// middleware.ts
import { NextRequest, NextResponse } from 'next/server';
import { refreshSupabaseSession } from '@/lib/supabase/middleware';
import { isSameOrigin } from '@/lib/same-origin';

const LOCALES = ['uk', 'ru', 'en'] as const;
type Locale = typeof LOCALES[number];
// Default locale kept inline below; export-time const was unused after Phase В.
const COOKIE_NAME = 'NEXT_LOCALE';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function detectLocale(req: NextRequest): Locale {
  // 1. Check cookie
  const cookie = req.cookies.get(COOKIE_NAME)?.value;
  if (cookie && LOCALES.includes(cookie as Locale)) return cookie as Locale;
  // 2. Accept-Language header
  const acceptLang = req.headers.get('accept-language') ?? '';
  if (acceptLang.toLowerCase().includes('uk')) return 'uk';
  if (acceptLang.toLowerCase().includes('ru')) return 'ru';
  if (acceptLang.toLowerCase().startsWith('en')) return 'en';
  // 3. Default to English for unknown languages
  return 'en';
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ── Writes to the API only from this site's pages (CSRF) ───────────────
  // A page of another site cannot make a visitor's browser change anything
  // here: a POST, PUT, PATCH or DELETE that a browser says comes from another
  // site is refused before any route runs. Requests that are not from a
  // browser page (Telegram's webhook, cron, curl) carry no Origin and pass.
  // On top of the SameSite cookies (R5, 2026-12-06).
  if (pathname.startsWith('/api/') && !SAFE_METHODS.has(req.method) && !isSameOrigin(req)) {
    return NextResponse.json({ error: 'cross_site' }, { status: 403 });
  }

  // ── Supabase session refresh first ─────────────────────────────────────
  // The SSR package needs this on every request so auth cookies don't
  // expire mid-session. The returned response carries fresh cookies; we
  // forward them through any subsequent redirect/locale work.
  const supaResponse = await refreshSupabaseSession(req);

  // Pass through: already has lang prefix, admin, api, _next, static files
  const hasLangPrefix = LOCALES.some(l => pathname.startsWith(`/${l}/`) || pathname === `/${l}`);
  if (hasLangPrefix) {
    // Expose the active locale to the root layout (via a request header) so
    // it can render the correct <html lang="..">. Without this the root
    // layout hard-codes lang="uk" for /ru and /en too, which confuses
    // Google's language clustering → "duplicate, Google chose a different
    // canonical" in Search Console.
    const prefixLocale = LOCALES.find(l => pathname === `/${l}` || pathname.startsWith(`/${l}/`)) as Locale;
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('x-locale', prefixLocale);
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    // Preserve any session cookies Supabase refreshed above, with their
    // attributes. Copying the name and value alone (until R5, 2026-12-06)
    // dropped SameSite and the lifetime: a refreshed session cookie ended with
    // the browser session and, in browsers without a SameSite default, went
    // along with requests from other sites.
    for (const c of supaResponse.cookies.getAll()) res.cookies.set(c);
    return res;
  }
  if (pathname.startsWith('/admin') || pathname.startsWith('/api') || pathname.startsWith('/_next') || pathname.includes('.')) return supaResponse;

  const locale = detectLocale(req);
  const redirectUrl = new URL(`/${locale}${pathname === '/' ? '' : pathname}`, req.url);
  // Preserve trailing slash and search params
  redirectUrl.search = req.nextUrl.search;
  const response = NextResponse.redirect(redirectUrl, 307);
  // Copy any cookies Supabase wrote during session refresh onto the
  // redirect, attributes included (see above).
  for (const c of supaResponse.cookies.getAll()) response.cookies.set(c);
  response.cookies.set(COOKIE_NAME, locale, { path: '/', maxAge: 60 * 60 * 24 * 365 });
  return response;
}

export const config = {
  // `ingest` = the PostHog reverse proxy (next.config rewrites). Proxy runs
  // before rewrites, so without this exclusion event POSTs to /ingest/e/
  // (no dot in the path) were locale-redirected to /<lang>/ingest/e/ and lost.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|images|og-image|ingest).*)'],
};
