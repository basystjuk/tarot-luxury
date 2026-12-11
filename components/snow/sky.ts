/**
 * Everything that moves through the air: flakes, pieces knocked off the
 * drifts, powder, golden glints. One canvas, fixed to the window.
 */

import { heap, surface, type Drift } from "./drift";

/** A mouse or a finger: where it is and how fast it goes, px and px/s. */
export interface Hand {
  on: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** The page scrolling since the last frame. */
export interface Scroll {
  /** How far, px: pieces of the drifts go with the page. */
  by: number;
  /** How fast, px/s, smoothed: it stirs the air the flakes are in. */
  speed: number;
  /** Not scrolled for a while. */
  still: boolean;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  layer: number;
  fall: number;
  /** Speed given by the hand; dies away. */
  vx: number;
  vy: number;
  phase: number;
  swing: number;
  gold: boolean;
  angle: number;
  spin: number;
}

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  angle: number;
  spin: number;
  /** Index of its picture; -1 for powder. */
  look: number;
  /** The drift it broke off from: it does not land back on it. */
  from: Drift | null;
  lands: boolean;
}

interface Glint {
  drift: Drift;
  x: number;
  age: number;
  size: number;
}

/**
 * Far flakes are small and slow and pass behind cards, like the near ones,
 * which also settle on the drifts. A few fly in front of everything.
 * `air` is how much the scrolling page carries a flake along: a little, and
 * the nearer the more. Tied to the page (as before 2026-12-11), flakes shook
 * on phones, which scroll the page ahead of the script.
 */
const LAYERS = [
  { size: [1.5, 2.1], fall: [17, 30], air: 0.1, alpha: 0.85 },
  { size: [2.1, 3.3], fall: [30, 50], air: 0.18, alpha: 1 },
  { size: [2.8, 3.7], fall: [50, 70], air: 0.28, alpha: 0.95 },
] as const;

const REACH = 130;
const GRAVITY = 640;
const MOST_PIECES = 150;

const between = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type Picture = { image: HTMLCanvasElement; size: number };

function picture(size: number, scale: number, draw: (ctx: CanvasRenderingContext2D) => void): Picture {
  const image = document.createElement("canvas");
  image.width = image.height = Math.ceil(size * scale);
  const ctx = image.getContext("2d");
  if (ctx) {
    ctx.scale(scale, scale);
    ctx.translate(size / 2, size / 2);
    draw(ctx);
  }
  return { image, size };
}

