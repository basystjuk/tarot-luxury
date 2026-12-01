import type { Metadata } from "next";
import ToolGate from "@/components/tools/ToolGate";

const SITE_URL = "https://ellen-soul.com";

const META = {
  uk: {
    title: "Banana Tarot — жартівливе таро 18+",
    description: "Карти знають, який він. Навіть те, про що соромишся спитати 🍌 Жартівлива гра 18+ від Ellen Soul.",
  },
  ru: {
    title: "Banana Tarot — шуточное таро 18+",
    description: "Карты знают, какой он. Даже то, о чём стесняешься спросить 🍌 Шуточная игра 18+ от Ellen Soul.",
  },
  en: {
    title: "Banana Tarot — a playful 18+ tarot",
    description: "The cards know what he's like. Even the things you're too shy to ask 🍌 A playful 18+ game by Ellen Soul.",
  },
} as const;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: raw } = await params;
  const lang = raw === "ru" ? "ru" : raw === "en" ? "en" : "uk";
  const url = `${SITE_URL}/${lang}/studio/banana-tarot`;
  const { title, description } = META[lang];
  return {
    title,
    description,
    // Розважальний тул 18+: не індексуємо, доки власник не вирішить щодо SEO (і не в sitemap).
    robots: { index: false, follow: true },
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website" },
  };
}

export default function BananaTarotLayout({ children }: { children: React.ReactNode }) {
  return <ToolGate id="banana-tarot">{children}</ToolGate>;
}
