"use client";

/**
 * The back of a card: «Ellen Soul» (the site's own) or «Стандартна» (the deck's back from the
 * files). One component for every tool; until 2026-12-11 the Ellen Soul back was drawn twice,
 * in Карта дня and in Banana Tarot.
 *
 * Without `cover` it follows the person's choice (`useDeckCover`). Both backs are then in the
 * markup and a class hides one: the head script (`COVER_SCRIPT`) can show «Стандартна» before
 * the page has read the choice. The deck's back is a CSS background, so for everyone who keeps
 * Ellen Soul the hidden picture never loads. With `cover` (the picker) it shows just that one.
 */

import { useId } from "react";
import { cn } from "@/lib/utils";
import { useDeckCover } from "@/hooks/useDeckCover";
import { CARD_ASPECT, cardHeight, coverImage, type DeckCover } from "@/lib/tarot/deck";
import { cardBox, cardFrame, smallVariant, type CardVariant } from "./frame";

const SHADOW = {
  deep: "shadow-[0_20px_60px_rgba(0,0,0,0.28),0_0_0_1px_rgba(196,169,122,0.18)]",
  // Seven deep shadows of a shuffled deck run together into a grey stain.
  flat: "shadow-[0_4px_14px_rgba(28,21,18,0.12)]",
};

// The Ellen Soul back in the units of a 200 px card: the same lines, circle and words as the
// CSS back it replaces (4 px frame, 24/16 px padding, 64 px circle, 9 px «ELLEN SOUL»).
const W = 200;
const H = cardHeight(W);
const MID = H / 2;
// The gradient of `linear-gradient(160deg, …)`: through the centre, corners at 0% and 100%.
const ANGLE = (160 * Math.PI) / 180;
const DX = Math.sin(ANGLE);
const DY = -Math.cos(ANGLE);
const HALF = (W * Math.abs(DX) + H * Math.abs(DY)) / 2;
const G = { x1: W / 2 - DX * HALF, y1: MID - DY * HALF, x2: W / 2 + DX * HALF, y2: MID + DY * HALF };
/** Circle, 14 px, one line of 9 px text: the middle group, centred as `justify-between` did. */
const GROUP_TOP = MID - (64 + 14 + 13.5) / 2;
const CIRCLE_Y = GROUP_TOP + 32;
const TEXT_Y = GROUP_TOP + 64 + 14 + 6.75 + 3.2;
/** A four-pointed star, 24 units (as the New Year covers), drawn 20 px wide. */
const STAR = "M12 0C12.9 7.6 16.4 11.1 24 12C16.4 12.9 12.9 16.4 12 24C11.1 16.4 7.6 12.9 0 12C7.6 11.1 11.1 7.6 12 0Z";

function Line({ y, width, thick }: { y: number; width: number; thick: boolean }) {
  const half = (160 * width) / 2;
  return (
    <line
      x1={W / 2 - half}
      x2={W / 2 + half}
      y1={y}
      y2={y}
      stroke={thick ? "rgba(255,238,180,0.65)" : "rgba(255,238,180,0.4)"}
      strokeWidth={thick ? 2 : 1}
    />
  );
}

function EllenSoulBack({ id, className }: { id: string; className?: string }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className={cn("absolute inset-0 block size-full", className)}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" {...G}>
          <stop offset="0" stopColor="#4A2E08" />
          <stop offset="0.2" stopColor="#7A5018" />
          <stop offset="0.5" stopColor="#C4A250" />
          <stop offset="0.8" stopColor="#7A5018" />
          <stop offset="1" stopColor="#4A2E08" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id})`} />
      <Line y={29} width={0.76} thick />
      <Line y={34.5} width={0.52} thick={false} />
      <circle cx={W / 2} cy={CIRCLE_Y} r={31} fill="rgba(0,0,0,0.18)" stroke="rgba(255,238,180,0.55)" strokeWidth={2} />
      <path d={STAR} fill="#FFF8E7" transform={`translate(${W / 2 - 10.2} ${CIRCLE_Y - 10.2}) scale(0.85)`} />
      <text
        x={W / 2 + 1.44}
        y={TEXT_Y}
        textAnchor="middle"
        fontSize={9}
        fontWeight={500}
        letterSpacing={2.88}
        fill="rgba(255,240,190,0.88)"
        className="[font-family:var(--font-jost),'Jost',sans-serif]"
      >
        ELLEN SOUL
      </text>
      <Line y={H - 34.5} width={0.52} thick={false} />
      <Line y={H - 29} width={0.76} thick />
    </svg>
  );
}

function StandardBack({ small, className }: { small: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("absolute inset-0 block bg-[#EBDCC3] bg-cover bg-center", className)}
      style={{ backgroundImage: `url(${coverImage(small ? "sm" : "full")})` }}
    />
  );
}

export function CardBack({
  cover,
  variant = "card",
  flat = false,
  className,
}: {
  /** Show this back; without it, the person's choice. */
  cover?: DeckCover;
  variant?: CardVariant;
  /** A lighter shadow, for a shuffled deck. */
  flat?: boolean;
  className?: string;
}) {
  const [chosen] = useDeckCover();
  // Its own gradient id in every card: a gradient that sits in a hidden back paints nothing.
  const gradient = `deck-ellen-${useId().replace(/[^\w-]/g, "")}`;
  const small = smallVariant(variant);
  const shadow = variant === "card" ? SHADOW[flat ? "flat" : "deep"] : "";
  const shown = cover ?? chosen;
  return (
    <span className={cn(cardBox({ variant }), shadow, className)} style={{ aspectRatio: CARD_ASPECT }}>
      {cover ? (
        cover === "ellen" ? (
          <EllenSoulBack id={gradient} />
        ) : (
          <StandardBack small={small} />
        )
      ) : (
        <>
          <EllenSoulBack id={gradient} className={cn("deck-back-ellen", shown !== "ellen" && "hidden")} />
          <StandardBack small={small} className={cn("deck-back-standard", shown !== "standard" && "hidden")} />
        </>
      )}
      <span aria-hidden className={cardFrame({ variant })} />
    </span>
  );
}
