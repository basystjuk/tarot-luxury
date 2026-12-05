import type { Language } from "@/lib/i18n/translations";
import { visibleStudioTools } from "@/lib/data/studio-tools";
import { getCachedPublicContent } from "@/lib/public-content";
import StudioPageClient from "./StudioPageClient";

export default async function StudioPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params;
  const lang: Language = raw === "ru" || raw === "en" ? raw : "uk";
  return <StudioPageClient tools={visibleStudioTools(await getCachedPublicContent(), lang)} />;
}
