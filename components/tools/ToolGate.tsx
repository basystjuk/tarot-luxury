"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ALL_TOOL_IDS, type ToolId } from "@/lib/tools-config";
import { useLanguage } from "@/hooks/useLanguage";
import { track } from "@/lib/analytics/posthog";

interface ToolGateProps {
  id: ToolId;
  /** Whether the tool is on in the admin: the layout decides it on the server. */
  on: boolean;
  children: React.ReactNode;
}

/**
 * Wrap a tool page in <ToolGate id="..." on={...}> ... </ToolGate>.
 *
 *   - The layout decides on the server whether the tool is on (R4,
 *     2026-12-06), so a tool that is on renders straight into the page's
 *     HTML and search engines read the tool itself. Before, the gate asked
 *     /api/content in the browser, and the HTML held only a spinner.
 *   - A tool that is off renders a "Coming Soon" stub. Whether the owner's
 *     preview is on is still asked in the browser (/api/content), as before
 *     R4, so the preview logic stays in one place; if it is, the tool shows,
 *     with a small badge so the owner can tell they're looking at a disabled
 *     tool.
 *   - Counts the visit (`tool_viewed`) once the tool is really shown, so the
 *     admin statistics cover every tool without code on its page.
 */
export default function ToolGate({ id, on, children }: ToolGateProps) {
  const { language } = useLanguage();
  const isRu = language === "ru";
  const isEn = language === "en";
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (on) return;
    let cancelled = false;
    fetch("/api/content")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d?.preview) setPreview(true);
      })
      .catch(() => {
        // No answer: the visitor keeps the stub, as without preview.
      });
    return () => {
      cancelled = true;
    };
  }, [on]);

  const open = on || preview;
  useEffect(() => {
    if (open) track("tool_viewed", { tool: id });
  }, [open, id]);

  if (!open) return <ComingSoon language={language} />;

  return (
    <>
      {preview && (
        <div className="fixed top-3 right-3 z-[60] pointer-events-none">
          <div className="bg-[#1C1512] text-[#C4A97A] text-[10px] tracking-[0.18em] uppercase px-3 py-1.5 rounded-full border border-[#C4A97A]/40 shadow-lg">
            {isRu ? "Режим превью" : isEn ? "Preview mode" : "Режим прев'ю"}
          </div>
        </div>
      )}
      {children}
    </>
  );
}

function ComingSoon({ language }: { language: string }) {
  const isRu = language === "ru";
  const isEn = language === "en";
  return (
    <section className="min-h-screen bg-[#FDFBF7] flex items-center justify-center px-6 py-24">
      <div className="max-w-xl w-full text-center">
        <div className="text-6xl mb-8" style={{ fontFamily: "var(--font-cormorant)" }}>
          ✦
        </div>
        <p className="text-[#C4A97A] text-xs tracking-[0.22em] uppercase mb-4">
          {isRu ? "Готовится" : isEn ? "In the works" : "Готується"}
        </p>
        <h1
          className="text-4xl text-[#1C1512] mb-6 leading-tight"
          style={{ fontFamily: "var(--font-cormorant)", fontWeight: 400 }}
        >
          {isRu
            ? "Инструмент скоро появится"
            : isEn
            ? "This tool is coming soon"
            : "Інструмент скоро з'явиться"}
        </h1>
        <p className="text-[#7A6A58] leading-relaxed mb-10">
          {isRu
            ? "Я дорабатываю этот инструмент, чтобы он работал на совесть. Возвращайтесь скоро — а пока загляните в Soul Studio: там уже всё готово."
            : isEn
            ? "I'm polishing this tool so it works the way it should. Come back soon — meanwhile, the rest of Soul Studio is ready for you."
            : "Я допрацьовую цей інструмент, щоб він працював на совість. Повертайтесь скоро — а поки загляньте в Soul Studio: там уже все готово."}
        </p>
        <Link
          href={`/${language}/studio`}
          className="inline-flex items-center gap-2 text-[#B8883A] hover:text-[#1C1512] transition-colors text-sm tracking-wide"
        >
          <ArrowLeft size={15} />
          {isRu ? "В Soul Studio" : isEn ? "Back to Soul Studio" : "До Soul Studio"}
        </Link>
      </div>
    </section>
  );
}

// Re-export helpers so future code can rely on a single import surface.
export { ALL_TOOL_IDS };
export type { ToolId };
