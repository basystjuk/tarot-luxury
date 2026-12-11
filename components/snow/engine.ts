/**
 * The snowfall: finds where snow can lie, keeps every drift on its place while
 * the page scrolls and changes, lets the cursor blow the snow away.
 *
 * Drifts are drawn on small canvases that belong to the page, so they scroll
 * with it and never lag behind; flakes and broken pieces share one canvas
 * fixed to the window. Nothing here takes clicks.
 */

import type { SnowAmount } from "@/lib/snow";
import { findEdges, type Edge } from "./edges";
import { createDrift, drawDrift, growDrift, placeDrift, settle, shapeDrift, sweep, type Drift } from "./drift";
import { createSky, type Hand } from "./sky";

const AMOUNT: Record<SnowAmount, { flakes: number; drift: number }> = {
  light: { flakes: 0.5, drift: 0.7 },
  normal: { flakes: 1, drift: 1 },
  heavy: { flakes: 1.9, drift: 1.4 },
};

/** How far outside the window drifts are kept ready, px. */
const MARGIN = 160;

/**
 * Screen pixels per CSS pixel the snow is drawn for, at most. Phones have 3:
 * drawn for 2, the drifts came out blurred there and stood on half pixels
 * (owner's video, 2026-12-11).
 */
const SHARPEST = 3;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export interface SnowLayers {
  /** Holds the drifts of the page; scrolls with it. */
  page: HTMLElement;
  /** Holds the drift of the site header; fixed. */
  header: HTMLElement;
  /** Flakes and pieces; fixed. */
  sky: HTMLCanvasElement;
}

