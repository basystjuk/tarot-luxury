"use client";

import { Snowflake } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";
import type { SnowAmount } from "@/lib/snow";
import { cn } from "@/lib/utils";
import { useNewYearPreview, useSnow } from "./useSnow";

interface Props {
  scheduled: SnowAmount | null;
  /** Other New Year decor is on today (lib/newyear.ts): the switch turns it off too. */
  festive: boolean;
  /** With the word next to the icon, for the phone menu. */
  menu?: boolean;
  onSwitch?: () => void;
  className?: string;
}

/**
 * The visitor's own switch «Сніг»: it turns off all the New Year decor at once,
 * snow, garland, sleigh and snowman, ornaments and the rest (owner, 2026-12-09;
 * the name stays «Сніг», owner 2026-12-10). There is none on the days without
 * any of it.
 */
export default function SnowSwitch({ scheduled, festive, menu = false, onSwitch, className }: Props) {
  const { amount, on, toggle } = useSnow(scheduled);
  const previewing = useNewYearPreview();
  const { t } = useLanguage();
  if (!amount && !festive && !previewing) return null;
  return (
    <button
      type="button"
      onClick={() => {
        toggle();
        onSwitch?.();
      }}
      aria-pressed={on}
      aria-label={t("snow.name")}
      title={t(on ? "snow.hide" : "snow.show")}
      className={cn("items-center transition-colors duration-200", className)}
    >
      <span className="relative inline-flex">
        <Snowflake size={menu ? 16 : 18} strokeWidth={1.5} aria-hidden />
        {!on && <span aria-hidden className="absolute left-1/2 top-1/2 h-px w-[130%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-current" />}
      </span>
      {menu && <span>{t("snow.name")}</span>}
    </button>
  );
}
