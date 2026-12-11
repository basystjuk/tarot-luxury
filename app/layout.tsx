import type { Metadata } from "next";
import { Cormorant_Garamond, Jost, Noto_Serif_Display } from "next/font/google";
import Script from "next/script";
import { headers } from "next/headers";
import "./globals.css";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ModalProvider } from '@/contexts/ModalContext';
import { PostHogProvider } from '@/components/PostHogProvider';
import BookingModal from '@/components/ui/BookingModal';
import GlobalSchema from '@/components/seo/GlobalSchema';
import { TODAY_HINT_SCRIPT } from '@/app/[lang]/studio/daily-card/_today-hint';
import { COVER_SCRIPT } from '@/lib/tarot/deck';
import QuickContactModal from '@/components/ui/QuickContactModal';
import CelebrationOverlay from '@/components/celebration/CelebrationOverlay';
import BirthdayAtmosphere from '@/components/celebration/BirthdayAtmosphere';
import BrowserSignals from '@/components/celebration/BrowserSignals';
import Snow from '@/components/snow/Snow';
import { EARLY_SNOW_SCRIPT } from '@/components/snow/early';
import Burst from '@/components/newyear/Burst';
import { getCachedPublicContent, getLowestServicePrice } from '@/lib/public-content';
import { normalizeSnow, snowNow } from '@/lib/snow';
import { anyNewYear, newYearToday } from '@/lib/newyear';
// Vercel Analytics disabled — PostHog (Phase Б) is our product analytics
// and Hobby plan's Vercel Analytics has a 1500-event/month cap that's
// useless for any real traffic. Re-enable only if upgrading to Pro AND
// removing PostHog (unlikely).
// import { Analytics } from "@vercel/analytics/next";

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-jost",
  display: "swap",
});