/** Starts the snow; the returned function stops it and cleans up. */
export function startSnow(layers: SnowLayers, amount: SnowAmount): () => void {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = window.matchMedia("(hover: none)").matches;
  const thickness = AMOUNT[amount].drift;
  // With reduced motion the snow simply lies there: nothing falls, nothing flies.
  const sky = calm ? null : createSky(layers.sky, AMOUNT[amount].flakes, touch);

  const listeners = new AbortController();
  const { signal } = listeners;
  let stopped = false;
  let dpr = Math.min(window.devicePixelRatio || 1, SHARPEST);
  let drifts: Drift[] = [];
  const bar = createDrift(null, performance.now());

  // ── Where snow can lie ──────────────────────────────────────────────────
  let scan = 0;
  let later = 0;
  /** Looks the page through a few milliseconds at a time; `again` times more while something on it still moves. */
  function look(again = 4) {
    const id = ++scan;
    const roots = [...document.querySelectorAll<HTMLElement>("body > main, body > footer")];
    const found: Edge[] = [];
    let moving = false;
    let work = roots.length ? findEdges(roots.shift()!) : null;
    const go = () => {
      if (stopped || id !== scan) return;
      for (const until = performance.now() + 4; work && performance.now() < until; ) {
        const step = work.next();
        if (!step.done) continue;
        found.push(...step.value.edges);
        moving ||= step.value.moving;
        work = roots.length ? findEdges(roots.shift()!) : null;
      }
      if (work) {
        setTimeout(go, 0);
        return;
      }
      take(found);
      if (moving && again) lookIn(600, again - 1);
    };
    go();
  }

  function lookIn(ms: number, again?: number) {
    window.clearTimeout(later);
    later = window.setTimeout(() => look(again), ms);
  }

  function take(found: Edge[]) {
    const now = performance.now();
    const next: Drift[] = [];
    for (const edge of found) {
      const known = drifts.find((d) => d.edge?.el === edge.el && d.edge.side === edge.side && d.edge.kind === edge.kind);
      if (known) known.edge = edge;
      const d = known ?? createDrift(edge, now);
      if (d) next.push(d);
    }
    for (const d of drifts) if (!next.includes(d)) d.canvas.remove();
    drifts = next;
    nextSurvey = 0;
  }

  const changed = new MutationObserver(() => {
    nextSurvey = 0;
    lookIn(180);
  });
  for (const root of document.querySelectorAll("body > main")) {
    changed.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden", "disabled", "data-state"] });
  }

  // ── Where each drift is now ─────────────────────────────────────────────
  function hide(d: Drift) {
    if (!d.shown) return;
    d.shown = false;
    d.since = performance.now();
    d.canvas.remove();
    d.canvas.style.opacity = "0";
    d.canvas.width = d.canvas.height = 0;
  }

  /** Puts a drift on the page, or gives it a new width when it is there already. */
  function show(d: Drift, layer: HTMLElement, width: number) {
    const first = d.width === 0;
    shapeDrift(d, width, thickness, dpr, width >= document.documentElement.clientWidth - 2);
    if (calm) settle(d, 600);
    if (d.shown) return;
    // It kept snowing while nobody was looking.
    const away = (performance.now() - d.since) / 1000;
    if (!calm && first) settle(d, away);
    else if (!calm) growDrift(d, away, -1e4, -1e4, 0);
    d.shown = true;
    layer.append(d.canvas);
  }

  /** When something under the snow last moved sideways. */
  let stirred = -1e4;

  /** Reads the place of a page drift; false when it should not be seen. */
  function locate(d: Drift, thorough: boolean): boolean {
    const edge = d.edge!;
    const { el } = edge;
    if (!el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return false;
    d.top = edge.side === "top" ? rect.top : rect.bottom - 1;
    d.bottom = rect.bottom;
    const own = el.offsetWidth;
    // Turning over or zooming: the snow waits until the card is straight again.
    if (Math.abs(rect.width - own) > own * 0.06) return false;
    const left = rect.left + (rect.width - own) / 2;
    const moved = d.shown ? left - d.seen : 0;
    if (edge.clips.length && Math.abs(moved) > 600) {
      // An endless carousel went a whole round back. The snow stays: it now lies on the copy that stands here.
      const copy = drifts.find((e) => {
        if (e.edge!.clips[0] !== edge.clips[0] || e.edge!.kind !== edge.kind) return false;
        const r = e.edge!.el.getBoundingClientRect();
        return Math.abs(r.left - d.seen) < 3 && Math.abs(r.width - rect.width) < 1;
      });
      if (copy) {
        [d.edge, copy.edge] = [copy.edge, d.edge];
        return locate(d, thorough);
      }
    }
    if (Math.abs(moved) > 0.5) stirred = performance.now();
    d.seen = left;
    // The browser scrolls a carousel a frame ahead of the script: so must the snow.
    d.left = edge.clips.length && Math.abs(moved) < 80 ? left + moved : left;
    if (d.top < -MARGIN || d.top > window.innerHeight + MARGIN) return false;

    let from = 0;
    let to = own;
    for (const clip of edge.clips) {
      const c = clip.getBoundingClientRect();
      if (d.top < c.top - 2 || d.top > c.bottom) return false;
      from = Math.max(from, c.left - d.left);
      to = Math.min(to, c.right - d.left);
    }
    if (to - from < 24) return false;
    const cut = from > 0 || to < own ? `inset(0 ${Math.max(0, own - to)}px 0 ${Math.max(0, from)}px)` : "";
    if (d.canvas.style.clipPath !== cut) d.canvas.style.clipPath = cut;

    if (thorough && el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    if (d.shown && Math.abs(own - d.width) >= 1) show(d, layers.page, own);
    return true;
  }

  /** Finds what lies over the edge (an open list, a badge on the corner), so that the snow is not drawn on top of it. */
  function uncover(d: Drift, lists: DOMRect[]) {
    const { el, kind } = d.edge!;
    const gap = Math.max(24, d.width / 16);
    const y = d.top + (kind === "line" ? 0.5 : 4);
    const covered: Drift["covered"] = [];
    // The snow is taller than its edge: next to the end of a list it would lie on the last choices.
    for (const list of lists) {
      if (list.bottom > d.top - d.above / 2 && list.top < d.top) covered.push([list.left - d.left, list.right - d.left]);
    }
    if (y > 0 && y < window.innerHeight) {
      for (let x = gap / 2; x < d.width; x += gap) {
        const hit = document.elementFromPoint(d.left + x, y);
        if (!hit?.closest("main, footer")) continue;
        for (let p: Element | null = hit; p && p !== el && !p.contains(el); p = p.parentElement) {
          const rect = p.getBoundingClientRect();
          if (rect.top > d.top - 3 || rect.bottom < d.top + 3) continue;
          covered.push([x - gap / 2 - 2, x + gap / 2 + 2]);
          break;
        }
      }
    }
    if (covered.join() !== d.covered.join()) {
      d.covered = covered;
      d.stale = 99;
    }
  }

  let nextSurvey = 0;
  let header: HTMLElement | null = null;
  /** The slow check of everything, a few times a second. */
  function survey() {
    const sharpness = Math.min(window.devicePixelRatio || 1, SHARPEST);
    if (sharpness !== dpr) {
      // The page was zoomed in or out (or moved to another screen). Every drift
      // gets a canvas of the new resolution: drawn into the old one, the new
      // picture came out smaller and the old one stayed around it, a staircase
      // of snow above each card. The snow lying there is kept.
      dpr = sharpness;
      for (const d of bar ? [...drifts, bar] : drifts) if (d.shown) shapeDrift(d, d.width, thickness, dpr, d.open);
    }
    const lists = [...document.querySelectorAll("main [role='listbox']")].map((list) => list.getBoundingClientRect());
    for (const d of drifts) {
      if (!locate(d, true)) hide(d);
      else {
        if (!d.shown) show(d, layers.page, d.edge!.el.offsetWidth);
        uncover(d, lists);
      }
    }
    if (bar) {
      header = document.querySelector<HTMLElement>("body > header");
      const solid = header && parseFloat(getComputedStyle(header).borderBottomWidth) >= 1;
      if (!solid) hide(bar);
      else if (!bar.shown || bar.width !== header!.offsetWidth) show(bar, layers.header, header!.offsetWidth);
    }
  }

  // ── The hand ────────────────────────────────────────────────────────────
  const hand: Hand = { on: false, x: 0, y: 0, vx: 0, vy: 0 };
  let handX = 0;
  let handY = 0;
  /** Where the hand was over each drift a frame ago: scrolling moves the snow under a still cursor too. */
  const over = new Map<Drift, [number, number]>();

  function reachOut(x: number, y: number, target: EventTarget | null) {
    // Not through an open window: those live outside of the page itself.
    if (!(target instanceof Element) || !target.closest("main, header, footer")) return letGo();
    if (!hand.on) {
      hand.on = true;
      hand.vx = hand.vy = 0;
      handX = x;
      handY = y;
      over.clear();
    }
    hand.x = x;
    hand.y = y;
  }

  function letGo() {
    hand.on = false;
    over.clear();
  }

  if (sky) {
    window.addEventListener("pointermove", (e) => e.pointerType !== "touch" && reachOut(e.clientX, e.clientY, e.target), { passive: true, signal });
    document.documentElement.addEventListener("pointerleave", letGo, { signal });
    const finger = (e: TouchEvent) => {
      const t = e.touches[0];
      reachOut(t.clientX, t.clientY, e.target);
    };
    window.addEventListener("touchstart", (e) => {
      letGo();
      finger(e);
      if (hand.on) {
        sky.puff(hand.x, hand.y);
        knock(34);
      }
    }, { passive: true, signal });
    window.addEventListener("touchmove", finger, { passive: true, signal });
    window.addEventListener("touchend", letGo, { passive: true, signal });
    window.addEventListener("touchcancel", letGo, { passive: true, signal });
    window.addEventListener("resize", sky.resize, { signal });
  }
  window.addEventListener("resize", () => {
    nextSurvey = 0;
    lookIn(250);
  }, { signal });

  /** Breaks the snow the hand went through since the last frame. */
  function knock(reach: number) {
    for (const d of bar ? [...drifts, bar] : drifts) {
      if (!d.shown) continue;
      const x = hand.x - d.left;
      const y = hand.y - d.top;
      const [x0, y0] = over.get(d) ?? [x, y];
      over.set(d, [x, y]);
      if (Math.min(y, y0) > reach || Math.max(y, y0) < -reach - d.above || Math.max(x, x0) < -reach || Math.min(x, x0) > d.width + reach) continue;
      sweep(d, x0, y0, x, y, reach, (px, py, size) => sky?.breakOff(d, d.left + px, d.top + py, size, hand));
    }
  }

  // ── Frames ──────────────────────────────────────────────────────────────
  let raf = 0;
  const started = performance.now();
  let last = started;
  let time = 0;
  let scroll = window.scrollY;
  let scrolledAt = 0;
  /** How fast the page scrolls, px/s, smoothed. */
  let speed = 0;
  let slow = 0;
  let lightened = 0;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const elapsed = now - last;
    // 60 frames a second at most, phones at rest too: at 30 the flakes went by
    // in visible steps on their sharp screens (owner, 2026-12-11). With reduced
    // motion nothing falls, so 11 a second do, unless a carousel moves the snow.
    const stirring = now - stirred < 400;
    if (elapsed < (calm && !stirring ? 90 : 10)) return;
    last = now;
    const dt = Math.min(elapsed, 50) / 1000;
    time += dt;

    const scrolled = window.scrollY - scroll;
    scroll = window.scrollY;
    if (scrolled) scrolledAt = now;
    // A phone tells the script where the page is late and in uneven steps; flakes
    // moved by those steps shook (owner's video, 2026-12-11). They follow this
    // smoothed speed instead, and only a little: they are not tied to the page.
    speed += (clamp(scrolled / (elapsed / 1000), -2000, 2000) - speed) * (1 - Math.exp(-dt / 0.25));
    if (Math.abs(speed) < 1) speed = 0;

    if (now >= nextSurvey) {
      nextSurvey = now + 250;
      survey();
    } else {
      for (const d of drifts) if (d.shown && !locate(d, false)) hide(d);
    }
    if (bar?.shown && header) {
      const rect = header.getBoundingClientRect();
      bar.left = rect.left;
      bar.top = bar.bottom = rect.bottom - 1;
    }
    const all = bar ? [...drifts, bar] : drifts;

    if (hand.on) {
      const ease = Math.min(1, dt * 22);
      hand.vx += ((hand.x - handX) / dt - hand.vx) * ease;
      hand.vy += ((hand.y - handY) / dt - hand.vy) * ease;
      handX = hand.x;
      handY = hand.y;
      knock(24 + Math.min(12, Math.hypot(hand.vx, hand.vy) / 90));
    }

    for (const d of all) {
      if (!d.shown) continue;
      if (!calm) growDrift(d, dt, hand.on ? hand.x - d.left : -1e4, hand.on ? hand.y - d.top : -1e4, 26);
      if (d.stale > 0.16) drawDrift(d, dpr);
      placeDrift(d, d === bar ? 0 : window.scrollX, d === bar ? 0 : window.scrollY, dpr);
      if (d.canvas.style.opacity === "0") d.canvas.style.opacity = "1";
    }

    if (sky) {
      sky.step(dt, time, { by: scrolled, speed, still: now - scrolledAt > 400 }, hand, all);
      sky.draw(all);
      // A device that cannot keep up gets fewer flakes, twice at most. Not while
      // the page is still loading, and not for 30 frames a second: an iPhone in
      // Low Power Mode never gives more, and the snow is smooth enough at that.
      slow = now - started > 5000 && elapsed < 250 && elapsed > 45 ? slow + 1 : Math.max(0, slow - 2);
      if (slow > 90 && lightened < 2) {
        slow = 0;
        lightened++;
        sky.lighten();
      }
    }
  }

  look();
  raf = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(later);
    listeners.abort();
    changed.disconnect();
    for (const d of drifts) d.canvas.remove();
    bar?.canvas.remove();
  };
}
