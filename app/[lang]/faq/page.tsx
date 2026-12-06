import { getPublicFaq } from "@/lib/public-content";
import { asLang } from "@/lib/seo/page-meta";
import FaqPageClient from "./FaqPageClient";

export default async function FaqPage({ params }: { params: Promise<{ lang: string }> }) {
  const lang = asLang((await params).lang);
  // The same list as the FAQ markup in layout.tsx, so the two never differ.
  return <FaqPageClient key={lang} items={await getPublicFaq(lang)} />;
}
