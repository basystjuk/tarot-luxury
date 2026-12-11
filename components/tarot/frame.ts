/**
 * The frame of a card, the same for its face and its back (`CardFace`, `CardBack`).
 *
 * The box always has the deck's own ratio (`CARD_ASPECT`), so a face fills it whole. The gold
 * frame lies over the picture's paper margin instead of taking room beside it: a frame beside
 * the picture would change the ratio of the room left inside it.
 */

import { cva, type VariantProps } from "class-variance-authority";

export const cardBox = cva("relative block shrink-0 overflow-hidden", {
  variants: {
    variant: {
      /** The card itself, ~136–200 css px: Карта дня, Banana Tarot. */
      card: "rounded-2xl",
      /** ~100–120 px: Карта тижня, the heart's choice in Banana Tarot. */
      framed: "rounded-xl",
      /** ~50 px: journal, home page. */
      thumb: "rounded-lg",
      /** ~40 px: the back picker. */
      mini: "rounded-md",
    },
  },
  defaultVariants: { variant: "card" },
});

export const cardFrame = cva("pointer-events-none absolute inset-0 rounded-[inherit]", {
  variants: {
    variant: {
      card: "border-4 border-[#C4A97A]",
      framed: "border-2 border-[#C4A97A]",
      thumb: "border border-[#C4A97A]/40",
      mini: "border border-[#C4A97A]/70",
    },
  },
  defaultVariants: { variant: "card" },
});

export type CardVariant = NonNullable<VariantProps<typeof cardBox>["variant"]>;

/** Small cards take the small files. */
export const smallVariant = (variant: CardVariant) => variant === "thumb" || variant === "mini";
