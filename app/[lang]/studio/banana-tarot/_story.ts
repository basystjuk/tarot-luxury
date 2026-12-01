/**
 * Картинки Banana Tarot (1080×1920, формат Stories) — малюємо на canvas напряму, без захоплення DOM:
 * так результат однаковий на всіх телефонах і не залежить від верстки сторінки.
 * Імен на картинках немає (щоб не висміювати реальних людей публічно): у результаті — карта, банан,
 * розміри й опис; у колекції — маска «А*****», вік, карта й мініатюра банана.
 */

import { splitEmoji } from "@/lib/banana-tarot/texts";

export interface StoryInput {
  tag: string;
  title: string;
  tarotSrc: string;
  cardName: string;
  typeLine: string;
  photoSrc: string;
  /** Реальний розмір усієї картинки банана, см. */
  photoCm: { wCm: number; hCm: number };
  /** Ширина спільного кадру колоди, см — щоб масштаб збігався зі сторінкою. */
  frameCm: number;
  scaleCm: number;
  scaleLabel: string;
  lengthLabel: string;
  lengthValue: string;
  thicknessLabel: string;
  thicknessValue: string;
  description: string;
  card2Line: string | null;
  /** Instagram без «@» — внизу картинки зі значком. */
  instagram: string;
}

export interface CollectionInput {
  tag: string;
  title: string;
  subtitle: string;
  rows: { who: string; card: string; size: string; photoSrc: string; photoCm: { wCm: number; hCm: number } }[];
  /** Ширина спільного кадру колоди, см — мініатюри в одному масштабі. */
  frameCm: number;
  more: string | null;
  total: string;
  joke: string;
  /** Instagram без «@» — внизу картинки зі значком. */
  instagram: string;
}

const W = 1080;
const H = 1920;

// Кольори — наявні токени палітри (globals.css :root).
const C = {
  cream50: "#FDFBF7",
  sand100: "#F2EBD9",
  sand400: "#C4A97A",
  warm900: "#1C1512",
  warm600: "#5C4530",
  gold500: "#B8883A",
  gold600: "#9A6E28",
  muted: "#7A6A58",
  cardFace: "#F5F0E8",
};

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

async function fonts(): Promise<{ serif: string; sans: string }> {
  const serif = fontVar("--font-cormorant", "Georgia, serif");
  const sans = fontVar("--font-jost", "system-ui, sans-serif");
  await Promise.all([
    document.fonts?.load(`400 88px ${serif}`),
    document.fonts?.load(`italic 400 38px ${serif}`),
    document.fonts?.load(`500 26px ${sans}`),
  ]).catch(() => {});
  return { serif, sans };
}

function canvas2d(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d unavailable");
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  return { canvas, ctx };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Кремове тло із золотим сяйвом і тонкою рамкою. */
function background(ctx: CanvasRenderingContext2D) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, C.cream50);
  bg.addColorStop(1, C.sand100);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 760);
  glow.addColorStop(0, "rgba(212,168,83,0.22)");
  glow.addColorStop(1, "rgba(212,168,83,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(196,169,122,0.55)";
  ctx.lineWidth = 2;
  roundRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.stroke();
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacingPx: number) {
  // letterSpacing є не скрізь — малюємо посимвольно, по центру.
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacingPx * (chars.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = "left";
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i] + spacingPx;
  });
  ctx.textAlign = "center";
}

/** Підвал картинки: значок Instagram + «@нік», разом по центру (рішення власника 2026-12-01). */
function instagramFooter(ctx: CanvasRenderingContext2D, handle: string, y: number, sans: string) {
  const text = `@${handle}`;
  const spacing = 2;
  const icon = 40;
  const gap = 16;
  ctx.font = `500 32px ${sans}`;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const textW = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const x0 = W / 2 - (icon + gap + textW) / 2;
  // Значок — ті самі контури, що в components/ui/SocialIcons.tsx (24×24 → icon px).
  const k = icon / 24;
  const top = y - 11 - icon / 2;
  ctx.save();
  ctx.strokeStyle = C.gold600;
  ctx.fillStyle = C.gold600;
  ctx.lineWidth = 1.6 * k;
  roundRect(ctx, x0 + 2 * k, top + 2 * k, 20 * k, 20 * k, 5 * k);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x0 + 12 * k, top + 12 * k, 4 * k, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x0 + 17.5 * k, top + 6.5 * k, 0.9 * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.warm600;
  ctx.textAlign = "left";
  let cx = x0 + icon + gap;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i] + spacing;
  });
  ctx.textAlign = "center";
}