/** A soft white ball with its shade on one side: shows on the ivory pages, shines on the dark ones. */
const ball = (scale: number) =>
  picture(18, scale, (ctx) => {
    const spot = (x: number, y: number, r: number, solid: number, rgb: string, alpha: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
      g.addColorStop(solid, `rgba(${rgb}, ${alpha})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    spot(0.9, 1.6, 7.3, 0.5, "146, 156, 182", 0.72);
    spot(-0.2, -0.4, 6, 0.6, "255, 255, 255", 1);
  });

const GOLD = "#c79d5c";

/**
 * A thin golden snowflake, 20 units across: six arms with a fork each and a
 * dot in the middle. Drawn as lines every frame, not from a picture: scaled
 * pictures of such thin lines came out blurred (owner's video, 2026-12-11).
 */
function crystal(): { arms: Path2D; dot: Path2D } {
  const arms = new Path2D();
  for (let arm = 1; arm <= 6; arm++) {
    const a = (arm * Math.PI) / 3;
    const at = (x: number, y: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    arms.moveTo(0, 0);
    arms.lineTo(...at(0, -9));
    arms.moveTo(...at(-2.3, -8));
    arms.lineTo(...at(0, -5.4));
    arms.lineTo(...at(2.3, -8));
  }
  const dot = new Path2D();
  dot.arc(0, 0, 1.1, 0, Math.PI * 2);
  return { arms, dot };
}

/** A lump of snow with uneven round sides. */
const lump = (scale: number) =>
  picture(24, scale, (ctx) => {
    const corners = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + between(-0.2, 0.2);
      const r = between(7, 10);
      return [Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.86];
    });
    ctx.beginPath();
    corners.forEach(([x, y], i) => {
      const [nx, ny] = corners[(i + 1) % corners.length];
      const mx = (x + nx) / 2;
      const my = (y + ny) / 2;
      if (i === 0) {
        const [px, py] = corners[corners.length - 1];
        ctx.moveTo((x + px) / 2, (y + py) / 2);
      }
      ctx.quadraticCurveTo(x, y, mx, my);
    });
    ctx.closePath();
    // Lit from above like the flakes, with a soft shade instead of an outline.
    const g = ctx.createRadialGradient(-1.5, -3, 2, -1.5, -3, 13);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, "#ffffff");
    g.addColorStop(1, "#b9c3d8");
    ctx.shadowColor = "rgba(112, 122, 152, 0.6)";
    ctx.shadowBlur = 2.2 * scale;
    ctx.shadowOffsetY = 1.1 * scale;
    ctx.fillStyle = g;
    ctx.fill();
  });

/** A four-pointed golden spark. */
const spark = (scale: number) =>
  picture(28, scale, (ctx) => {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 9);
    glow.addColorStop(0, "rgba(232, 201, 138, 0.75)");
    glow.addColorStop(1, "rgba(232, 201, 138, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-14, -14, 28, 28);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 1.7 : 13;
      ctx.lineTo(Math.sin((i * Math.PI) / 4) * r, -Math.cos((i * Math.PI) / 4) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#d4a853";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "#fff8e8";
    ctx.fill();
  });

export interface Sky {
  resize(): void;
  /** Half as many flakes and a less sharp canvas, for a device that cannot keep up. */
  lighten(): void;
  step(dt: number, time: number, scroll: Scroll, hand: Hand, drifts: Drift[]): void;
  draw(drifts: Drift[]): void;
  breakOff(from: Drift, x: number, y: number, size: number, hand: Hand): void;
  /** A tap blows the flakes around it away. */
  puff(x: number, y: number): void;
}

export function createSky(canvas: HTMLCanvasElement, amount: number, small: boolean): Sky | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx = context;
  // Pictures a little sharper than the screen: they are only ever drawn smaller.
  const detail = Math.min(3, window.devicePixelRatio || 1) * 1.5;
  const look = { ball: ball(detail), crystal: crystal(), spark: spark(detail), lumps: Array.from({ length: 6 }, () => lump(detail)) };

  let width = 0;
  let height = 0;
  let scale = 1;
  /** The sharpest the canvas may be: a device that cannot keep up gets less. */
  let sharpest = 3;
  let share = 1;
  /** Flakes appear softly when the snow starts. */
  let dawn = 0;
  let nextGlint = 2.5;
  const flakes: Flake[] = [];
  let pieces: Piece[] = [];
  let glints: Glint[] = [];

  function born(y: number): Flake {
    // Cards fill a phone screen from side to side: more flakes in front of them there.
    const front = small ? 0.2 : 0.08;
    const pick = Math.random();
    const layer = pick < front ? 2 : pick < front + 0.42 ? 1 : 0;
    const { size, fall } = LAYERS[layer];
    const gold = layer === 1 && Math.random() < 0.2;
    return {
      x: Math.random() * width,
      y,
      r: gold ? between(5, 8) : between(size[0], size[1]),
      layer,
      fall: between(fall[0], fall[1]) * (gold ? 0.75 : 1),
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
      swing: between(5, 14),
      gold,
      angle: Math.random() * Math.PI,
      spin: between(-0.7, 0.7),
    };
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const before = { width, height };
    width = w;
    height = h;
    // As sharp as the screen, phones with 3 screen pixels to a CSS pixel too (at 2
    // their flakes came out blurred); but a huge window at full sharpness is too
    // many pixels to clear every frame.
    scale = Math.min(window.devicePixelRatio || 1, sharpest, Math.max(1, Math.sqrt(8_000_000 / (w * h))));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const count = Math.round(clamp((w * h) / (small ? 9_500 : 13_000), 20, 130) * amount * share);
    for (const f of flakes) {
      f.x *= before.width ? w / before.width : 1;
      f.y *= before.height ? h / before.height : 1;
    }
    while (flakes.length < count) flakes.push(born(Math.random() * h));
    flakes.length = count;
  }
  resize();

  function powder(x: number, y: number, count: number, vx: number, vy: number, from: Drift | null) {
    for (let i = 0; i < count && pieces.length < MOST_PIECES * 1.6; i++) {
      pieces.push({
        x: x + between(-4, 4), y: y + between(-3, 3),
        vx: vx * between(0.4, 1.2) + between(-46, 46), vy: vy * between(0.4, 1.2) + between(-60, 20),
        r: between(0.7, 1.7), age: 0, life: between(0.5, 1), angle: 0, spin: 0, look: -1, from, lands: false,
      });
    }
  }

  /** 1 in the open air, 0 behind a card. */
  function openness(x: number, y: number, r: number, drifts: Drift[]): number {
    let open = 1;
    for (const d of drifts) {
      const kind = d.edge?.kind;
      if (!d.shown || (kind !== "card" && kind !== "button")) continue;
      const beside = Math.max(d.left - x, x - d.left - d.width);
      if (beside >= r || y >= d.bottom + r || y <= d.top - 40) continue;
      const outside = Math.max(beside, y - d.bottom, d.top + surface(d, x - d.left) - y);
      if (outside < r) open = Math.min(open, (outside + r) / (2 * r));
      if (open <= 0) return 0;
    }
    return open;
  }

  function stepFlakes(dt: number, time: number, scroll: Scroll, hand: Hand, drifts: Drift[]) {
    const wind = 9 * Math.sin(time * 0.13) + 6 * Math.sin(time * 0.31 + 1);
    const speed = Math.hypot(hand.vx, hand.vy);
    const calm = Math.exp(-1.7 * dt);
    for (const f of flakes) {
      const layer = LAYERS[f.layer];
      if (hand.on) {
        const dx = f.x - hand.x;
        const dy = f.y - hand.y;
        const distance = Math.hypot(dx, dy);
        if (distance < REACH) {
          // The hand drags the air along and pushes it aside.
          const k = (1 - distance / REACH) ** 2 * dt;
          const aside = (1500 * Math.min(1, speed / 350) + 90) / (distance + 1);
          f.vx = clamp(f.vx + (dx * aside + hand.vx * 2.4) * k, -430, 430);
          f.vy = clamp(f.vy + (dy * aside + hand.vy * 2.4) * k, -430, 430);
        }
      }
      const was = f.y;
      f.x += (wind * (0.6 + f.layer * 0.35) + Math.sin(time * 0.9 + f.phase) * f.swing + f.vx) * dt;
      f.y += (f.fall + f.vy) * dt;
      f.vx *= calm;
      f.vy *= calm;
      f.angle += f.spin * dt;

      // Near flakes settle where there is snow already.
      if (f.layer === 1 && f.y > was) {
        for (const d of drifts) {
          const x = f.x - d.left;
          if (!d.shown || x < 4 || x > d.width - 4 || d.top < was - 30 || d.top > f.y + 60) continue;
          const level = d.top + surface(d, x);
          if (was <= level && f.y > level) {
            heap(d, x, f.gold ? 0.2 : f.r * 0.16);
            Object.assign(f, born(-12));
            break;
          }
        }
      }

      f.y -= scroll.speed * layer.air * dt;
      if (f.y > height + 14) Object.assign(f, born(-12));
      else if (f.y < -height * 0.35) f.y += height * 1.35;
      if (f.x > width + 14) f.x = -12;
      else if (f.x < -14) f.x = width + 12;
    }
  }

  function stepPieces(dt: number, scrolled: number, drifts: Drift[]) {
    const crumbs: [number, number, number][] = [];
    pieces = pieces.filter((p) => {
      const dust = p.look < 0;
      const was = p.y;
      p.age += dt;
      p.vy += (dust ? GRAVITY * 0.3 : GRAVITY) * dt;
      const drag = Math.exp(-(dust ? 2.6 : 1) * dt);
      p.vx *= drag;
      if (dust) p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.lands && p.vy > 0) {
        for (const d of drifts) {
          const x = p.x - d.left;
          if (!d.shown || d === p.from || x < 3 || x > d.width - 3) continue;
          const level = d.top + surface(d, x);
          if (was <= level && p.y > level) {
            heap(d, x, Math.min(3, p.r * 0.5));
            crumbs.push([p.x, level, p.r]);
            return false;
          }
        }
      }
      p.y -= scrolled;
      return p.age < p.life && p.y < height + 20;
    });
    for (const [x, y, r] of crumbs) powder(x, y - 1, r > 4 ? 4 : 2, 0, -50, null);
  }

  function stepGlints(dt: number, still: boolean, drifts: Drift[]) {
    for (const g of glints) g.age += dt;
    // Only on a page at rest: the drifts scroll with the page, this canvas does not.
    glints = still ? glints.filter((g) => g.age < 1.3 && g.drift.shown) : [];
    nextGlint -= dt;
    if (nextGlint > 0 || !still) return;
    nextGlint = between(1.2, 3);
    const places = drifts.filter((d) => d.shown && d.top > 90 && d.top < height - 10);
    const d = places[Math.floor(Math.random() * places.length)];
    if (!d) return;
    const x = between(0.12, 0.88) * d.width;
    if (surface(d, x) < -3) glints.push({ drift: d, x, age: 0, size: between(9, 15) });
  }

  function drawFlake(f: Flake, drifts: Drift[]) {
    const alpha = LAYERS[f.layer].alpha * dawn * (f.layer === 2 ? 1 : openness(f.x, f.y, f.r, drifts));
    if (alpha < 0.02) return;
    ctx.globalAlpha = alpha;
    if (f.gold) {
      const k = (f.r * 2.3 * scale) / 20;
      ctx.setTransform(k, 0, 0, k, f.x * scale, f.y * scale);
      ctx.rotate(f.angle);
      ctx.stroke(look.crystal.arms);
      ctx.fill(look.crystal.dot);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    } else {
      const s = f.r * 3.1;
      ctx.drawImage(look.ball.image, f.x - s / 2, f.y - s / 2, s, s);
    }
  }

  return {
    resize,
    lighten() {
      // Fewer flakes first; the canvas stays sharp enough for a phone the first time.
      share *= 0.5;
      sharpest = sharpest > 2 ? 2 : 1.5;
      resize();
    },
    step(dt, time, scroll, hand, drifts) {
      dawn = Math.min(1, dawn + dt / 1.6);
      stepFlakes(dt, time, scroll, hand, drifts);
      stepPieces(dt, scroll.by, drifts);
      stepGlints(dt, scroll.still, drifts);
    },
    draw(drifts) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      // Set again every frame: a new canvas size forgets them.
      ctx.imageSmoothingQuality = "high";
      ctx.strokeStyle = ctx.fillStyle = GOLD;
      ctx.lineWidth = 0.8;
      ctx.lineCap = "round";
      for (const f of flakes) if (f.layer < 2) drawFlake(f, drifts);
      for (const g of glints) {
        const glow = Math.sin((g.age / 1.3) * Math.PI);
        const s = g.size * (0.6 + 0.4 * glow);
        ctx.globalAlpha = glow;
        ctx.drawImage(look.spark.image, g.drift.left + g.x - s / 2, g.drift.top + surface(g.drift, g.x) + 1.5 - s / 2, s, s);
      }
      for (const p of pieces) {
        const left = 1 - p.age / p.life;
        ctx.globalAlpha = Math.min(1, left * 2.6);
        if (p.look < 0) {
          const s = p.r * 3.1;
          ctx.drawImage(look.ball.image, p.x - s / 2, p.y - s / 2, s, s);
          continue;
        }
        const s = p.r * 2.4 * (0.5 + 0.5 * left);
        ctx.setTransform(scale, 0, 0, scale, p.x * scale, p.y * scale);
        ctx.rotate(p.angle);
        ctx.drawImage(look.lumps[p.look].image, -s / 2, -s / 2, s, s);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
      }
      for (const f of flakes) if (f.layer === 2) drawFlake(f, drifts);
    },
    breakOff(from, x, y, size, hand) {
      const vx = clamp(hand.vx * 0.2, -260, 260);
      const vy = clamp(hand.vy * 0.12, -120, 80);
      if (pieces.length < MOST_PIECES) {
        pieces.push({
          x: x + between(-3, 3), y, vx: vx * between(0.4, 1.1) + between(-34, 34), vy: vy - between(15, 95),
          r: size * between(0.75, 1.15), age: 0, life: between(1, 1.7), angle: between(0, 6), spin: between(-5, 5),
          look: Math.floor(Math.random() * look.lumps.length), from, lands: Math.random() < 0.75,
        });
      }
      powder(x, y, 2, vx, vy, from);
    },
    puff(x, y) {
      for (const f of flakes) {
        const dx = f.x - x;
        const dy = f.y - y;
        const distance = Math.hypot(dx, dy) + 1;
        if (distance > REACH) continue;
        const push = (1 - distance / REACH) * 330;
        f.vx += (dx / distance) * push;
        f.vy += (dy / distance) * push;
      }
    },
  };
}
