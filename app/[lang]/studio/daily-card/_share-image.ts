/**
 * The picture behind «Зберегти як зображення»: today's card and the days of the journal.
 *
 * Drawn on a canvas, like Banana Tarot's pictures (`banana-tarot/_story.ts`), not taken from
 * the page. The capture of the page that was here before copied only some of its styles and
 * none of its fonts: on an iPhone (owner, 2026-12-08) the label lay over the text, the frames
 * broke, the question ran past its frame, the buttons covered the affirmation, the footer was
 * cut and the fonts were the phone's own. This picture is the same on every phone and
 * computer: the site's fonts, no buttons, 1080 px wide and as tall as its text needs.
 */

export interface ImageBlock {
  label: string;
  text: string;
}

export interface CardImageInput {
  /** Over the date, e.g. «Ellen Soul · Карта дня». */
  tag: string;
  /** The card's day, in words. */
  date: string;
  /** The card's face, `/tarot/NN.webp`. */
  cardSrc: string;
  reversed: boolean;
  cardName: string;
  /** Under the name when the card is reversed. */
  reversedTag: string;
  /** Group and suit, e.g. «Молодший аркан · Жезли (Вогонь)». */
  arcana: string;
  question: ImageBlock | null;
  /** Meaning, advice, clarification: each in its own frame, the label over the text. */
  sections: ImageBlock[];
  affirmation: ImageBlock | null;
  /** At the bottom: the site's address. */
  footer: string;
}

const W = 1080;
/** At least 4:5, the portrait size of an Instagram post. */
const MIN_H = 1350;
/** The column of frames and text. */
const COL = 880;
const X0 = (W - COL) / 2;

// The palette tokens of globals.css :root, and the rose of the affirmation on the page.
const C = {
  cream50: "#FDFBF7",
  sand100: "#F2EBD9",
  sand400: "#C4A97A",
  warm900: "#1C1512",
  warm600: "#5C4530",
  gold500: "#B8883A",
  gold600: "#9A6E28",
  muted: "#7A6A58",
  roseFrom: "#F2DCD0",
  roseTo: "#E8C7B9",
  roseLine: "rgba(196,150,135,0.4)",
  roseLabel: "#7A4636",
  roseText: "#3A2418",
};

interface Fonts {
  serif: string;
  sans: string;
}

/** The day `YYYY-MM-DD` in words: «8 грудня 2026 р.», «December 8, 2026». */
export function formatDay(day: string, lang: "uk" | "ru" | "en"): string {
  const [y, m, d] = day.split("-").map(Number);
  if (!y || !m || !d) return day;
  return new Intl.DateTimeFormat(lang === "ru" ? "ru-RU" : lang === "en" ? "en-US" : "uk-UA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed: ${src}`));
    img.src = src;
  });
}

function fontVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

/** The site's fonts (next/font). The text decides what loads: Cyrillic is a file of its own. */
async function siteFonts(sample: string): Promise<Fonts> {
  const serif = fontVar("--font-cormorant", "Georgia, serif");
  const sans = fontVar("--font-jost", "system-ui, sans-serif");
  const faces = [`500 64px ${serif}`, `italic 400 40px ${serif}`, `italic 500 46px ${serif}`, `400 33px ${sans}`, `500 24px ${sans}`];
  await Promise.all(faces.map((font) => document.fonts?.load(font, sample))).catch(() => {});
  return { serif, sans };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Capitals with air between them, centred on `cx`: `letterSpacing` is not in every browser. */
function spaced(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, spacing: number) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = "left";
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + spacing;
  });
}

/** A word wider than the column (a long link) goes on in pieces that fit. */
function fitWord(ctx: CanvasRenderingContext2D, word: string, width: number): string[] {
  if (ctx.measureText(word).width <= width) return [word];
  const pieces: string[] = [];
  let piece = "";
  for (const ch of word) {
    if (piece && ctx.measureText(piece + ch).width > width) {
      pieces.push(piece);
      piece = ch;
    } else piece += ch;
  }
  if (piece) pieces.push(piece);
  return pieces;
}

/** Lines of at most `width` px in the current font, for each paragraph of the text. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[][] {
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const lines: string[] = [];
      let line = "";
      for (const word of p.split(/\s+/)) {
        for (const piece of fitWord(ctx, word, width)) {
          const next = line ? `${line} ${piece}` : piece;
          if (!line || ctx.measureText(next).width <= width) line = next;
          else {
            lines.push(line);
            line = piece;
          }
        }
      }
      if (line) lines.push(line);
      return lines;
    });
}

function drawCard(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, reversed: boolean) {
  ctx.save();
  ctx.shadowColor = "rgba(28,21,18,0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = C.cream50;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.restore();
  if (img) {
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.clip();
    if (reversed) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(Math.PI);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  }
  ctx.strokeStyle = C.sand400;
  ctx.lineWidth = 5;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();
}

/**
 * Lays the picture out from `top` and returns its height. With `draw` false it only measures,
 * so the canvas can be made exactly as tall as the text needs.
 */
