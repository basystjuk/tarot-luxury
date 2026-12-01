"use client";

/**
 * Візуальні частини Banana Tarot: сорочка колоди сайту, переворот карти, тасування,
 * банан у реальному масштабі та оверлей «богиня». Логіки тут немає — лише показ.
 */

import { Fragment, useEffect, useRef } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { TAROT_CARDS } from "@/lib/data/tarot-cards";
import type { BananaCard } from "@/lib/banana-tarot/types";
import { photoMeta, photoSizeCm, photoSrc } from "@/lib/banana-tarot/photos";
import { splitEmoji } from "@/lib/banana-tarot/texts";

/** Текст, у якому емодзі завжди прямі: у курсиві браузер нахиляє їх синтетично («косі смайли»). */
export function Upright({ text }: { text: string }) {
  return (
    <>
      {splitEmoji(text).map((part, i) =>
        part.emoji ? (
          <span key={i} className="not-italic">
            {part.text}
          </span>
        ) : (
          <Fragment key={i}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Сорочка колоди Ellen Soul — та сама, що в «Карті дня».
 * `flat` — легка тінь для колоди при тасуванні: сім глибоких тіней разом зливаються в сіру пляму.
 */
export function CardBack({ flat = false }: { flat?: boolean }) {
  const shadow = flat
    ? "shadow-[0_4px_14px_rgba(28,21,18,0.12)]"
    : "shadow-[0_20px_60px_rgba(0,0,0,0.28),0_0_0_1px_rgba(196,169,122,0.18)]";
  return (
    <div className={`absolute inset-0 overflow-hidden rounded-2xl border-4 border-[#C4A97A] ${shadow}`}>
      <div className="flex h-full w-full flex-col items-center justify-between bg-[linear-gradient(160deg,#4A2E08_0%,#7A5018_20%,#C4A250_50%,#7A5018_80%,#4A2E08_100%)] px-4 py-6">
        <div className="flex w-full flex-col items-center gap-1">
          <div className="w-[76%] border-t-2 border-[rgba(255,238,180,0.65)]" />
          <div className="w-[52%] border-t border-[rgba(255,238,180,0.4)]" />
        </div>
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[rgba(255,238,180,0.55)] bg-[rgba(0,0,0,0.18)]">
            <span className="text-2xl text-[#FFF8E7]">✦</span>
          </div>
          <p className="text-[8px] font-medium uppercase tracking-[0.32em] text-[rgba(255,240,190,0.88)]">Ellen Soul</p>
        </div>
        <div className="flex w-full flex-col items-center gap-1">
          <div className="w-[52%] border-b border-[rgba(255,238,180,0.4)]" />
          <div className="w-[76%] border-b-2 border-[rgba(255,238,180,0.65)]" />
        </div>
      </div>
    </div>
  );
}

const CARD_SIZE = {
  lg: "h-[352px] w-[200px]",
  sm: "h-[240px] w-[136px]",
} as const;

/**
 * Карта колоди сайту з 3D-переворотом (як у «Карті дня»).
 * Фото — напряму з /public (unoptimized): сторінка підвантажує їх під час тасування,
 * тож до перевороту картинка вже в кеші.
 */
export function TarotFlipCard({
  index,
  flipped,
  reduced,
  alt,
  size = "lg",
}: {
  index: number;
  flipped: boolean;
  reduced: boolean;
  alt: string;
  size?: keyof typeof CARD_SIZE;
}) {
  const card = TAROT_CARDS[index];
  return (
    <div className={`${CARD_SIZE[size]} shrink-0 [perspective:1200px]`}>
      <div
        className={`relative h-full w-full will-change-transform [transform-style:preserve-3d] ${
          reduced ? "" : "transition-transform duration-[850ms] ease-[cubic-bezier(0.33,1,0.68,1)]"
        } ${flipped ? "[transform:rotateY(180deg)]" : ""}`}
      >
        <div className="absolute inset-0 [-webkit-backface-visibility:hidden] [backface-visibility:hidden]">
          <CardBack />
        </div>
        <div className="absolute inset-0 overflow-hidden rounded-2xl border-4 border-[#C4A97A] bg-[#F5F0E8] shadow-[0_20px_60px_rgba(0,0,0,0.32)] [-webkit-backface-visibility:hidden] [backface-visibility:hidden] [transform:rotateY(180deg)]">
          {card && <Image src={card.image} alt={alt} fill unoptimized loading="eager" className="object-contain" />}
        </div>
      </div>
    </div>
  );
}

// Фіксовані «іскри» навколо колоди (без Math.random у рендері).
const SPARKS = [
  { x: -118, y: 40, d: 0.0, s: "text-sm" },
  { x: 112, y: 70, d: 0.5, s: "text-xs" },
  { x: -92, y: 210, d: 1.0, s: "text-xs" },
  { x: 124, y: 196, d: 1.4, s: "text-sm" },
  { x: -40, y: -16, d: 1.9, s: "text-xs" },
  { x: 58, y: 268, d: 2.3, s: "text-sm" },
  { x: 16, y: 120, d: 2.7, s: "text-xs" },
];

/**
 * Траєкторія «тасування» без зупинок: одна безперервна хвиля (1,5 розмаху) під плавною обгорткою
 * sin(πt) — старт і фініш мʼякі, а посередині карти не завмирають (раніше кожен відрізок мав свій
 * easeInOut, і на телефоні рух виглядав ривками). Рахуємо один раз на рівні модуля.
 */
const RIFFLE_STEPS = 32;
const RIFFLE_TIMES = Array.from({ length: RIFFLE_STEPS + 1 }, (_, k) => k / RIFFLE_STEPS);
function riffle(count: number, compact: boolean) {
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const dx = (compact ? 30 : 44) + i * 4;
    const x: number[] = [];
    const y: number[] = [];
    const rotate: number[] = [];
    for (const t of RIFFLE_TIMES) {
      const px = side * dx * Math.sin(Math.PI * t) * Math.sin(3 * Math.PI * t);
      x.push(Math.round(px * 10) / 10);
      y.push(Math.round((-i * 1.5 - Math.abs(px) * 0.28) * 10) / 10);
      rotate.push(Math.round((px / dx) * 13 * 10) / 10);
    }
    return { x, y, rotate };
  });
}
const RIFFLE = { lg: riffle(7, false), sm: riffle(4, true) };

/** Тасування колоди: карти розлітаються й сходяться, під ними — рядки, що змінюються. */
export function ShuffleDeck({
  lines,
  durationMs,
  reduced,
  compact = false,
}: {
  lines: string[];
  durationMs: number;
  reduced: boolean;
  compact?: boolean;
}) {
  const dur = durationMs / 1000;
  const count = compact ? 4 : 7;
  const box = compact ? "h-[184px] w-[104px]" : "h-[264px] w-[150px]";
  const per = dur / Math.max(lines.length, 1);
  return (
    <div className="flex w-full flex-col items-center gap-8 py-2" role="status" aria-live="polite">
      <div className={`relative ${box}`}>
        <motion.div
          aria-hidden
          className="absolute -inset-14 rounded-full bg-[radial-gradient(circle,rgba(212,168,83,0.32),transparent_65%)] will-change-[transform,opacity]"
          animate={reduced ? { opacity: 0.6 } : { opacity: [0.35, 0.85, 0.35], scale: [0.94, 1.06, 0.94] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: "easeInOut" }}
        />
        {(compact ? RIFFLE.sm : RIFFLE.lg).slice(0, count).map((path, i) => {
          return (
            <motion.div
              key={i}
              className="absolute inset-0 will-change-transform"
              initial={{ x: 0, y: -i * 1.5, rotate: 0 }}
              animate={reduced ? { opacity: [1, 0.85, 1] } : path}
              transition={{
                duration: dur,
                ease: "linear",
                times: reduced ? undefined : RIFFLE_TIMES,
                delay: reduced ? 0 : i * 0.03,
              }}
            >
              <CardBack flat />
            </motion.div>
          );
        })}
        {!reduced &&
          !compact &&
          SPARKS.map((p, i) => (
            <motion.span
              key={i}
              aria-hidden
              className={`pointer-events-none absolute left-1/2 top-0 text-[#D4A853] ${p.s}`}
              initial={{ opacity: 0, x: p.x, y: p.y }}
              animate={{ opacity: [0, 1, 0], y: [p.y, p.y - 26, p.y - 44], scale: [0.6, 1.1, 0.6] }}
              transition={{ duration: 1.6, delay: p.d, repeat: Infinity, repeatDelay: 0.4, ease: "easeOut" }}
            >
              ✦
            </motion.span>
          ))}
      </div>
      <div className="relative h-8 w-full">
        {lines.map((line, k) => (
          <motion.p
            key={k}
            className="absolute inset-x-0 text-center text-lg italic text-[#7A6A58] [font-family:var(--font-cormorant)]"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: k === lines.length - 1 ? [0, 1, 1] : [0, 1, 1, 0], y: k === lines.length - 1 ? [6, 0, 0] : [6, 0, 0, -6] }}
            transition={{
              duration: per,
              delay: k * per,
              times: k === lines.length - 1 ? [0, 0.25, 1] : [0, 0.2, 0.8, 1],
            }}
          >
            <Upright text={line} />
          </motion.p>
        ))}
      </div>
    </div>
  );
}

/**
 * Банан у реальному масштабі: фото займає частку спільного кадру колоди (frameCm),
 * тож розміри різних карт на екрані порівнювані. Під фото — шкала на `scaleCm` см.
 */
export function BananaSpecimen({
  card,
  frameCm,
  alt,
  scaleCm,
  scaleLabel,
}: {
  card: BananaCard;
  frameCm: number;
  alt: string;
  scaleCm: number;
  scaleLabel: string;
}) {
  const meta = photoMeta(card.photo);
  const size = photoSizeCm(card);
  if (!meta || !size) return null;
  const photoPct = Math.min(100, (size.wCm / frameCm) * 100);
  const barPct = (scaleCm / frameCm) * 100;
  return (
    <figure className="w-full rounded-2xl border border-[rgba(196,169,122,0.25)] bg-[radial-gradient(ellipse_70%_60%_at_50%_45%,rgba(212,168,83,0.12),transparent)] px-4 pb-5 pt-7 sm:px-8">
      <div className="flex min-h-24 items-center justify-center">
        <Image
          src={photoSrc(card.photo)}
          width={meta.w}
          height={meta.h}
          alt={alt}
          unoptimized
          loading="eager"
          className="h-auto [filter:drop-shadow(0_10px_14px_rgba(28,21,18,0.16))]"
          style={{ width: `${photoPct}%` }}
        />
      </div>
      <figcaption className="mt-5 flex flex-col items-center gap-1.5" aria-hidden>
        <span className="relative block h-2.5 border-x-2 border-[#B8883A]" style={{ width: `${barPct}%` }}>
          <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[#B8883A]" />
        </span>
        <span className="text-[11px] uppercase tracking-[0.18em] text-[#9A6E28]">{scaleLabel}</span>
      </figcaption>
    </figure>
  );
}

// Конфеті для «богині»: позиції фіксовані, щоб рендер був чистим.
const CONFETTI = [
  { x: 6, d: 0.0, t: 4.2, g: "✦" },
  { x: 14, d: 1.1, t: 3.6, g: "♥" },
  { x: 22, d: 0.4, t: 4.8, g: "👑" },
  { x: 30, d: 1.8, t: 3.9, g: "✧" },
  { x: 38, d: 0.8, t: 4.4, g: "🍌" },
  { x: 46, d: 2.3, t: 3.7, g: "✦" },
  { x: 54, d: 0.2, t: 4.6, g: "♥" },
  { x: 62, d: 1.5, t: 4.0, g: "✧" },
  { x: 70, d: 0.6, t: 3.8, g: "👑" },
  { x: 78, d: 2.0, t: 4.5, g: "✦" },
  { x: 86, d: 1.2, t: 4.1, g: "🍌" },
  { x: 94, d: 0.3, t: 3.9, g: "♥" },
  { x: 10, d: 2.6, t: 4.3, g: "✧" },
  { x: 50, d: 3.0, t: 4.0, g: "✦" },
  { x: 90, d: 2.8, t: 4.7, g: "✧" },
];

/** Святковий оверлей: «Ти просто богиня!» (3-й обранець) і «Ненаситна!» з колекцією (7-й). */
export function CelebrationOverlay({
  open,
  glyph,
  title,
  text,
  note,
  actions,
  reduced,
  onClose,
}: {
  open: boolean;
  glyph: string;
  title: string;
  text: string;
  /** Рядок під заголовком (заклик), необовʼязковий. */
  note?: string;
  /** Перша кнопка — головна (отримує фокус). */
  actions: { label: string; onClick: () => void }[];
  reduced: boolean;
  onClose: () => void;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bt-celebration-title"
          className="fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-[rgba(28,21,18,0.88)] px-6 sm:bg-[rgba(28,21,18,0.8)] sm:backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          onClick={onClose}
        >
          {!reduced &&
            CONFETTI.map((c, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="pointer-events-none absolute bottom-0 text-2xl text-[#E8C98A] will-change-[transform,opacity]"
                style={{ left: `${c.x}%` }}
                initial={{ y: 40, opacity: 0, rotate: 0 }}
                animate={{ y: "-105vh", opacity: [0, 1, 1, 0], rotate: i % 2 ? 160 : -160 }}
                transition={{ duration: c.t, delay: c.d, repeat: Infinity, ease: "easeOut" }}
              >
                {c.g}
              </motion.span>
            ))}
          <motion.div
            className="relative max-w-sm text-center"
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.7, ease: [0.19, 1, 0.22, 1] }}
          >
            <motion.div
              aria-hidden
              className="mb-5 text-7xl"
              animate={reduced ? {} : { rotate: [0, -8, 8, -4, 0], y: [0, -8, 0] }}
              transition={{ duration: 1.6, delay: 0.4, ease: "easeInOut" }}
            >
              {glyph}
            </motion.div>
            <p className="mb-3 tracking-wide text-[#E8C98A]">{text}</p>
            <h2
              id="bt-celebration-title"
              className={`${note ? "mb-3" : "mb-8"} text-[clamp(2.5rem,10vw,3.75rem)] leading-tight text-[#FDFBF7]! [font-family:var(--font-cormorant)]`}
            >
              {title}
            </h2>
            {note && <p className="mb-8 text-sm leading-relaxed text-[rgba(253,251,247,0.78)]">{note}</p>}
            <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              {actions.map((a, i) =>
                i === 0 ? (
                  <button key={a.label} ref={btn} type="button" onClick={a.onClick} className="btn-primary">
                    {a.label}
                  </button>
                ) : (
                  <button
                    key={a.label}
                    type="button"
                    onClick={a.onClick}
                    className="btn-outline border-[rgba(232,201,138,0.6)]! text-[#FDFBF7]! hover:text-[#E8C98A]!"
                  >
                    {a.label}
                  </button>
                ),
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
