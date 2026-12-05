"use client";

/**
 * New Year decorations that come with the snow: a garland of lights under the
 * site header, a sleigh with presents and a snowman standing in the snow on
 * top of the footer. They show on the snow days unless the admin switched
 * them off («Сніг і свята»), and a visitor hides them together with the snow
 * (the snowflake in the header). Pictures only: no clicks, nothing to read.
 */

import Image from "next/image";
import type { SnowAmount } from "@/lib/snow";
import { cn } from "@/lib/utils";
import { useSnow } from "./useSnow";

interface Props {
  /** How much it snows today, from the server; null for no snow. */
  scheduled: SnowAmount | null;
  /** The admin's switch for the decorations. */
  decor: boolean;
}

function useDecor({ scheduled, decor }: Props): boolean {
  const { amount, on } = useSnow(scheduled);
  return decor && on && amount !== null;
}

/**
 * Lights hanging from the lower edge of the fixed header (h-20); two sets of
 * bulbs glow in turn. While it hangs, `--under-header` (globals.css) grows by
 * its height, so the bars that stick under the header stop below it.
 */
export function Garland(props: Props) {
  if (!useDecor(props)) return null;
  const strand = "absolute inset-0 bg-top bg-repeat-x bg-size-[144px_36px]";
  return (
    <div aria-hidden data-garland className="pointer-events-none fixed inset-x-0 top-20 z-50 h-9 print:hidden">
      <div className={cn(strand, "bg-[url(/winter/garland.svg)]")} />
      <div className={cn(strand, "bg-[url(/winter/garland-a.svg)] motion-safe:animate-[garland-glow_2.8s_ease-in-out_infinite]")} />
      <div className={cn(strand, "bg-[url(/winter/garland-b.svg)] motion-safe:animate-[garland-glow_2.8s_ease-in-out_-1.4s_infinite]")} />
    </div>
  );
}

/**
 * The sleigh on the left and the snowman on the right, standing on the top
 * edge of the footer. Each picture has its own snow down to its lower edge,
 * and the snow on the footer (its layer is z-20, above this one) lies over
 * that: one snow cover, however thick, with the runners and the feet in it.
 * Placed before the footer, so that its clipping does not cut them, and where
 * the snow finder does not look. They stand in the empty space under the last
 * section, which is 4rem on phones and grows to 7rem on wide screens
 * (.section-padding), so they grow with it and stay clear of the last card.
 * Loaded at once: on a short page the sleigh is the largest thing in view.
 */
export function WinterScene(props: Props) {
  if (!useDecor(props)) return null;
  return (
    <div aria-hidden className="pointer-events-none relative z-10 h-0 print:hidden">
      <div className="relative mx-auto h-0 max-w-7xl">
        <Image
          src="/winter/sleigh.svg"
          alt=""
          width={220}
          height={120}
          unoptimized
          loading="eager"
          className="absolute bottom-0 left-2 h-auto w-[clamp(6.5rem,17.4vw_-_2.2rem,11rem)] drop-shadow-[0_2px_3px_rgba(28,21,18,0.18)] sm:left-6 lg:left-10"
        />
        <Image
          src="/winter/snowman.svg"
          alt=""
          width={90}
          height={140}
          unoptimized
          loading="eager"
          className="absolute bottom-0 right-3 h-auto w-[clamp(2rem,5.33vw_-_0.67rem,4rem)] drop-shadow-[0_2px_3px_rgba(28,21,18,0.14)] sm:right-8 lg:right-12"
        />
      </div>
    </div>
  );
}