/** Шрифти для тексту й для емодзі: емодзі завжди прямі, навіть у курсивному рядку. */
interface RichFont {
  text: string;
  emoji: string;
}

function richWidth(ctx: CanvasRenderingContext2D, text: string, f: RichFont): number {
  let w = 0;
  for (const part of splitEmoji(text)) {
    ctx.font = part.emoji ? f.emoji : f.text;
    w += ctx.measureText(part.text).width;
  }
  return w;
}

function fillRichCentered(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, f: RichFont) {
  let x = cx - richWidth(ctx, text, f) / 2;
  ctx.textAlign = "left";
  for (const part of splitEmoji(text)) {
    ctx.font = part.emoji ? f.emoji : f.text;
    ctx.fillText(part.text, x, y);
    x += ctx.measureText(part.text).width;
  }
  ctx.textAlign = "center";
}

function wrapRich(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, f: RichFont): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (richWidth(ctx, test, f) <= maxWidth || !line) line = test;
    else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Абзац по центру, до `maxLines` рядків; довший — дрібнішим кеглем. `maxBaseline` — нижче цієї лінії
 * не заходить жоден рядок (щоб текст не наліз на те, що під ним). Повертає висоту.
 */
function paragraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  y: number,
  opts: {
    family: string;
    italic: boolean;
    size: number;
    minSize: number;
    maxLines: number;
    width: number;
    color: string;
    maxBaseline?: number;
  },
): number {
  const limit = opts.maxBaseline ?? Infinity;
  const fontAt = (size: number): RichFont => ({
    text: `${opts.italic ? "italic " : ""}400 ${size}px ${opts.family}`,
    emoji: `400 ${size}px ${opts.family}`,
  });
  let size = opts.size;
  let f = fontAt(size);
  let lines = wrapRich(ctx, text, opts.width, f);
  for (; size >= opts.minSize; size -= 2) {
    f = fontAt(size);
    lines = wrapRich(ctx, text, opts.width, f);
    const lh = Math.round(size * 1.28);
    if (lines.length <= opts.maxLines && y + (lines.length - 1) * lh <= limit) break;
  }
  size = Math.max(size, opts.minSize);
  const lh = Math.round(size * 1.28);
  const fits = Math.max(1, Math.min(opts.maxLines, Math.floor((limit - y) / lh) + 1));
  if (lines.length > fits) lines = [...lines.slice(0, fits - 1), `${lines[fits - 1].replace(/[\s,.;:—-]+$/u, "")}…`];
  ctx.fillStyle = opts.color;
  lines.forEach((l, i) => fillRichCentered(ctx, l, W / 2, y + i * lh, f));
  return lines.length * lh;
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png");
  });
}

