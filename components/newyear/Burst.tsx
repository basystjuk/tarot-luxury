"use client";

/**
 * The gold burst at midnight (canvas, 2026-12-09): thin gold rays open like a
 * dandelion and melt in 2.5 s, leaving the greeting «З Новим 2027 роком»
 * (Noto Serif Display, the countdown's text). Once a person, no sound, no
 * repeats: on the first page they open after their own midnight — any page —
 * or at midnight itself if a page is open then. The days are the admin's
 * (lib/newyear.ts), counted in the visitor's own calendar (the zone from their
 * account, else the browser's); the snowflake turns it off. `?ny=burst` (the
 * admin's preview) plays it on every page load and remembers nothing.
 */

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { useProfile } from "@/hooks/useProfile";
import { NEW_YEAR, inLang, midnightIn, shiftDay, validZone, type NewYearToday } from "@/lib/newyear";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";
import { syncClock, worldNow } from "./clock";

/** localStorage: the year whose burst this browser has seen. */
const SEEN = "ellen_ny_burst";
const LENGTH = 6_000;
/** The page must be open at most a day before midnight to wait for it. */
const WAIT_AT_MOST = 86_400_000;

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN) === String(NEW_YEAR);
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN, String(NEW_YEAR));
  } catch {
    /* without storage it may come again on another page: still without sound */
  }
}

/** 24 rays, long and short in turn, every 15°. */
const RAYS = Array.from({ length: 24 }, (_, i) => ({ angle: i * 15, long: i % 2 === 0 }));

export default function Burst({ burst }: { burst: NewYearToday["burst"] }) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const decorOn = useDecorOn();
  const previewed = useNewYearPreview("burst");
  const { profile } = useProfile();
  const zone = validZone(profile?.tz);
  const [playing, setPlaying] = useState(false);
  const allowed = decorOn && !pathname?.startsWith("/admin");
  const { on, startDate, endDate } = burst;

  useEffect(() => {
    if (!allowed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const play = (remember: boolean) => {
      if (remember) markSeen();
      setPlaying(true);
    };
    // A tab in the background would spend it unseen: it waits until the visitor looks.
    const onVisible = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", onVisible);
      if (!seen()) play(true);
    };
    const playWhenSeen = () => {
      if (document.hidden) document.addEventListener("visibilitychange", onVisible);
      else play(true);
    };
    if (previewed) {
      // After the page has settled, so that the preview is seen.
      timer = setTimeout(() => play(false), 400);
    } else if (on && startDate && endDate && !seen()) {
      void syncClock().then(() => {
        if (cancelled) return;
        const start = midnightIn(startDate, zone);
        const end = midnightIn(shiftDay(endDate, 1), zone);
        const now = worldNow();
        if (now >= end) return;
        if (now >= start) playWhenSeen();
        else if (start - now <= WAIT_AT_MOST) timer = setTimeout(() => !seen() && playWhenSeen(), start - now);
      });
    }
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [allowed, previewed, on, startDate, endDate, zone]);

  // Its own timer: the account's zone may arrive while it plays, and that restarts the effect above.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(false), LENGTH);
    return () => clearTimeout(timer);
  }, [playing]);

  if (!playing || !allowed) return null;
  return (
    <div data-festive className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center print:hidden">
      <div className="relative flex aspect-[416/216] w-[min(92vw,520px)] items-center justify-center">
        <div aria-hidden className="ny-glow absolute -inset-[12%] bg-[radial-gradient(closest-side,rgba(253,251,247,0.94),rgba(253,251,247,0.7)_45%,rgba(253,251,247,0))]" />
        <svg aria-hidden viewBox="-208 -112 416 216" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <radialGradient id="ny-burst-flash">
              <stop offset="0" stopColor="#FDFBF7" />
              <stop offset="0.4" stopColor="#E8C98A" stopOpacity="0.8" />
              <stop offset="1" stopColor="#E8C98A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="ny-flash" cx="0" cy="0" r="22" fill="url(#ny-burst-flash)" />
          {RAYS.map(({ angle, long }) => (
            <g key={angle} transform={`rotate(${angle})`}>
              {/* A path, not a line: pathLength on <line> is newer, and the ray is drawn by its dash of length 1. */}
              <path className="ny-ray" d={`M0 -12V${long ? -86 : -62}`} pathLength={1} fill="none" stroke="#D4A853" strokeWidth="1.3" strokeLinecap="round" />
              <circle className="ny-spark" cx="0" cy={long ? -92 : -68} r={long ? 2.2 : 1.6} fill="#E8C98A" />
            </g>
          ))}
        </svg>
        <p role="status" className="ny-hello relative px-4 text-center font-display text-[clamp(1.5rem,6vw,1.75rem)] leading-[1.2] text-[#9A6E28]">
          {inLang(burst.greeting, language)}
        </p>
      </div>
    </div>
  );
}
