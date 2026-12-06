import type { Metadata } from "next";
import ToolGate from "@/components/tools/ToolGate";
import { asLang, pageMetadata } from "@/lib/seo/page-meta";
import { toolIsOn } from "@/lib/seo/tool-meta";

const META = {
  uk: {
    title: "Banana Tarot — жартівливе таро 18+",
    description: "Карти знають, який він. Навіть те, про що соромишся спитати. Жартівлива гра 18+ від Ellen Soul.",
  },
  ru: {
    title: "Banana Tarot — шуточное таро 18+",
    description: "Карты знают, какой он. Даже то, о чём стесняешься спросить. Шуточная игра 18+ от Ellen Soul.",
  },
  en: {
    title: "Banana Tarot — a playful 18+ tarot",
    description: "The cards know what he's like. Even the things you're too shy to ask. A playful 18+ game by Ellen Soul.",
  },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = asLang((await params).lang);
  const { title, description } = META[lang];
  // Розважальний тул 18+: не індексуємо, доки власник не вирішить щодо SEO (і не в sitemap).
  return pageMetadata({ lang, path: "/studio/banana-tarot", title, description, index: false });
}

export default async function BananaTarotLayout({ children }: { children: React.ReactNode }) {
  return <ToolGate id="banana-tarot" on={await toolIsOn("banana-tarot")}>{children}</ToolGate>;
}