export async function renderStory(input: StoryInput): Promise<Blob> {
  const { serif, sans } = await fonts();
  const [tarot, photo] = await Promise.all([loadImage(input.tarotSrc), loadImage(input.photoSrc)]);
  const { canvas, ctx } = canvas2d();
  background(ctx);

  // Шапка.
  ctx.fillStyle = C.gold500;
  ctx.font = `500 26px ${sans}`;
  spaced(ctx, input.tag.toUpperCase(), W / 2, 168, 7);
  ctx.fillStyle = C.warm900;
  ctx.font = `400 92px ${serif}`;
  ctx.fillText(input.title, W / 2, 268);

  // Карта таро.
  const cw = 270;
  const ch = Math.round((cw * 352) / 200);
  const cx = (W - cw) / 2;
  const cy = 312;
  ctx.save();
  ctx.shadowColor = "rgba(28,21,18,0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = C.cardFace;
  roundRect(ctx, cx, cy, cw, ch, 18);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, cx, cy, cw, ch, 18);
  ctx.clip();
  const fit = Math.min(cw / tarot.naturalWidth, ch / tarot.naturalHeight);
  const tw = tarot.naturalWidth * fit;
  const th = tarot.naturalHeight * fit;
  ctx.drawImage(tarot, cx + (cw - tw) / 2, cy + (ch - th) / 2, tw, th);
  ctx.restore();
  ctx.strokeStyle = C.sand400;
  ctx.lineWidth = 6;
  roundRect(ctx, cx, cy, cw, ch, 18);
  ctx.stroke();

  // Назва карти й тип.
  let y = cy + ch + 74;
  ctx.fillStyle = C.warm900;
  ctx.font = `500 54px ${serif}`;
  ctx.fillText(input.cardName, W / 2, y);
  y += 46;
  ctx.fillStyle = C.muted;
  ctx.font = `400 28px ${sans}`;
  ctx.fillText(input.typeLine, W / 2, y);

  // Банан у реальному масштабі (той самий масштаб, що й у шкали).
  const zoneTop = y + 34;
  // Підвал знизу вгору: Instagram → рядок другої карти (якщо є) → межа опису.
  // З другою картою банан трохи нижчий, щоб опис не ліз на рядок і підвал.
  const footerY = H - 150;
  const card2Y = footerY - 84;
  const hasCard2 = Boolean(input.card2Line);
  const zoneH = hasCard2 ? 250 : 300;
  const pxPerCm = Math.min(860 / input.frameCm, zoneH / input.photoCm.hCm);
  const pw = input.photoCm.wCm * pxPerCm;
  const ph = input.photoCm.hCm * pxPerCm;
  ctx.save();
  ctx.shadowColor = "rgba(28,21,18,0.18)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;
  ctx.drawImage(photo, (W - pw) / 2, zoneTop + (zoneH - ph) / 2, pw, ph);
  ctx.restore();

  // Шкала.
  const barW = input.scaleCm * pxPerCm;
  const barY = zoneTop + zoneH + 30;
  ctx.strokeStyle = C.gold500;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo((W - barW) / 2, barY);
  ctx.lineTo((W + barW) / 2, barY);
  ctx.moveTo((W - barW) / 2, barY - 10);
  ctx.lineTo((W - barW) / 2, barY + 10);
  ctx.moveTo((W + barW) / 2, barY - 10);
  ctx.lineTo((W + barW) / 2, barY + 10);
  ctx.stroke();
  ctx.fillStyle = C.gold600;
  ctx.font = `500 24px ${sans}`;
  ctx.fillText(input.scaleLabel, W / 2, barY + 40);

  // Розміри.
  y = barY + 120;
  const colX = [W / 2 - 220, W / 2 + 220];
  ctx.fillStyle = C.gold500;
  ctx.font = `500 24px ${sans}`;
  spaced(ctx, input.lengthLabel.toUpperCase(), colX[0], y, 5);
  spaced(ctx, input.thicknessLabel.toUpperCase(), colX[1], y, 5);
  ctx.fillStyle = C.warm900;
  ctx.font = `400 84px ${serif}`;
  ctx.fillText(input.lengthValue, colX[0], y + 84);
  ctx.fillText(input.thicknessValue, colX[1], y + 84);
  ctx.strokeStyle = "rgba(196,169,122,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, y - 24);
  ctx.lineTo(W / 2, y + 96);
  ctx.stroke();

  // Опис (курсив; емодзі прямі).
  y += hasCard2 ? 150 : 170;
  paragraph(ctx, input.description, y, {
    family: serif,
    italic: true,
    size: 40,
    minSize: 32,
    maxLines: 4,
    width: 880,
    color: C.warm600,
    maxBaseline: hasCard2 ? card2Y - 72 : footerY - 80,
  });

  if (input.card2Line) {
    ctx.fillStyle = C.gold600;
    ctx.font = `500 30px ${sans}`;
    ctx.fillText(input.card2Line, W / 2, card2Y);
  }

  instagramFooter(ctx, input.instagram, footerY, sans);
  return toPng(canvas);
}

