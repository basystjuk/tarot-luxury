"use client";

/**
 * Soul Studio tools on the home page. Up to three tools stand still in the
 * centre; from four on it is an infinite (looping) horizontal strip with
 * prev/next buttons AND native swipe/scroll.
 *
 * Loop technique: render the list several times and start at the second copy.
 * The copies look the same, so when the strip has come to rest in another copy it
 * moves back by whole copies and nobody sees it. That only works if the move is
 * instant: the strip must not get `scroll-smooth`.
 */

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { StudioToolItem } from "@/lib/data/studio-tools";
import { scrollMotion } from "@/lib/motion";

/** This many cards fit next to each other, so there is nothing to scroll. */
const STATIC_MAX = 3;

function ToolCard({ tool, openLabel }: { tool: StudioToolItem; openLabel: string }) {
  return (
    <Link href={tool.href} className="group block h-full">
      <div className="h-full flex flex-col p-7 rounded-2xl border border-[rgba(196,169,122,0.2)] bg-white/60 hover:bg-white/90 hover:border-[rgba(196,169,122,0.4)] transition-all duration-300 shadow-sm">
        <div
          className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${tool.accent} flex items-center justify-center text-white text-2xl mb-5 transition-transform duration-300 group-hover:scale-110`}
          style={{ fontFamily: "var(--font-cormorant)" }}
        >
          {tool.glyph}
        </div>
        <span className="text-xs text-[#C4A97A] tracking-[0.15em] uppercase mb-2" style={{ fontFamily: "var(--font-jost)" }}>
          {tool.subtitle}
        </span>
        <h3
          className="text-2xl text-[#1C1512] mb-3 group-hover:text-[#B8883A] transition-colors"
          style={{ fontFamily: "var(--font-cormorant)", fontWeight: 500 }}
        >
          {tool.title}
        </h3>
        <p className="text-[#7A6A58] text-sm leading-relaxed flex-1 mb-5">{tool.desc}</p>
        <div className="flex items-center gap-2 text-[#C4A97A] text-sm mt-auto">
          {openLabel}
          <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </Link>
  );
}

export default function ToolsCarousel({ tools, openLabel }: { tools: StudioToolItem[]; openLabel: string }) {
  if (tools.length > STATIC_MAX) return <Carousel tools={tools} openLabel={openLabel} />;
  return (
    <div className="flex flex-wrap justify-center gap-5">
      {tools.map((tool) => (
        <div key={tool.id} className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[22rem]">
          <ToolCard tool={tool} openLabel={openLabel} />
        </div>
      ))}
    </div>
  );
}

/** Where the strip has to be scrolled to so that this card stands first, px. */
function placeOf(strip: HTMLElement, card: number): number {
  const padding = parseFloat(getComputedStyle(strip).scrollPaddingLeft) || 0;
  return strip.scrollLeft + strip.children[card].getBoundingClientRect().left - strip.getBoundingClientRect().left - padding;
}

/** The card that stands first now (the nearest one while the strip moves). */
function firstCard(strip: HTMLElement): number {
  const start = placeOf(strip, 0);
  return Math.round((strip.scrollLeft - start) / (placeOf(strip, 1) - start));
}

function Carousel({ tools, openLabel }: { tools: StudioToolItem[]; openLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const count = tools.length;
  // After the second copy there must be at least as many cards as a computer shows at once (4 and a bit).
  const rendered = Array.from({ length: Math.ceil(2 + 5 / count) }, () => tools).flat();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Tool number one first, also after the window got another width.
    let width = 0;
    const size = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      el.scrollLeft = placeOf(el, count);
    });
    size.observe(el);

    // Back to the second copy as soon as the strip rests, but never under a finger.
    let rest = 0;
    let held = false;
    const toSecondCopy = () => {
      const away = Math.floor(firstCard(el) / count) - 1;
      if (away) el.scrollLeft -= away * (placeOf(el, count) - placeOf(el, 0));
    };
    const settle = () => {
      window.clearTimeout(rest);
      if (!held) rest = window.setTimeout(toSecondCopy, 120);
    };
    const hold = (e: TouchEvent) => {
      held = e.touches.length > 0;
      settle();
    };
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    el.addEventListener("scroll", settle, options);
    el.addEventListener("touchstart", hold, options);
    el.addEventListener("touchend", hold, options);
    el.addEventListener("touchcancel", hold, options);

    return () => {
      size.disconnect();
      listeners.abort();
      window.clearTimeout(rest);
    };
  }, [count]);

  const step = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    // Counted from the cards, not from where the strip is: Safari rounds that to whole pixels, step after step.
    const next = Math.min(Math.max(firstCard(el) + dir, 0), rendered.length - 1);
    el.scrollTo({ left: placeOf(el, next), behavior: scrollMotion() });
  };

  return (
    <div className="relative">
      {/* Prev / Next controls */}
      <button
        type="button" aria-label="Previous" onClick={() => step(-1)}
        className="absolute -left-5 lg:-left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 border border-[rgba(196,169,122,0.4)] text-[#9A6E28] shadow-md flex items-center justify-center hover:bg-white hover:scale-105 transition-all"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button" aria-label="Next" onClick={() => step(1)}
        className="absolute -right-5 lg:-right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/90 border border-[rgba(196,169,122,0.4)] text-[#9A6E28] shadow-md flex items-center justify-center hover:bg-white hover:scale-105 transition-all"
      >
        <ChevronRight size={20} />
      </button>

      <div className="-mx-6 lg:mx-0">
        <div
          ref={ref}
          className="flex gap-5 overflow-x-auto snap-x snap-mandatory px-6 scroll-px-6 lg:scroll-px-0 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {rendered.map((tool, i) => (
            <div key={`${tool.href}-${i}`} className="snap-start flex-shrink-0 w-[78vw] sm:w-[44vw] lg:w-[calc(25%-1rem)]">
              <ToolCard tool={tool} openLabel={openLabel} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
