"use client";

/**
 * «Тихий відлік» on the first screen of the home page (canvas, 2026-12-09):
 * a gold frame with the title and the digits only — days : hours : minutes :
 * seconds, no units. It counts to midnight of 1 January in the visitor's own
 * time (the zone from their account, else the browser's), and the seconds
 * follow world time (clock.ts). From that midnight the frame holds the greeting
 * instead, until the countdown's last day. Days and texts are the admin's
 * (lib/newyear.ts); the snowflake hides it with the rest of the New Year decor.
 *
 * Two places: under the photo on phones and tablets, under the trust line on
 * wide screens (`wide`).
 */

import { Fragment } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import { useProfile } from "@/hooks/useProfile";
import { cn } from "@/lib/utils";
import { inLang, newYearMoment, validZone, type NewYearToday } from "@/lib/newyear";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";
import { useWorldSecond } from "./clock";
import Sparkle from "./Sparkle";

const pad = (n: number) => String(n).padStart(2, "0");

/** Days, hours, minutes and seconds left. */
function parts(left: number): string[] {
  const d = Math.floor(left / 86_400);
  const h = Math.floor((left % 86_400) / 3_600);
  const m = Math.floor((left % 3_600) / 60);
  return [pad(d), pad(h), pad(m), pad(left % 60)];
}

interface CountdownProps {
  countdown: NewYearToday["countdown"];
  wide: boolean;
  className?: string;
}

export default function Countdown(props: CountdownProps) {
  const decorOn = useDecorOn();
  const previewed = useNewYearPreview("countdown");
  if (!decorOn || !(props.countdown.on || previewed)) return null;
  // Its own component: the clock ticks and asks the server's time only while the countdown is shown.
  return <Ticking {...props} />;
}

function Ticking({ countdown, wide, className }: CountdownProps) {
  const { language } = useLanguage();
  const second = useWorldSecond();
  const { profile } = useProfile();

  const target = Math.round(newYearMoment(validZone(profile?.tz)) / 1000);
  // null until the page runs in the browser: the server does not know the visitor's time.
  const left = second === null ? null : Math.max(0, target - second);
  const title = inLang(countdown.title, language);

  return (
    <div
      data-festive
      data-no-snow
      className={cn(
        "relative rounded-[18px] border border-[rgba(184,136,58,0.6)] bg-[rgba(253,251,247,0.92)] p-[5px] shadow-[0_8px_30px_rgba(196,169,122,0.18)] print:hidden",
        // Wide: as wide as its two lines need, even a little past the column into the empty gap before
        // the photo, so that «Until New Year» does not break; a longer title wraps.
        wide ? "w-max max-w-[calc(100%+6rem)]" : "w-full max-w-[330px] rounded-2xl shadow-[0_8px_26px_rgba(196,169,122,0.18)]",
        className,
      )}
    >
      <Sparkle className="absolute -top-[7px] left-1/2 -ml-1.5 size-3 rounded-full bg-[#FDFBF7] fill-[#D4A853]" />
      <div
        className={cn(
          "flex border border-[rgba(212,168,83,0.35)] font-display text-[#1C1512]",
          // The canvas's sizes from 1280 px; a little smaller on 1024–1279, where the column is narrower.
          wide
            ? "items-center gap-4 rounded-[13px] py-2.5 pl-4 pr-[18px] xl:gap-[22px] xl:py-3 xl:pl-[22px] xl:pr-6"
            : "flex-col items-center gap-2 rounded-[11px] px-2 py-2.5",
        )}
      >
        {left === 0 ? (
          <p className={cn("text-center leading-[1.2] text-[#9A6E28]", wide ? "px-2 py-1.5 text-2xl xl:text-[28px]" : "py-1 text-2xl")}>
            {inLang(countdown.greeting, language)}
          </p>
        ) : (
          <>
            {/* On wide screens the title takes two lines: the year starts the second. */}
            <span className={cn(wide ? "whitespace-pre-line text-[21px] leading-[1.12] xl:text-[25px]" : "text-center text-[21px] leading-[1.2]")}>
              {wide ? title.replace(/\s+(?=\d{4})/, "\n") : title}
            </span>
            {wide && (
              <span aria-hidden className="w-px self-stretch bg-gradient-to-b from-[rgba(196,169,122,0)] via-[#C4A97A] to-[rgba(196,169,122,0)]" />
            )}
            <div
              role="timer"
              aria-label={title}
              className={cn(
                "flex items-baseline leading-none tabular-nums lining-nums",
                wide ? "gap-1.5 text-[28px] xl:gap-[7px] xl:text-[33px]" : "gap-1.5 text-[27px]",
                left === null && "invisible",
              )}
            >
              {parts(left ?? 0).map((part, i) => (
                <Fragment key={i}>
                  {i > 0 && (
                    <span aria-hidden className="relative -top-[0.06em] text-[#C4A97A]">
                      :
                    </span>
                  )}
                  <span className={i === 3 ? "text-[#B8883A]" : undefined}>{part}</span>
                </Fragment>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
