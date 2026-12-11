"use client";

/**
 * The footer's night sky of New Year 2027 (canvas, 2026-12-09): a few gold
 * stars twinkle, and every 30–40 s, while the footer is in view, a shooting
 * star flies by and «Загадайте бажання» shows under the logo for a moment.
 * Days and the text are the admin's (lib/newyear.ts, «Зоряний футер»); the
 * snowflake hides it with the rest of the New Year decor. In «reduced motion»
 * the stars stand still and nothing flies.
 */

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { inLang, type Lang3 } from "@/lib/newyear";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";
import Sparkle from "./Sparkle";

/** Spread over the sides and the top, clear of the text in the middle. */
const STARS = [
  "left-[5%] top-[18%] size-[9px]",
  "left-[13%] top-[62%] size-[6px] [animation-delay:-1.1s]",
  "left-[22%] top-[34%] size-[5px] [animation-delay:-2.2s]",
  "left-[9%] top-[84%] size-[7px] [animation-delay:-0.6s]",
  "left-[30%] top-[10%] size-[6px] [animation-delay:-2.7s]",
  "right-[6%] top-[26%] size-[11px] [animation-delay:-1.7s]",
  "right-[15%] top-[70%] size-[7px] [animation-delay:-0.3s]",
  "right-[24%] top-[14%] size-[6px] [animation-delay:-2.4s]",
  "right-[10%] top-[48%] size-[5px] [animation-delay:-1.4s]",
  "right-[31%] top-[88%] size-[6px] [animation-delay:-0.9s]",
];

/** Seconds between two shooting stars, and before the first one once the footer is in view. */
const EVERY = [30, 40];
const FIRST = [3, 6];
const between = ([a, b]: number[]) => (a + Math.random() * (b - a)) * 1000;

// One flight at a time for the sky and the label under the logo.
interface Flight {
  n: number;
  /** Where it starts, in % of the footer. */
  left: number;
  top: number;
}
let flight: Flight = { n: 0, left: 10, top: 20 };
const watchers = new Set<() => void>();
function watch(changed: () => void) {
  watchers.add(changed);
  return () => {
    watchers.delete(changed);
  };
}
function fly() {
  flight = { n: flight.n + 1, left: 4 + Math.random() * 26, top: 10 + Math.random() * 24 };
  for (const changed of watchers) changed();
}
const useFlight = () => useSyncExternalStore(watch, () => flight, () => flight);

/** Is the sky on for this visitor: its days, or the admin's preview, and not switched off. */
export function useSkyOn(on: boolean): boolean {
  const decorOn = useDecorOn();
  const previewed = useNewYearPreview("sky");
  return decorOn && (on || previewed);
}

/** Behind the footer's content (the footer is `relative overflow-hidden`). */
export function NightSky({ on }: { on: boolean }) {
  const shown = useSkyOn(on);
  const box = useRef<HTMLDivElement>(null);
  const { n, left, top } = useFlight();

  useEffect(() => {
    const el = box.current;
    if (!shown || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = (wait: number) => {
      timer = setTimeout(() => {
        fly();
        next(between(EVERY));
      }, wait);
    };
    // Only while someone can see it.
    const io = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) next(between(FIRST));
    });
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [shown]);

  if (!shown) return null;
  return (
    <div ref={box} aria-hidden data-festive className="pointer-events-none absolute inset-0 z-0 overflow-hidden print:hidden">
      {STARS.map((place) => (
        <Sparkle key={place} className={`absolute fill-[#E8C98A] opacity-80 motion-safe:animate-[ny-twinkle_3.2s_ease-in-out_infinite] ${place}`} />
      ))}
      {n > 0 && (
        <span
          key={n}
          // Where the star starts changes with every flight.
          style={{ left: `${left}%`, top: `${top}%` }}
          className="absolute h-0.5 w-[110px] origin-left rounded-full bg-gradient-to-r from-[rgba(232,201,138,0)] via-[#E8C98A] via-70% to-[#FDFBF7] opacity-0 animate-[ny-shoot_1.1s_ease-in_forwards]"
        />
      )}
    </div>
  );
}

/** «Загадайте бажання» under the footer's logo: its line is kept, the words show after each shooting star. */
export function SkyLabel({ on, label }: { on: boolean; label: Lang3 }) {
  const shown = useSkyOn(on);
  const { language } = useLanguage();
  const { n } = useFlight();
  if (!shown) return null;
  return (
    <p aria-hidden data-festive className="mb-4 h-6 font-display text-base italic leading-6 text-[#E8C98A] print:hidden">
      {n > 0 && (
        <span key={n} className="inline-block opacity-0 animate-[ny-wish_4.1s_ease-in-out_forwards]">
          {inLang(label, language)}
        </span>
      )}
    </p>
  );
}
