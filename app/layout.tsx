import type { Metadata } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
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
import QuickContactModal from '@/components/ui/QuickContactModal';
import CelebrationOverlay from '@/components/celebration/CelebrationOverlay';
import BirthdayAtmosphere from '@/components/celebration/BirthdayAtmosphere';
import BrowserSignals from '@/components/celebration/BrowserSignals';
import Snow from '@/components/snow/Snow';
import { getCachedPublicContent, getLowestServicePrice } from '@/lib/public-content';
import { normalizeSnow, snowNow } from '@/lib/snow';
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
  // Garland, sleigh and snowman: on the same days as the snow, unless switched off in the admin.
  const decor = normalizeSnow(content.snow).decor;
  const xLocale = hdrs.get("x-locale");
  const lang = xLocale === "ru" || xLocale === "en" ? xLocale : "uk";
  return (
    <html
      lang={lang}
      className={`${cormorant.variable} ${jost.variable} h-full antialiased`}
      // Smooth scrolling (globals.css) is for scrolls within a page: Next 16 jumps to
      // the top of a new page at once only with this attribute (BACKLOG W25).
      data-scroll-behavior="smooth"
    >
      <head>
        {/* Daily card: when today's card is already in this browser, hides the
            form before the first paint (BACKLOG W24). Does nothing on other pages. */}
        <script dangerouslySetInnerHTML={{ __html: TODAY_HINT_SCRIPT }} />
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
              <Header snow={snow} decor={decor} />
              <main className="flex-1">{children}</main>
              <Footer snow={snow} decor={decor} />
              <BookingModal />
              <QuickContactModal />
              <BirthdayAtmosphere />
              <CelebrationOverlay />
              <BrowserSignals />
              <Snow scheduled={snow} />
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
