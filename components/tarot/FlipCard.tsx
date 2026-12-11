"use client";

/**
 * A card that lies face down and turns over: the back the person picked, then the face.
 * One for every tool (Карта дня, Banana Tarot); each keeps its own pace of the turn.
 * Without `index` there is only the back (Карта дня before the draw).
 */

import type { Ref } from "react";
import { cn } from "@/lib/utils";
import { CARD_ASPECT } from "@/lib/tarot/deck";
import { CardBack } from "./CardBack";
import { CardFace } from "./CardFace";

const FACE = "absolute inset-0 [-webkit-backface-visibility:hidden] [backface-visibility:hidden]";

export function FlipCard({
  ref,
  index,
  flipped,
  alt,
  width,
  reversed = false,
  instant = false,
  durationMs = 800,
  ease = "cubic-bezier(0.4,0,0.2,1)",
  eager = false,
  className,
}: {
  ref?: Ref<HTMLDivElement>;
  index: number | null;
  flipped: boolean;
  alt: string;
  /** Css px; the height follows from the deck's ratio. */
  width: number;
  reversed?: boolean;
  /** Turn without the animation: a restored card, or less motion asked for. */
  instant?: boolean;
  durationMs?: number;
  ease?: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <div ref={ref} className={cn("shrink-0 [perspective:1200px]", className)} style={{ width, aspectRatio: CARD_ASPECT }}>
      <div
        className="relative h-full w-full will-change-transform [transform-style:preserve-3d]"
        style={{
          transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
          transition: instant ? "none" : `transform ${durationMs}ms ${ease}`,
        }}
      >
        <div className={FACE}>
          <CardBack className="h-full w-full" />
        </div>
        {index !== null && (
          <div className={cn(FACE, "[transform:rotateY(180deg)]")}>
            <CardFace
              index={index}
              alt={alt}
              reversed={reversed}
              eager={eager}
              className="h-full w-full shadow-[0_20px_60px_rgba(0,0,0,0.32)]"
            />
          </div>
        )}
      </div>
    </div>
  );
}
