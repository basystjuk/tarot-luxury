import type { ReactNode } from "react";
import ToolGate from "@/components/tools/ToolGate";
import ToolSchema from "@/components/seo/ToolSchema";
import { asLang } from "@/lib/seo/page-meta";
import { toolIsOn, toolMetadata } from "@/lib/seo/tool-meta";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return toolMetadata("horoscope", (await params).lang);
}

export default async function HoroscopeLayout({
  children, params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const lang = asLang((await params).lang);
  // Decided on the server (R4): a tool that is on comes in the page's HTML,
  // which is what search engines read, instead of a spinner and a request.
  const on = await toolIsOn("horoscope");
  return (
    <>
      {on && <ToolSchema id="horoscope" lang={lang} />}
      <ToolGate id="horoscope" on={on}>{children}</ToolGate>
    </>
  );
}
