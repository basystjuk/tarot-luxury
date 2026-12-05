"use client";

/**
 * Snow over the whole public site. Lives in the root layout, so it keeps
 * falling while the visitor goes from page to page. The snow itself is loaded
 * only when it is needed and only after the page has settled.
 */

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { SnowAmount } from "@/lib/snow";
import { useSnow } from "./useSnow";

/** Runs `start` once the page is loaded and the browser has a free moment. */
function whenAtRest(start: () => void): () => void {
  let timer = 0;
  let idle = 0;
  const wait = () => {
    // Safari has no requestIdleCallback.
    if (window.requestIdleCallback) idle = window.requestIdleCallback(start, { timeout: 1500 });
    else timer = window.setTimeout(start, 400);
  };
  if (document.readyState === "complete") wait();
  else window.addEventListener("load", wait, { once: true });
  return () => {
    window.removeEventListener("load", wait);
    window.clearTimeout(timer);
    window.cancelIdleCallback?.(idle);
  };
}

export default function Snow({ scheduled }: { scheduled: SnowAmount | null }) {
  const { amount, on } = useSnow(scheduled);
  const admin = usePathname()?.startsWith("/admin") ?? false;
  const falls = on && !admin ? amount : null;
  const page = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layers = page.current && header.current && sky.current ? { page: page.current, header: header.current, sky: sky.current } : null;
    if (!falls || !layers) return;
    let gone = false;
    let stop: (() => void) | undefined;
    const cancel = whenAtRest(() => {
      import("./engine")
        .then(({ startSnow }) => {
          if (!gone) stop = startSnow(layers, falls);
        })
        .catch(() => {
          /* decoration: the site works without it */
        });
    });
    return () => {
      gone = true;
      cancel();
      stop?.();
    };
  }, [falls]);

  if (!falls) return null;
  return (
    <>
      {/* Over the page, under its open lists (z-30) and the site header (z-50). */}
      <div ref={page} aria-hidden className="pointer-events-none absolute left-0 top-0 z-20 h-0 w-full overflow-x-clip print:hidden" />
      <canvas ref={sky} aria-hidden className="pointer-events-none fixed left-0 top-0 z-40 h-lvh w-full print:hidden" />
      <div ref={header} aria-hidden className="pointer-events-none fixed left-0 top-0 z-[51] h-0 w-full print:hidden" />
    </>
  );
}
