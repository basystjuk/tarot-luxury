/**
 * The face of a card, from the deck module (`lib/tarot/deck.ts`): the picture fills a frame of
 * the deck's own ratio, so nothing is cut and no empty strips are left (BACKLOG W34). A reversed
 * card turns the picture, not the frame, so its shadow keeps falling down.
 *
 * The files are ready-made in two sizes, so they skip the image optimizer (`unoptimized`):
 * small cards take the 240 px file, the rest the 600 px one, the same file the tools fetch
 * during a shuffle and the pictures of «Зберегти» are drawn from.
 */

import Image from "next/image";
import { cn } from "@/lib/utils";
import { CARD_ASPECT, cardFace } from "@/lib/tarot/deck";
import { cardBox, cardFrame, smallVariant, type CardVariant } from "./frame";

export function CardFace({
  index,
  alt,
  reversed = false,
  variant = "card",
  eager = false,
  className,
}: {
  /** 0–77, as in TAROT_CARDS. */
  index: number;
  alt: string;
  reversed?: boolean;
  variant?: CardVariant;
  /** Load at once: the card the page is about. */
  eager?: boolean;
  className?: string;
}) {
  return (
    <span className={cn(cardBox({ variant }), "bg-[#F5F0E8]", className)} style={{ aspectRatio: CARD_ASPECT }}>
      <Image
        src={cardFace(index, smallVariant(variant) ? "sm" : "full")}
        alt={alt}
        fill
        unoptimized
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className={cn(
          "object-cover transition-transform duration-[600ms] ease-[ease] motion-reduce:transition-none",
          reversed && "rotate-180",
        )}
      />
      <span aria-hidden className={cardFrame({ variant })} />
    </span>
  );
}
