"use client";

/**
 * «Ellen Soul» of the logo, in the header and the footer. With «Відблиск і
 * зірочка» on in the admin (lib/newyear.ts, for good, no dates) light runs over
 * the letters once a period, as over gold foil, and a small gold star twinkles
 * by «Soul». It is the logo, not New Year decor: the snowflake does not hide it.
 * `?ny=logo` (the admin's preview) shows it while it is switched off.
 */

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { LogoConfig } from "@/lib/newyear";
import Sparkle from "@/components/newyear/Sparkle";
import { useNewYearPreview } from "@/components/snow/useSnow";

export default function LogoName({
  logo,
  className,
  style,
  starClassName,
}: {
  logo: LogoConfig;
  /** The letters: size, colour (also as --sheen-base, the colour the light runs over). */
  className: string;
  style?: CSSProperties;
  /** Size and place of the star by «Soul». */
  starClassName: string;
}) {
  const previewed = useNewYearPreview("logo");
  const on = logo.enabled || previewed;
  return (
    <span className="relative inline-block">
      <span data-birthday-glow data-sheen={on ? logo.period : undefined} className={cn(className, on && "gold-sheen")} style={style}>
        Ellen Soul
      </span>
      {on && (
        <Sparkle
          className={cn(
            "pointer-events-none absolute fill-[#D4A853] motion-safe:animate-[ny-twinkle_3.2s_ease-in-out_infinite]",
            starClassName,
          )}
        />
      )}
    </span>
  );
}
