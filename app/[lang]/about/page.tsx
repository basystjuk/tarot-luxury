import { getCachedPublicContent } from "@/lib/public-content";
import AboutPageClient, { type AboutTexts } from "./AboutPageClient";

const HERO_PHOTO = "/images/ellen-soul-hero.jpg";

export default async function AboutPage() {
  const about = (await getCachedPublicContent()).about as AboutTexts | undefined;
  return <AboutPageClient photoUrl={HERO_PHOTO} about={about ?? null} />;
}
