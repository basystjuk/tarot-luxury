"use client";

/**
 * «Карта 2027» right after the first screen of the home page (canvas,
 * 2026-12-09): the card of the year with the chosen back («Аква-деко»), which
 * turns over to arcana XI, Justice, at a click; 2 + 0 + 2 + 7 = 11; Ellen's text
 * and the way to the year forecast. Days and texts are the admin's
 * (lib/newyear.ts); the snowflake hides it with the rest of the New Year decor.
 * Headings, digits and text in Noto Serif Display, as the countdown.
 */

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/hooks/useLanguage";
import { cn } from "@/lib/utils";
import { cardHref, inLang, yearArcana, type NewYearToday } from "@/lib/newyear";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";
import { COVER_ART } from "./covers";
import { cardFace } from "@/lib/tarot/deck";

export default function YearCard({ card }: { card: NewYearToday["card"] }) {
  const { language, t } = useLanguage();
  const decorOn = useDecorOn();
  const previewed = useNewYearPreview("card");
  const [open, setOpen] = useState(false);
  if (!decorOn || !(card.on || previewed)) return null;

  const { digits, sum } = yearArcana();
  const Cover = COVER_ART[card.cover];
  return (
    <section data-festive aria-labelledby="year-card-title" className="px-6 pb-10 pt-2 lg:px-10 lg:pb-14">
      <div className="mx-auto max-w-4xl rounded-[20px] border border-[rgba(196,169,122,0.3)] bg-gradient-to-br from-[#FDFBF7] via-[#F5EFE0] to-[#F2EBD9] px-6 py-8 sm:px-10 sm:py-6 lg:px-16 lg:py-5">
        <div className="flex flex-col items-center gap-8 sm:flex-row sm:gap-12 lg:gap-14">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-pressed={open}
            aria-label={t("newyear.card.flip")}
            className="relative h-[224px] w-[130px] shrink-0 cursor-pointer perspective-[900px] sm:h-[258px] sm:w-[150px] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D4A853]"
          >
            <span
              className={cn(
                "relative block size-full transform-3d transition-transform duration-900 ease-[cubic-bezier(0.2,0.7,0.2,1)] motion-reduce:transition-none",
                open && "rotate-y-180",
              )}
            >
              <span className="absolute inset-0 overflow-hidden rounded-xl bg-[#1C1512] shadow-[0_14px_40px_rgba(28,21,18,0.25)] backface-hidden">
                <Cover />
              </span>
              <span className="absolute inset-0 overflow-hidden rounded-xl shadow-[0_14px_40px_rgba(28,21,18,0.22)] backface-hidden rotate-y-180">
                <Image src={cardFace(11)} alt={t("newyear.card.alt")} fill unoptimized className="object-cover" />
              </span>
            </span>
          </button>

          <div className="flex min-w-0 flex-col items-center gap-2.5 text-center sm:items-start sm:text-left">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#9A6E28]">{t("newyear.card.eyebrow")}</span>
            {/* `!`: the site's rule for headings (globals.css) would give it Cormorant, which the owner turned down for this. */}
            <h2 id="year-card-title" data-sheen="9" className="gold-sheen font-display! text-[clamp(1.75rem,3.4vw,2.25rem)] leading-[1.12]! tracking-normal!">
              {inLang(card.title, language)}
            </h2>
            <div className="flex flex-wrap items-baseline justify-center gap-x-3.5 gap-y-1 sm:justify-start">
              <span className="font-display text-[26px] leading-none lining-nums text-[#1C1512]">
                {digits.join(" + ")} = <span className="text-[#B8883A]">{sum}</span>
              </span>
              <span className="text-[11px] uppercase tracking-[0.16em] text-[#7A6A58]">{t("newyear.card.arcana")}</span>
            </div>
            <p className="max-w-xl font-display text-[17px] italic leading-[1.45] text-[#7A6A58]">{inLang(card.text, language)}</p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:justify-start">
              <Link href={cardHref(card.href, language)} className="btn-primary">
                {inLang(card.button, language)}
              </Link>
              <Link href={`/${language}/studio/daily-card`} className="text-sm font-medium text-[#9A6E28] transition-colors hover:text-[#1C1512]">
                {t("newyear.card.daily")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
