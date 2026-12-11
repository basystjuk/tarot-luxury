import type { Language } from "@/lib/i18n/translations";
import { visibleStudioTools } from "@/lib/data/studio-tools";
import { getCachedPublicContent, getPublicServices } from "@/lib/public-content";
import { newYearToday } from "@/lib/newyear";
import { normalizeSnow, snowNow } from "@/lib/snow";
import HomePageClient from "./HomePageClient";

// Hero photo is served as a static asset (4 pre-generated sizes in /public).
// Blob-uploaded admin photos are intentionally NOT used for the hero — direct
// Blob URLs require a healthy public store, and using /_next/image to proxy
// them adds 1-2s LCP delay on cold paths. To swap the hero photo, replace
// public/images/ellen-soul-hero-{280,310,560,620}.jpg via git.
const HERO_PHOTO = "/images/ellen-soul-hero.jpg";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params;
  const lang: Language = raw === "ru" || raw === "en" ? raw : "uk";
  // The same cards as in Soul Studio: one list, one order, set in the admin.
  const content = await getCachedPublicContent();
  const tools = visibleStudioTools(content, lang);
  return (
    <HomePageClient
      photoUrl={HERO_PHOTO}
      tools={tools}
      services={await getPublicServices()}
      newYear={newYearToday(content.newyear)}
      snow={snowNow(content.snow)}
      decor={normalizeSnow(content.snow).decor}
    />
  );
}
