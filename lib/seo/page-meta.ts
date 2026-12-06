import type { Metadata } from "next";

/**
 * Metadata of one public page in one language (BACKLOG R4, 2026-12-06).
 *
 * Next merges metadata shallowly, segment by segment: a page that sets no
 * `openGraph` takes its parent's whole. So until R4 every page shared the
 * home page's og:url, og:title and twitter:title (114 of the 117 pages in
 * the sitemap): a link to /about in Telegram showed the home page's title.
 * The tool pages set nothing at all and took the studio's title and
 * canonical, which told search engines they were copies of /studio.
 *
 * Every public page builds its metadata here: title, description,
 * canonical, the three languages (hreflang), Open Graph and Twitter.
 */

export const SITE_URL = "https://ellen-soul.com";

export const LANGS = ["uk", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];

/** The URL's language; anything else is Ukrainian, the default. */
export function asLang(raw: string): Lang {
  return raw === "ru" || raw === "en" ? raw : "uk";
}

/** Set in app/[lang]/layout.tsx for every page under it. */
export const BRAND_SUFFIX = " | Ellen Soul";

const OG_LOCALE: Record<Lang, string> = { uk: "uk_UA", ru: "ru_RU", en: "en_US" };

export const OG_IMAGE = {
  url: `${SITE_URL}/og-image.jpg`,
  width: 1200,
  height: 630,
  alt: "Ellen Soul — Tarot Reader",
};

/** Canonical URL and its three language versions; x-default is Ukrainian. */
export function languageAlternates(lang: Lang, path: string): NonNullable<Metadata["alternates"]> {
  return {
    canonical: `${SITE_URL}/${lang}${path}`,
    languages: {
      uk: `${SITE_URL}/uk${path}`,
      ru: `${SITE_URL}/ru${path}`,
      en: `${SITE_URL}/en${path}`,
      "x-default": `${SITE_URL}/uk${path}`,
    },
  };
}

export function pageMetadata({
  lang,
  path,
  title,
  description,
  index = true,
  childTemplate = false,
}: {
  lang: Lang;
  /** After the language: "/about", "/studio/numerology". */
  path: string;
  /** Without the brand: the layout's template adds " | Ellen Soul". */
  title: string;
  description: string;
  /** false: kept out of search (noindex), links still followed. */
  index?: boolean;
  /**
   * true in a layout whose child segments set titles of their own (Soul
   * Studio and its tools). Next hands the title template down one level
   * only, so such a layout repeats it for them; without it the tools' titles
   * went out without the brand.
   */
  childTemplate?: boolean;
}): Metadata {
  const url = `${SITE_URL}/${lang}${path}`;
  // The title template does not reach Open Graph, so the brand goes in here.
  const shared = title + BRAND_SUFFIX;
  return {
    title: childTemplate ? { default: title, template: `%s${BRAND_SUFFIX}` } : title,
    description,
    alternates: languageAlternates(lang, path),
    openGraph: {
      type: "website",
      locale: OG_LOCALE[lang],
      url,
      siteName: "Ellen Soul Tarot",
      title: shared,
      description,
      images: [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title: shared, description },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}
