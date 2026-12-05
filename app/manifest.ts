/**
 * PWA manifest (Phase M12).
 *
 * Lets users install Ellen Soul as an app. (It also enabled browser
 * notifications until they were removed on 2026-12-05; Telegram is the only
 * notification channel now.)
 *
 * Icons: the brand mark (gold Cormorant "E" in a gold ring on cream-50),
 * same artwork as app/icon.svg and app/favicon.ico.
 */

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ellen Soul — Тарологічна студія",
    short_name: "Ellen Soul",
    description: "Особистий гороскоп, натальна карта, нумерологія, таро та місячний провідник.",
    start_url: "/uk/studio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0e0b09",
    theme_color: "#0e0b09",
    lang: "uk",
    categories: ["lifestyle", "education"],
    icons: [
      { src: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
