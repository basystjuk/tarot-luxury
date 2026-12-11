"use client";

/**
 * Підвіски на першому екрані головної («Новий рік 2027», погоджено з
 * власником 2026-12-09): зірка, куля й прозора куля з маленьким сніговиком на
 * тонких золотих нитках. Висять із гірлянди під шапкою: нитка чіпляється за
 * дріт між лампочками. На ПК три над фото, на телефоні дві обабіч фото: куля
 * зі сніговиком і зірка (з тих, що обрано в адмінці).
 *
 * Рух: гойдаються самі на всіх пристроях, кожна у своєму темпі: повільне
 * нерівне гойдання й легке тремтіння поверх нього, з випадкової фази, тож
 * разом не рухаються ніколи. Датчиків руху телефона не слухаємо (власник
 * 2026-12-11: «без прив'язки положення телефону»). «Зменшений рух» — стоять.
 * Поки сторінка не прокручена, нитка тримається за гірлянду; далі підвіски
 * їдуть угору разом зі сторінкою й ховаються під шапку.
 *
 * Лише картинки: без кліків і тексту. Сніжинка в шапці ховає їх разом з усім
 * новорічним; `?ny=ornaments` (адмінка) показує в будь-який день.
 */

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { OrnamentId, OrnamentsConfig } from "@/lib/newyear";
import type { SnowAmount } from "@/lib/snow";
import { useDecor } from "@/components/snow/WinterDecor";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";
import { cn } from "@/lib/utils";

interface Props {
  /** Чи висять сьогодні (дні й вимикач з адмінки). */
  on: boolean;
  config: Pick<OrnamentsConfig, "symbols">;
  /** Для гірлянди, на якій вони висять (components/snow/WinterDecor.tsx). */
  snow: SnowAmount | null;
  decor: boolean;
}

const PICTURES: Record<OrnamentId, { src: string; w: number; h: number; lap: number }> = {
  star: { src: "/winter/ornament-star.svg", w: 26, h: 26, lap: 0 },
  // The caps of the balls cover the end of the thread.
  ball: { src: "/winter/ornament-ball.svg", w: 34, h: 40, lap: 2 },
  globe: { src: "/winter/ornament-globe.svg", w: 36, h: 37, lap: 1 },
};

interface Box {
  left: number;
  right: number;
  top: number;
  cx: number;
}

interface Slot {
  id: OrnamentId;
  /** Where it hangs and where its lower edge is, from the photo (canvas, 2026-12-09). */
  x: (p: Box) => number;
  bottom: (p: Box) => number;
  /** Its own pace, s: the slow sway and the tremble over it, so that they never move together. */
  pace: Pace;
}

type Pace = readonly [sway: number, tremble: number];

/** Wide screens: three above the photo, the ball in the middle. */
const WIDE: Slot[] = [
  { id: "star", x: (p) => p.cx - 72, bottom: (p) => p.top - 78, pace: [11.3, 2.9] },
  { id: "ball", x: (p) => p.cx, bottom: (p) => p.top - 33, pace: [13.7, 3.4] },
  { id: "globe", x: (p) => p.cx + 72, bottom: (p) => p.top - 58, pace: [12.4, 2.6] },
];

/** Phones and tablets: two, at the upper corners of the photo. */
const NARROW: Slot[] = [
  { id: "globe", x: (p) => p.left - 24, bottom: (p) => p.top + 9, pace: [12.4, 2.6] },
  { id: "star", x: (p) => p.right + 21, bottom: (p) => p.top + 10, pace: [11.3, 2.9] },
];

/**
 * The garland (public/winter/garland.svg) repeats every 144px, centred on the
 * screen; its wire is `M0 3Q72 27 144 3`, with bulbs at 21.6 + 25.2k. A thread
 * is tied to the wire halfway between two bulbs.
 */
const TILE = 144;
const GAPS = [10.8, 34.2, 59.4, 84.6, 109.8, 133.2];
const wireAt = (t: number) => 3 + 48 * (t / TILE) * (1 - t / TILE);
const MIN_THREAD = 18;

interface Placed {
  id: OrnamentId;
  /** Centre of the ornament and the point the thread is tied to, from the top left of the hero. */
  x: number;
  top: number;
  /** Length of the thread, px. */
  thread: number;
  pace: Pace;
}