/** Колекція обранців: маска, вік, карта, мініатюра банана, розмір; внизу сума сантиметрів і жарт. */
export async function renderCollection(input: CollectionInput): Promise<Blob> {
  const { serif, sans } = await fonts();
  const sources = [...new Set(input.rows.map((r) => r.photoSrc))];
  const loaded = await Promise.all(sources.map((src) => loadImage(src).catch(() => null)));
  const photos = new Map(sources.map((src, i) => [src, loaded[i]]));
  const { canvas, ctx } = canvas2d();
  background(ctx);

  ctx.fillStyle = C.gold500;
  ctx.font = `500 26px ${sans}`;
  spaced(ctx, input.tag.toUpperCase(), W / 2, 168, 7);
  ctx.fillStyle = C.warm900;
  fillRichCentered(ctx, input.title, W / 2, 272, { text: `400 96px ${serif}`, emoji: `400 80px ${serif}` });
  ctx.fillStyle = C.muted;
  ctx.font = `400 32px ${sans}`;
  ctx.fillText(input.subtitle, W / 2, 330);

  // Рядки: № · маска й вік / карта · мініатюра банана · розмір.
  const top = 410;
  const rowH = 86;
  const maxH = Math.max(1, ...input.rows.map((r) => r.photoCm.hCm));
  const pxPerCm = Math.min(200 / input.frameCm, (rowH - 18) / maxH);
  ctx.strokeStyle = "rgba(196,169,122,0.35)";
  ctx.lineWidth = 1.5;
  input.rows.forEach((r, i) => {
    const mid = top + i * rowH;
    ctx.textAlign = "left";
    ctx.fillStyle = C.gold600;
    ctx.font = `500 28px ${sans}`;
    ctx.fillText(`${i + 1}.`, 104, mid + 10);
    ctx.fillStyle = C.warm900;
    ctx.font = `500 34px ${serif}`;
    ctx.fillText(r.who, 158, mid - 2);
    ctx.fillStyle = C.muted;
    ctx.font = `400 23px ${sans}`;
    ctx.fillText(r.card, 158, mid + 28);
    const img = photos.get(r.photoSrc);
    if (img) {
      const w = r.photoCm.wCm * pxPerCm;
      const h = r.photoCm.hCm * pxPerCm;
      ctx.save();
      ctx.shadowColor = "rgba(28,21,18,0.16)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.drawImage(img, 650 - w / 2, mid + 4 - h / 2, w, h);
      ctx.restore();
    }
    ctx.textAlign = "right";
    ctx.fillStyle = C.warm900;
    ctx.font = `500 31px ${serif}`;
    ctx.fillText(r.size, W - 104, mid + 10);
    ctx.textAlign = "center";
    ctx.beginPath();
    ctx.moveTo(104, mid + rowH / 2);
    ctx.lineTo(W - 104, mid + rowH / 2);
    ctx.stroke();
  });
  let y = top + input.rows.length * rowH;
  if (input.more) {
    ctx.fillStyle = C.muted;
    ctx.font = `italic 400 30px ${serif}`;
    ctx.fillText(input.more, W / 2, y + 30);
    y += 50;
  }

  // Підсумок і жарт.
  y += 90;
  ctx.fillStyle = C.warm900;
  fillRichCentered(ctx, input.total, W / 2, y, { text: `400 60px ${serif}`, emoji: `400 52px ${serif}` });
  y += 72;
  paragraph(ctx, input.joke, y, {
    family: serif,
    italic: true,
    size: 38,
    minSize: 30,
    maxLines: 3,
    width: 860,
    color: C.warm600,
    maxBaseline: H - 110 - 72,
  });

  instagramFooter(ctx, input.instagram, H - 110, sans);
  return toPng(canvas);
}

/**
 * «Зберегти»: на телефоні — системне меню (там «Зберегти зображення» і Instagram),
 * на компʼютері — звичайне завантаження файлу.
 */
export async function saveImage(blob: Blob, filename: string, text: string): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  const phone = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  if (phone && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as DOMException)?.name === "AbortError") return "cancelled";
      // NotAllowedError тощо — падаємо на завантаження.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
