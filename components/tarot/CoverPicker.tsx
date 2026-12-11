"use client";

/**
 * «Сорочка карт»: Ellen Soul or Стандартна — two small backs to pick from, in the form of every
 * tool with cards (owner, 2026-12-09 and 2026-12-11). One choice for the whole site
 * (`useDeckCover`): picked in Карта дня, it is already there in Banana Tarot.
 * Native radio buttons, so arrows and Tab work as in any form.
 */

import { useId } from "react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/useLanguage";
import { useDeckCover } from "@/hooks/useDeckCover";
import { DECK_COVERS } from "@/lib/tarot/deck";
import { CardBack } from "./CardBack";

export function CoverPicker({ className }: { className?: string }) {
  const { t } = useLanguage();
  const [cover, setCover] = useDeckCover();
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={`${id}-label`} aria-describedby={`${id}-hint`} className={className}>
      <p id={`${id}-label`} className="field-label">
        {t("deck.cover.label")}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {DECK_COVERS.map((c) => {
          const on = cover === c;
          return (
            <label
              key={c}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-2 rounded-xl border px-2 pb-2.5 pt-3 text-sm transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#D4A853]",
                on
                  ? "border-[#B8883A] bg-[rgba(196,169,122,0.12)] text-[#1C1512]"
                  : "border-[rgba(196,169,122,0.3)] text-[#5C4530] hover:border-[rgba(196,169,122,0.65)]",
              )}
            >
              <input
                type="radio"
                name={`${id}-cover`}
                value={c}
                checked={on}
                onChange={() => setCover(c)}
                className="sr-only"
              />
              <CardBack
                cover={c}
                variant="mini"
                className={cn("w-10 transition-shadow", on && "shadow-[0_6px_14px_rgba(28,21,18,0.22)]")}
              />
              <span className={cn("leading-tight", on && "font-medium")}>{t(`deck.cover.${c}`)}</span>
            </label>
          );
        })}
      </div>
      <p id={`${id}-hint`} className="field-hint">
        {t("deck.cover.hint")}
      </p>
    </div>
  );
}