// Numbers and holiday lines of the New Year decor: the countdown, «Карта 2027», the
// burst, the wishes (`font-display`, globals.css). Its digits stand on the line and are
// of one width; Cormorant's drop below it (owner, 2026-12-09). Not preloaded: only that
// decor uses it, so the other pages do not wait for it.
const notoDisplay = Noto_Serif_Display({
  subsets: ["latin", "cyrillic"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-noto-display",
  display: "swap",
  preload: false,
});

// "From $X" follows the admin prices, as in every [lang] layout: this text is
// what pages outside /uk /ru /en (404 etc.) show, and it said $20 at a $30 minimum.
export async function generateMetadata(): Promise<Metadata> {
  const from = await getLowestServicePrice();
  return {
    verification: {
      google: "uOeNH2M5FM74fR_GB7chXlyrt8WdR6RA_fJFnq6l0qM",
    },
    title: {
      default: "Ellen Soul — Таролог онлайн | Розклади таро на відносини",
      template: "%s | Ellen Soul",
    },
    description:
      `Ellen Soul — таролог-емпат з 5+ роками практики та 500+ консультаціями. Розклади таро на відносини, любов, вибір шляху. Онлайн-консультації від ${from}.`,
    keywords: [
      "таролог онлайн",
      "таро консультація",
      "розклад таро на відносини",
      "таро онлайн",
      "таро на любов",
      "таролог",
      "Ellen Soul таро",
      "таро відносини",
      "онлайн таро",
      "розклад таро",
    ],
    authors: [{ name: "Ellen Soul" }],
    creator: "Ellen Soul",
    robots: { index: true, follow: true },
    alternates: {
      canonical: "https://ellen-soul.com",
    },
    openGraph: {
      type: "website",
      locale: "uk_UA",
      url: "https://ellen-soul.com",
      siteName: "Ellen Soul Таро",
      title: "Ellen Soul — Таролог онлайн | Розклади таро на відносини",
      description:
        `Таролог-емпат з 5+ роками практики. Розклади на відносини, любов, вибір шляху. Онлайн від ${from}.`,
      images: [
        {
          url: "https://ellen-soul.com/og-image.jpg",
          width: 1200,
          height: 630,
          alt: "Ellen Soul — таролог онлайн",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Ellen Soul — Таролог онлайн",
      description: `Розклади таро на відносини, любов та вибір шляху. Онлайн від ${from}.`,
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Locale comes from middleware (x-locale request header) so /ru and /en
  // render <html lang="ru|en"> instead of always "uk". Defaults to uk for
  // routes without a locale prefix (e.g. /admin).
  const [hdrs, content] = await Promise.all([headers(), getCachedPublicContent()]);
  const snow = snowNow(content.snow);
  const snowConfig = normalizeSnow(content.snow);
  // Garland, sleigh and snowman: on the same days as the snow, unless switched off in the admin.
  const decor = snowConfig.decor;
  const garland = { wave: snowConfig.garlandWave, bright: snowConfig.garlandBright };
  // New Year 2027 (lib/newyear.ts): the logo's shine, the footer's sky and wishes, the burst.
  const newYear = newYearToday(content.newyear);
  // The snowflake in the header turns off all the New Year decor, so it is there
  // while any of it is on, not only on the snow days.
  const festive = snow !== null || anyNewYear(newYear);
  const xLocale = hdrs.get("x-locale");
  const lang = xLocale === "ru" || xLocale === "en" ? xLocale : "uk";
  return (
    <html
      lang={lang}
      className={`${cormorant.variable} ${jost.variable} ${notoDisplay.variable} h-full antialiased`}
      // Smooth scrolling (globals.css) is for scrolls within a page: Next 16 jumps to
      // the top of a new page at once only with this attribute (BACKLOG W25).
      data-scroll-behavior="smooth"
    >
      <head>
        {/* Daily card: when today's card is already in this browser, hides the
            form before the first paint (BACKLOG W24). Does nothing on other pages. */}
        <script dangerouslySetInnerHTML={{ __html: TODAY_HINT_SCRIPT }} />
        {/* The deck's back the visitor picked («Стандартна»): shown from the first paint,
            before the page has read the choice (lib/tarot/deck.ts). */}
        <script dangerouslySetInnerHTML={{ __html: COVER_SCRIPT }} />
        {/* Snow switched off by the visitor: hides the New Year decor before the first
            paint; on the visit's first page lets the garland light up as a wave
            (components/snow/early.ts). */}
        <script dangerouslySetInnerHTML={{ __html: EARLY_SNOW_SCRIPT }} />
        {/* dns-prefetch only: GTM/GA are deferred (strategy=lazyOnload), full
            preconnect would waste connection budget for the LCP critical path.
            next/font handles font preconnects automatically; Blob is fetched
            server-side via the Next.js image optimiser (same-origin to browser). */}
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.google-analytics.com" />
        <GlobalSchema />
      </head>
      <body className="min-h-full flex flex-col bg-[#FDFBF7] text-[#1C1512]">
        <PostHogProvider>
          <LanguageProvider>
            <ModalProvider>
              <Header snow={snow} decor={decor} festive={festive} garland={garland} logo={newYear.logo} />
              <main className="flex-1">{children}</main>
              <Footer snow={snow} decor={decor} logo={newYear.logo} sky={newYear.sky} wishes={newYear.wishes} />
              <BookingModal />
              <QuickContactModal />
              <BirthdayAtmosphere />
              <CelebrationOverlay />
              <BrowserSignals />
              <Snow scheduled={snow} />
              <Burst burst={newYear.burst} />
            </ModalProvider>
          </LanguageProvider>
        </PostHogProvider>
        {/* <Analytics />  — see import comment above */}
        <Script src="https://www.googletagmanager.com/gtag/js?id=G-CMP800PXJZ" strategy="lazyOnload" />
        <Script id="google-analytics" strategy="lazyOnload">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-CMP800PXJZ');
        `}</Script>
      </body>
    </html>
  );
}