function compose(ctx: CanvasRenderingContext2D, input: CardImageInput, f: Fonts, card: HTMLImageElement | null, draw: boolean, top: number): number {
  ctx.textBaseline = "middle";
  let y = top + 104;

  /** One line, centred in a box `lh` high. */
  const line = (text: string, font: string, color: string, lh: number, align: "center" | "left" = "center", x = W / 2) => {
    if (draw) {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(text, x, y + lh / 2);
    }
    y += lh;
  };
  /** Small capitals with air, like the labels of the page. */
  const label = (text: string, color: string, lh = 36, size = 24) => {
    if (draw) {
      ctx.font = `500 ${size}px ${f.sans}`;
      ctx.fillStyle = color;
      spaced(ctx, text.toUpperCase(), W / 2, y + lh / 2, 6);
    }
    y += lh;
  };
  /** The short gold line under a frame's label (the page underlines it). */
  const rule = (color: string) => {
    if (draw) {
      ctx.fillStyle = color;
      ctx.fillRect(W / 2 - 24, y + 10, 48, 2);
    }
    y += 34;
  };
  const frame = (h: number, fill: string | CanvasGradient, stroke: string) => {
    if (!draw) return;
    roundRect(ctx, X0, y, COL, h, 28);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  };

  // Tag and date.
  label(input.tag, C.gold500, 40, 26);
  line(input.date, `400 28px ${f.sans}`, C.muted, 44);

  // The card, in a soft golden glow.
  y += 40;
  const cw = 300;
  const ch = card ? Math.round((cw * card.naturalHeight) / card.naturalWidth) : 516;
  if (draw) {
    const cy = y + ch / 2;
    const glow = ctx.createRadialGradient(W / 2, cy, 40, W / 2, cy, 640);
    glow.addColorStop(0, "rgba(212,168,83,0.22)");
    glow.addColorStop(1, "rgba(212,168,83,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, cy - 640, W, 1280);
    drawCard(ctx, card, (W - cw) / 2, y, cw, ch, input.reversed);
  }
  y += ch + 44;

  // Name, reversed, group and suit.
  const nameFont = `500 64px ${f.serif}`;
  ctx.font = nameFont;
  for (const l of wrap(ctx, input.cardName, COL).flat()) line(l, nameFont, C.warm900, 76);
  if (input.reversed) label(input.reversedTag, C.gold500, 40);
  line(input.arcana, `400 28px ${f.sans}`, C.muted, 44);

  // The question.
  if (input.question) {
    y += 48;
    const font = `italic 400 40px ${f.serif}`;
    ctx.font = font;
    const lines = wrap(ctx, `“${input.question.text}”`, COL - 112).flat();
    frame(40 + 36 + 14 + lines.length * 54 + 40, "rgba(196,169,122,0.08)", "rgba(196,169,122,0.3)");
    y += 40;
    label(input.question.label, C.gold500);
    y += 14;
    for (const l of lines) line(l, font, C.warm600, 54);
    y += 40;
  }

  // Meaning, advice, clarification.
  const body = `400 33px ${f.sans}`;
  for (const s of input.sections) {
    y += 28;
    ctx.font = body;
    const paras = wrap(ctx, s.text, COL - 104);
    const textH = paras.reduce((h, p) => h + p.length * 50, 0) + (paras.length - 1) * 20;
    frame(44 + 36 + 34 + textH + 44, "rgba(196,169,122,0.07)", "rgba(196,169,122,0.28)");
    y += 44;
    label(s.label, C.gold500);
    rule("rgba(196,169,122,0.6)");
    paras.forEach((p, i) => {
      if (i > 0) y += 20;
      for (const l of p) line(l, body, C.warm600, 50, "left", X0 + 52);
    });
    y += 44;
  }

  // The affirmation, rose as on the page.
  if (input.affirmation) {
    y += 28;
    const font = `italic 500 46px ${f.serif}`;
    ctx.font = font;
    const lines = wrap(ctx, `“${input.affirmation.text}”`, COL - 112).flat();
    const h = 48 + 36 + 34 + lines.length * 60 + 48;
    let fill: string | CanvasGradient = C.roseFrom;
    if (draw) {
      const g = ctx.createLinearGradient(X0, y, X0 + COL, y + h);
      g.addColorStop(0, C.roseFrom);
      g.addColorStop(1, C.roseTo);
      fill = g;
    }
    frame(h, fill, C.roseLine);
    y += 48;
    label(input.affirmation.label, C.roseLabel);
    rule("rgba(122,70,54,0.45)");
    for (const l of lines) line(l, font, C.roseText, 60);
    y += 48;
  }

  // The site's address.
  y += 64;
  label(input.footer, C.gold600);
  return y + 96 - top;
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png");
  });
}

export async function renderCardImage(input: CardImageInput): Promise<Blob> {
  const sample = [
    input.tag, input.date, input.cardName, input.reversedTag, input.arcana, input.footer,
    input.question?.label, input.question?.text, input.affirmation?.label, input.affirmation?.text,
    ...input.sections.flatMap((s) => [s.label, s.text]),
  ].filter(Boolean).join(" ");
  const [fonts, card] = await Promise.all([siteFonts(sample), loadImage(input.cardSrc).catch(() => null)]);

  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) throw new Error("canvas 2d unavailable");
  const height = compose(probe, input, fonts, card, false, 0);

  const H = Math.max(MIN_H, Math.ceil(height));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d unavailable");
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.cream50);
  bg.addColorStop(1, C.sand100);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  compose(ctx, input, fonts, card, true, Math.floor((H - height) / 2));
  ctx.strokeStyle = "rgba(196,169,122,0.55)";
  ctx.lineWidth = 2;
  roundRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.stroke();
  return toPng(canvas);
}