function place(box: HTMLElement, symbols: OrnamentId[]): Placed[] {
  const photo = box.parentElement?.querySelector("[data-hero-photo]")?.getBoundingClientRect();
  if (!photo || !photo.width) return [];
  const c = box.getBoundingClientRect();
  const p: Box = { left: photo.left - c.left, right: photo.right - c.left, top: photo.top - c.top, cx: (photo.left + photo.right) / 2 - c.left };
  // Fixed things are measured on the screen; the hero is placed as if it were not scrolled.
  const pageTop = c.top + window.scrollY;
  const strip = document.querySelector("[data-garland]")?.getBoundingClientRect();
  const header = document.querySelector("body header")?.getBoundingClientRect();
  const slots = (window.matchMedia("(min-width: 1024px)").matches ? WIDE : NARROW).filter((s) => symbols.includes(s.id));

  return slots.map((slot) => {
    const pic = PICTURES[slot.id];
    let x = Math.min(Math.max(slot.x(p), pic.w / 2 + 4), c.width - pic.w / 2 - 4);
    let top: number;
    if (strip) {
      const start = strip.left + (strip.width - TILE) / 2 - c.left;
      const into = (((x - start) % TILE) + TILE) % TILE;
      const near = [...GAPS, GAPS[0] + TILE, GAPS[GAPS.length - 1] - TILE].reduce((a, b) => (Math.abs(b - into) < Math.abs(a - into) ? b : a));
      x += near - into;
      top = strip.top + wireAt(((near % TILE) + TILE) % TILE) - pageTop;
    } else {
      // No garland (switched off in the admin): from the lower edge of the header.
      top = (header?.bottom ?? 80) - pageTop;
    }
    // On a narrow phone the ornament reaches over the photo: then it hangs above it.
    const over = Math.min(x + pic.w / 2, p.right) - Math.max(x - pic.w / 2, p.left);
    const bottom = over > 8 ? Math.min(slot.bottom(p), p.top - 8) : slot.bottom(p);
    const thread = Math.max(MIN_THREAD, Math.round(bottom - pic.h + pic.lap - top));
    return { id: slot.id, x, top, thread, pace: slot.pace };
  });
}

export default function Ornaments({ on, config, snow, decor }: Props) {
  const decorOn = useDecorOn();
  const previewing = useNewYearPreview("ornaments");
  const shown = decorOn && (on || previewing);
  const garland = useDecor({ scheduled: snow, decor });
  const box = useRef<HTMLDivElement>(null);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [ready, setReady] = useState(false);
  // Where each one starts its swing, new on every visit. Not drawn on the server: no mismatch.
  const [phase] = useState(() => ({ star: Math.random(), ball: Math.random(), globe: Math.random() }));
  const symbols = config.symbols.join(",");

  // Where they hang: from the photo and the garland; again when either moves.
  useLayoutEffect(() => {
    const el = box.current;
    if (!shown || !el) return;
    const list = symbols.split(",") as OrnamentId[];
    const measure = () => {
      const next = place(el, list);
      setPlaced((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    measure();
    const photo = el.parentElement?.querySelector("[data-hero-photo]");
    const watched = new ResizeObserver(measure);
    for (const node of [el.parentElement, photo?.closest(".grid")]) if (node) watched.observe(node);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      watched.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [shown, symbols, garland]);

  // They appear softly once they are in place.
  useEffect(() => {
    if (!placed.length || ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [placed, ready]);

  // The thread holds on to the garland while the page scrolls. `shown` in the
  // dependencies: the snowflake hides them, and then the listener goes too.
  useEffect(() => {
    const el = box.current;
    if (!shown || !el || !placed.length) return;
    let frame = 0;
    const set = () => {
      frame = 0;
      el.style.setProperty("--ny-s", String(Math.round(Math.min(Math.max(window.scrollY, 0), 600))));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(set);
    };
    set();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [placed, shown]);

  if (!shown) return null;
  return (
    <div
      ref={box}
      aria-hidden
      data-no-snow
      data-ornaments
      data-festive
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 z-10 transition-opacity duration-700 motion-reduce:transition-none print:hidden",
        ready ? "opacity-100" : "opacity-0",
      )}
    >
      {placed.map((o) => {
        const pic = PICTURES[o.id];
        const [sway, tremble] = o.pace;
        const start = phase[o.id];
        // How far the page is scrolled, up to the length of the thread: the tie point stays on the wire.
        const up = `min(var(--ny-s, 0), ${o.thread})`;
        return (
          <div
            key={o.id}
            className="absolute left-0 top-0"
            style={{ transform: `translate(${(o.x - pic.w / 2).toFixed(1)}px, calc(${o.top.toFixed(1)}px + ${up} * 1px))` }}
          >
            <div
              className="relative origin-top motion-safe:animate-[ny-sway_12s_ease-in-out_infinite]"
              style={{ width: pic.w, height: o.thread + pic.h - pic.lap, animationDuration: `${sway}s`, animationDelay: `${(-start * sway).toFixed(2)}s` }}
            >
              <div
                className="absolute inset-0 origin-top motion-safe:animate-[ny-tremble_3s_ease-in-out_infinite]"
                style={{ animationDuration: `${tremble}s`, animationDelay: `${(-((start * 7.3) % 1) * tremble).toFixed(2)}s` }}
              >
                <div
                  className="absolute left-1/2 top-0 w-px origin-top bg-gradient-to-b from-[#9A6E28] to-[#C4A97A]"
                  style={{ height: o.thread, transform: `scaleY(calc(1 - ${up} / ${o.thread}))` }}
                />
                <Image
                  src={pic.src}
                  alt=""
                  width={pic.w}
                  height={pic.h}
                  unoptimized
                  className="absolute left-0 top-0 block max-w-none"
                  style={{ transform: `translateY(calc((${o.thread - pic.lap} - ${up}) * 1px))` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
