import type { Metadata } from "next";
import ToolGate from "@/components/tools/ToolGate";

const SITE_URL = "https://ellen-soul.com";

// Тексти поки лише українською: ru/en — після релізу й тестів (рішення власника 2026-12-01).
const TITLE = "Banana Tarot — жартівливе таро 18+";
const DESCRIPTION = "Карти знають, який він. Навіть те, про що соромишся спитати 🍌 Жартівлива гра 18+ від Ellen Soul.";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: raw } = await params;
  const lang = raw === "ru" ? "ru" : raw === "en" ? "en" : "uk";
  const url = `${SITE_URL}/${lang}/studio/banana-tarot`;
  return {
    title: TITLE,
    description: DESCRIPTION,
    // Розважальний тул 18+: не індексуємо, доки власник не вирішить щодо SEO (і не в sitemap).
    robots: { index: false, follow: true },
    alternates: { canonical: url },
    openGraph: { title: TITLE, description: DESCRIPTION, url, type: "website" },
  };
}

export default function BananaTarotLayout({ children }: { children: React.ReactNode }) {
  return <ToolGate id="banana-tarot">{children}</ToolGate>;
}
