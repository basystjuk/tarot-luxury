import type { NextConfig } from "next";
import deck from "./lib/tarot/deck.json";

// ── PostHog defaults baked at build time ────────────────────────────────────
// `NEXT_PUBLIC_*` env vars are inlined into the client bundle by design and
// visible to every visitor (PostHog officially supports this — see
// https://posthog.com/docs/libraries/js). We ship the project key as a build-
// time default so analytics work without any Vercel env-var configuration.
//
// If you ever rotate the key or fork the project, just override via Vercel
// env vars — Vercel env values take priority over this default.
const POSTHOG_KEY_DEFAULT  = "phc_qoKe2aS3cw2kEsxnja8JpeXqRckn8WmRU3b9aT7QkVbe";
const POSTHOG_HOST_DEFAULT = "/ingest"; // reverse-proxy via the rewrites below

// ── Supabase project defaults (Phase В) ─────────────────────────────────────
// URL + anon key are public by Supabase's security model — every Supabase
// SDK call from the browser sends them, and Row Level Security on the
// database side enforces who can read/write what. Baking them in means
// no Vercel env-var setup is required for the auth/profile cabinet to work.
// SUPABASE_SERVICE_ROLE_KEY is the real secret and is NEVER baked here —
// it stays in Vercel env only.
const SUPABASE_URL_DEFAULT  = "https://mkwchhvaaycmuvlsitfn.supabase.co";
const SUPABASE_ANON_DEFAULT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rd2NoaHZhYXljbXV2bHNpdGZuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk3MDUwMTYsImV4cCI6MjA5NTI4MTAxNn0.I4oLt7KTaN_GPGWgWNf4F_Nlgr2QIaWt32MunQOm2OY";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_POSTHOG_KEY:       process.env.NEXT_PUBLIC_POSTHOG_KEY       ?? POSTHOG_KEY_DEFAULT,
    NEXT_PUBLIC_POSTHOG_HOST:      process.env.NEXT_PUBLIC_POSTHOG_HOST      ?? POSTHOG_HOST_DEFAULT,
    NEXT_PUBLIC_SUPABASE_URL:      process.env.NEXT_PUBLIC_SUPABASE_URL      ?? SUPABASE_URL_DEFAULT,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? SUPABASE_ANON_DEFAULT,
    // The Telegram channel is not here: the server reads it at run time
    // (lib/telegram/bot.ts), and the pages do not need it.
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "ellen-soul.com" },
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
    // WebP only — AVIF encoding on Vercel free tier first-hit takes 5–10s
    // and blows up LCP. WebP first-hit is sub-second.
    formats: ["image/webp"],
    // 30-day cache for optimised images. Tarot card art + blog photography
    // is effectively immutable, so a longer TTL slashes our Image
    // Optimization quota on Hobby plan (5K sources/month). The cache
    // resets on each deploy regardless, so a stale image is impossible.
    minimumCacheTTL: 2_592_000,
  },
  reactStrictMode: true,
  compress: true,
  // The deck before 2026-12-11 lay in /tarot/NN.webp (and unused NN.jpg). Tabs opened before the
  // release and links from search still ask for those files: they get the same card of the
  // site's deck now (lib/tarot/deck.ts).
  async redirects() {
    return [
      { source: "/tarot/:card(\\d{2}).:ext(webp|jpg)", destination: `/tarot/${deck.id}/:card.webp`, permanent: true },
    ];
  },
  // Reverse-proxy PostHog through /ingest so ad-blockers don't strip
  // analytics requests. The SDK is configured with `api_host: "/ingest"`,
  // so all event POSTs hit our own origin and we forward them to PostHog
  // EU. The /static/* rewrite covers the SDK bootstrap files.
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*",        destination: "https://eu.i.posthog.com/:path*" },
      { source: "/ingest/decide",        destination: "https://eu.i.posthog.com/decide" },
    ];
  },
  // Baseline security headers. Framing is blocked for the admin panel and the
  // account pages (clickjacking: another site could show them in a frame and
  // trick a click on «Видалити профіль»); the public site stays embeddable
  // for third-party tools such as analytics heatmap overlays.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
      {
        // `:path*` also matches /uk/account itself (R5, 2026-12-06).
        source: "/:lang(uk|ru|en)/account/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
  // Required when reverse-proxying PostHog through Next.js rewrites — the
  // SDK relies on exact paths without trailing-slash redirects.
  skipTrailingSlashRedirect: true,
  experimental: {
    // Tree-shake icons and Radix subpackages.
    // framer-motion EXCLUDED — its package structure conflicts with optimizePackageImports
    // and can cause large TBT regressions.
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-accordion",
      "@radix-ui/react-dialog",
      "@radix-ui/react-scroll-area",
      "@radix-ui/react-tabs",
    ],
  },
};

export default nextConfig;
