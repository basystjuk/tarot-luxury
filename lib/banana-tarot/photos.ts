/**
 * Фото бананів Banana Tarot: `/banana-tarot/photos/<N>.webp` + розміри з `./photos.json`.
 *
 * Усі фото знято в єдиному масштабі (pxPerK пікселів на ширину карти «к» з оригінального тренду),
 * а `lengthK` — заміряна довжина банана в тих самих «к». Тому реальний розмір картинки в сантиметрах
 * рахується з довжини карти в базі: правки довжин у `base.json` не потребують нових фото.
 * Генерує файли й JSON: `banana/_scripts/export_web_photos.py`.
 */

import raw from "./photos.json";
import type { BananaCard } from "./types";

export interface PhotoMeta {
  /** Розмір файлу в пікселях. */
  w: number;
  h: number;
  /** Довжина банана на фото в «к» (уздовж осі). */
  lengthK: number;
}

interface PhotosFile {
  pxPerK: number;
  about: string;
  photos: Record<string, PhotoMeta>;
}

export const BANANA_PHOTOS = raw as PhotosFile;

/** Запас навколо найширшого фото в кадрі. */
const FRAME_MARGIN = 1.06;

export function photoSrc(photo: number): string {
  return `/banana-tarot/photos/${photo}.webp`;
}

export function photoMeta(photo: number): PhotoMeta | null {
  return BANANA_PHOTOS.photos[String(photo)] ?? null;
}

/** Реальний розмір усієї картинки (см) для карти: масштаб береться з її довжини. */
export function photoSizeCm(card: BananaCard): { wCm: number; hCm: number } | null {
  const m = photoMeta(card.photo);
  if (!m || m.lengthK <= 0) return null;
  const cmPerK = card.lengthCm / m.lengthK;
  return { wCm: (m.w / BANANA_PHOTOS.pxPerK) * cmPerK, hCm: (m.h / BANANA_PHOTOS.pxPerK) * cmPerK };
}

/**
 * Ширина кадру (см), у який влазить найширше фото колоди. Кадр однаковий для всіх карт,
 * тож «Міні» на екрані справді менший за «Гіганта» — у тій самій пропорції, що й у сантиметрах.
 */
export function frameWidthCm(cards: readonly BananaCard[]): number {
  let max = 0;
  for (const c of cards) {
    const s = photoSizeCm(c);
    if (s && s.wCm > max) max = s.wCm;
  }
  return max * FRAME_MARGIN;
}
