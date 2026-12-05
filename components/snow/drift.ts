/**
 * One layer of snow on one edge: how thick it is every few pixels, how it
 * grows, how a hand breaks it, how it is drawn.
 *
 * Coordinates inside a drift start at the left end of its edge; y grows down,
 * so the snow lies at negative y and hangs a little over the edge.
 */

import type { Edge, EdgeKind } from "./edges";

/** Distance between the points where the thickness is kept, px. */
const STEP = 4;
/** Room left and right of the edge on the canvas. */
const SIDE = 6;
/** Seconds to grow about two thirds of the way. */
const GROWTH = 5.5;
/** Snow steeper than this between two points slides down. */
const SLOPE = 1.5;
/** Thinner snow is not drawn. */
const THIN = 0.45;
/** Share of a corner radius that is too steep for snow. */
const STEEP = 0.2;

const SHAPE: Record<EdgeKind | "header", { height: number; hang: number }> = {
  card: { height: 11, hang: 3.2 },
  button: { height: 7, hang: 2.2 },
  line: { height: 5.5, hang: 0 },
  ground: { height: 18, hang: 5 },
  header: { height: 7, hang: 0 },
};

export interface Drift {
  /** null for the line under the site header. */
  edge: Edge | null;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  seed: number;
  /** Where the edge is in the window right now. */
  left: number;
  /** The same as measured, without looking a frame ahead. */
  seen: number;
  top: number;
  width: number;
  /** Bottom of the element: flakes pass behind everything between top and bottom. */
  bottom: number;
  /** In the window (or close to it) and not hidden. */
  shown: boolean;
  /** Thickness now and when fully grown, px. */
  now: Float32Array;
  full: Float32Array;
  /** How far the snow hangs over the edge when fully grown. */
  hang: Float32Array;
  /** How far the edge itself goes down at the rounded corners. */
  base: Float32Array;
  /** Canvas room above and below the edge. */
  above: number;
  below: number;
  /** As wide as the page: the layer runs off it instead of ending. */
  open: boolean;
  /** When the edge appeared, ms: snow keeps falling on it off-screen too. */
  since: number;
  /** Biggest change of thickness since the last drawing, px. */
  stale: number;
  /** Snow knocked off and not yet turned into pieces, px². */
  loose: number;
  /** Stretches of the edge covered by something else: an open list, a badge on the corner. */
  covered: [from: number, to: number][];
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const smooth = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** How far the edge itself goes down at `x` because of the rounded corners. */
function fallOff(d: Drift, x: number): number {
  const drop = (r: number, from: number) => (from < r ? r - Math.sqrt(Math.max(0, r * r - (r - from) * (r - from))) : 0);
  const [left, right] = d.edge?.radius ?? [0, 0];
  return Math.max(drop(left, x), drop(right, d.width - x));
}

/** Smooth random curve between 0 and 1, the same for the same seed. */
function noise(seed: number, x: number): number {
  const i = Math.floor(x);
  const at = (n: number) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const k = smooth(x - i);
  return at(i) * (1 - k) + at(i + 1) * k;
}

export function createDrift(edge: Edge | null, now: number): Drift | null {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  canvas.style.cssText = "position:absolute;left:0;top:0;opacity:0;transition:opacity .9s ease";
  const none = new Float32Array(0);
  return {
    edge, canvas, ctx, seed: Math.random() * 97, left: 0, seen: 0, top: 0, width: 0, bottom: 0, shown: false,
    now: none, full: none, hang: none, base: none, above: 0, below: 0, open: false, since: now, stale: 0, loose: 0, covered: [],
  };
}

/** Works out the final shape for this width. Snow that already lies there is kept. */
export function shapeDrift(d: Drift, width: number, amount: number, dpr: number, open: boolean) {
  const kind = d.edge?.kind ?? "header";
  const height = SHAPE[kind].height * amount * clamp(0.6 + width / 700, 0.6, 1);
  d.open = open;
  const [rl, rr] = d.edge?.radius ?? [0, 0];
  const n = Math.max(2, Math.ceil(width / STEP) + 1);
  const before = d.now;
  d.width = width;
  d.now = new Float32Array(n);
  d.full = new Float32Array(n);
  d.hang = new Float32Array(n);
  d.base = new Float32Array(n);

  // Towards the ends the layer gets thinner, with a round shoulder, and stops
  // where the corner becomes steep; a full-width one runs off the page instead.
  const taper = (radius: number, x: number) => {
    if (d.edge?.fades) return smooth(x / (width * 0.3));
    if (open) return 1;
    const t = clamp((x - radius * STEEP) / Math.min(width * 0.3, 7 + radius * 0.6), 0, 1);
    return Math.sqrt(1 - (1 - t) * (1 - t));
  };
  for (let i = 0; i < n; i++) {
    const x = Math.min(i * STEP, width);
    const end = taper(rl, x) * taper(rr, width - x);
    const wave = 0.44 + 0.58 * noise(d.seed, x / 84) + 0.36 * noise(d.seed + 7, x / 31);
    d.full[i] = height * wave * end;
    d.hang[i] = SHAPE[kind].hang * amount * (0.25 + 0.75 * noise(d.seed + 13, x / 21)) * end;
    d.base[i] = fallOff(d, x);
    if (before.length) d.now[i] = Math.min(before[Math.round((i / (n - 1)) * (before.length - 1))], d.full[i] * 1.6);
  }

  d.above = Math.ceil(height * 1.9) + 6;
  d.below = Math.ceil(Math.max(fallOff(d, rl * STEEP), fallOff(d, width - rr * STEEP), SHAPE[kind].hang * amount)) + 6;
  const w = width + SIDE * 2;
  const h = d.above + d.below;
  d.canvas.width = Math.ceil(w * dpr);
  d.canvas.height = Math.ceil(h * dpr);
  d.canvas.style.width = `${w}px`;
  d.canvas.style.height = `${h}px`;
  if (d.edge?.fades) d.canvas.style.maskImage = "linear-gradient(90deg, transparent, #000 32%, #000 68%, transparent)";
  d.stale = 99;
}

/** The layer as it is after `seconds` of snowfall, from the thin start everyone sees at once. */
export function settle(d: Drift, seconds: number) {
  const part = 1 - 0.68 * Math.exp(-Math.max(0, seconds) / GROWTH);
  for (let i = 0; i < d.now.length; i++) d.now[i] = d.full[i] * part;
  d.stale = 99;
}

/** Top of the snow at `x`, measured from the edge (negative = above it). */
export function surface(d: Drift, x: number): number {
  const i = clamp(Math.round(x / STEP), 0, d.now.length - 1);
  return d.base[i] - d.now[i];
}

/** One step of snowfall. Nothing settles within `reach` of a hand resting at (hx, hy). */
export function growDrift(d: Drift, dt: number, hx: number, hy: number, reach: number) {
  const { now, full } = d;
  const up = 1 - Math.exp(-dt / GROWTH);
  const down = 1 - Math.exp(-dt / 25);
  const slide = Math.min(0.45, dt * 9);
  const near = Math.abs(hy) < reach;
  let most = 0;
  for (let i = 0; i < now.length; i++) {
    const missing = full[i] - now[i];
    if (missing > 0 && near && Math.abs(i * STEP - hx) < reach) continue;
    const change = missing * (missing > 0 ? up : down);
    now[i] += change;
    most = Math.max(most, Math.abs(change));
  }
  for (let i = 1; i < now.length; i++) {
    const step = now[i] - now[i - 1];
    // Compare with the shape itself: its own waves and ends are allowed to be steep.
    const extra = Math.abs(step) - Math.max(SLOPE, Math.abs(full[i] - full[i - 1]) * 1.3);
    if (extra <= 0) continue;
    const move = Math.sign(step) * extra * 0.5 * slide;
    now[i] -= move;
    now[i - 1] += move;
    most = Math.max(most, Math.abs(move));
  }
  d.stale += most;
}

/** A bump where something landed. */
export function heap(d: Drift, x: number, size: number) {
  const i = Math.round(x / STEP);
  for (let k = -3; k <= 3; k++) {
    const at = i + k;
    if (at < 0 || at >= d.now.length || d.full[at] < 1) continue;
    d.now[at] = Math.min(d.now[at] + size * (1 - Math.abs(k) / 4), d.full[at] * 1.6 + 1);
  }
  d.stale += size;
}

/**
 * A hand went from (x0, y0) to (x1, y1): the snow within `reach` is knocked off.
 * `fly` gets a call for every piece, with its place and size.
 */
export function sweep(d: Drift, x0: number, y0: number, x1: number, y1: number, reach: number, fly: (x: number, y: number, size: number) => void) {
  const { now, base } = d;
  const from = clamp(Math.floor((Math.min(x0, x1) - reach) / STEP), 0, now.length - 1);
  const to = clamp(Math.ceil((Math.max(x0, x1) + reach) / STEP), 0, now.length - 1);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const length = dx * dx + dy * dy;
  let most = 0;
  // Pieces fly off in the order the hand went.
  for (let n = 0; n <= to - from; n++) {
    const i = dx < 0 ? to - n : from + n;
    if (now[i] < 0.4) continue;
    const x = i * STEP;
    const y = base[i] - now[i] / 2;
    const t = length ? clamp(((x - x0) * dx + (y - y0) * dy) / length, 0, 1) : 0;
    const distance = Math.hypot(x - x0 - dx * t, y - y0 - dy * t);
    const hit = 1 - smooth((distance - reach * 0.45) / (reach * 0.55));
    if (hit <= 0) continue;
    const lost = now[i] * hit * 0.92;
    const thick = now[i];
    now[i] -= lost;
    most = Math.max(most, lost);
    d.loose += lost * STEP;
    // A piece is about as big as the layer it broke off from.
    const piece = clamp(thick * 18, 36, 230);
    if (d.loose >= piece) {
      d.loose -= piece;
      fly(x, y, Math.sqrt(piece / Math.PI));
    }
  }
  d.stale += most;
}

/** Adds the snow between two bare points to the shape. */
function trace(d: Drift, shape: Path2D, from: number, to: number) {
  const { now, full, base, hang, width, open } = d;
  const last = now.length - 1;
  const [rl, rr] = d.edge?.radius ?? [0, 0];
  const x = (i: number) => clamp(i * STEP, rl * STEEP, width - rr * STEEP);
  const start = fallOff(d, x(from));
  const finish = fallOff(d, x(to));
  const top = (i: number) => base[i] - now[i];
  // Thin snow does not hang over yet.
  const bottom = (i: number) => base[i] + hang[i] * clamp(now[i] / (full[i] * 0.7 + 0.01), 0, 1);
  // A full-width layer goes on beyond the window, any other comes to a point.
  const startsOff = from === 0 && open;
  const endsOff = to === last && open;
  if (startsOff) {
    shape.moveTo(-SIDE, top(0));
    shape.lineTo(0, top(0));
  } else shape.moveTo(x(from), start);
  for (let i = from + 1; i < to; i++) {
    const next = i + 1 === to && !endsOff ? finish : top(i + 1);
    shape.quadraticCurveTo(x(i), top(i), (x(i) + x(i + 1)) / 2, (top(i) + next) / 2);
  }
  if (endsOff) {
    shape.lineTo(width + SIDE, top(last));
    shape.lineTo(width + SIDE, bottom(last));
  } else shape.lineTo(x(to), finish);
  for (let i = to - 1; i > from; i--) {
    const next = i - 1 === from && !startsOff ? start : bottom(i - 1);
    shape.quadraticCurveTo(x(i), bottom(i), (x(i) + x(i - 1)) / 2, (bottom(i) + next) / 2);
  }
  if (startsOff) shape.lineTo(-SIDE, bottom(0));
  shape.closePath();
}

export function drawDrift(d: Drift, dpr: number) {
  const { ctx, now, width, above, below } = d;
  d.stale = 0;
  ctx.setTransform(dpr, 0, 0, dpr, SIDE * dpr, above * dpr);
  ctx.clearRect(-SIDE, -above, width + SIDE * 2, above + below);

  // The site is almost white, so the snow is drawn by its shade: a soft shadow
  // under it, a faint rim, a cooler tone at the bottom of the layer.
  const tone = ctx.createLinearGradient(0, -above * 0.45, 0, 5);
  tone.addColorStop(0, "#ffffff");
  tone.addColorStop(0.45, "#ffffff");
  tone.addColorStop(1, "#d8deea");
  ctx.lineJoin = "round";

  const snowy = (i: number) => now[i] > THIN && !d.covered.some(([a, b]) => i * STEP > a && i * STEP < b);
  for (let i = 0; i < now.length; i++) {
    if (!snowy(i)) continue;
    let end = i;
    let thickest = now[i];
    while (end + 1 < now.length && snowy(end + 1)) thickest = Math.max(thickest, now[++end]);
    const from = Math.max(0, i - 1);
    const to = Math.min(now.length - 1, end + 1);
    i = end;
    if (to - from < 2) continue;
    const shape = new Path2D();
    trace(d, shape, from, to);
    // The first dusting is barely there.
    ctx.globalAlpha = smooth(thickest / 2.6);
    ctx.fillStyle = "rgba(84, 72, 56, 0.055)";
    for (const lower of [3.4, 2, 0.9]) {
      ctx.translate(0, lower);
      ctx.fill(shape);
      ctx.translate(0, -lower);
    }
    ctx.strokeStyle = "rgba(108, 100, 98, 0.1)";
    ctx.lineWidth = 3;
    ctx.stroke(shape);
    ctx.strokeStyle = "rgba(108, 100, 98, 0.17)";
    ctx.lineWidth = 1.2;
    ctx.stroke(shape);
    ctx.fillStyle = tone;
    ctx.fill(shape);
  }
}

/** Puts the canvas where the edge is. `sx`, `sy` turn window coordinates into those of its layer. */
export function placeDrift(d: Drift, sx: number, sy: number, dpr: number) {
  const snap = (v: number) => Math.round(v * dpr) / dpr;
  const transform = `translate3d(${snap(d.left + sx - SIDE)}px, ${snap(d.top + sy - d.above)}px, 0)`;
  if (d.canvas.style.transform !== transform) d.canvas.style.transform = transform;
}
