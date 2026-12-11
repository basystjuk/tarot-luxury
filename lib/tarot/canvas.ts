/**
 * A card on the canvas of the «Зберегти» pictures — Карта дня (`daily-card/_share-image.ts`)
 * and Banana Tarot (`banana-tarot/_story.ts`) draw it with this one function, as the page
 * shows it: the deck's ratio, rounded corners, a soft shadow and the gold frame over the
 * picture's paper margin. Browser only.
 */

import { cardHeight } from "./deck";

const CARD_FILL = "#F5F0E8";
const FRAME = "#C4A97A";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

/** Draws the card `w` px wide at (x, y) and returns its height. Without a picture — the empty frame. */
export function drawCard(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  { reversed = false, frame = 5, radius = 18 }: { reversed?: boolean; frame?: number; radius?: number } = {},
): number {
  const h = Math.round(cardHeight(w));
  ctx.save();
  ctx.shadowColor = "rgba(28,21,18,0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = CARD_FILL;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
  if (img && img.naturalWidth > 0) {
    ctx.save();
    roundRect(ctx, x, y, w, h, radius);
    ctx.clip();
    // The file has the frame's ratio; «cover» only guards against a pixel of rounding.
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k;
    const ih = img.naturalHeight * k;
    ctx.translate(x + w / 2, y + h / 2);
    if (reversed) ctx.rotate(Math.PI);
    ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    ctx.restore();
  }
  ctx.strokeStyle = FRAME;
  ctx.lineWidth = frame;
  roundRect(ctx, x, y, w, h, radius);
  ctx.stroke();
  return h;
}
