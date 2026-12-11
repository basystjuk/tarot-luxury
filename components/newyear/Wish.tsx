"use client";

/**
 * A wish from Ellen Soul in the footer, with her signature (canvas,
 * 2026-12-09): from 1 January while the footer's night sky shines. The admin
 * writes them in three languages and picks «Щоразу інше» (the next one on every
 * page, starting from a random one) or «Одне на день» (the same for everyone
 * that day, by Kyiv). The snowflake hides it with the rest of the New Year decor.
 * Chosen in the browser, which remembers the last one: the server sends none.
 */

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/hooks/useLanguage";
import { inLang, type NewYearToday } from "@/lib/newyear";
import { studioDayISO } from "@/lib/time/day";
import { useDecorOn, useNewYearPreview } from "@/components/snow/useSnow";

/** localStorage: which wish this browser saw last, so that the next page shows another. */
const LAST_WISH = "ellen_wish";

function pick(count: number, mode: NewYearToday["wishes"]["mode"]): number {
  if (mode === "day") {
    const days = Math.floor(Date.parse(`${studioDayISO()}T00:00:00Z`) / 86_400_000);
    return days % count;
  }
  let last = NaN;
  try {
    last = Number(localStorage.getItem(LAST_WISH));
  } catch {
    /* no storage: a random one */
  }
  const next = Number.isInteger(last) && last >= 0 ? (last + 1) % count : Math.floor(Math.random() * count);
  try {
    localStorage.setItem(LAST_WISH, String(next));
  } catch {
    /* the next page picks at random */
  }
  return next;
}

// One choice per page: the footer stays while the visitor moves between pages, so the page is part of the key.
let chosen = { key: "", index: 0 };
function chosenFor(key: string, count: number, mode: NewYearToday["wishes"]["mode"]): number {
  if (chosen.key !== key) chosen = { key, index: pick(count, mode) };
  return chosen.index;
}
const still = () => () => {};

export default function Wish({ wishes }: { wishes: NewYearToday["wishes"] }) {
  const { language } = useLanguage();
  const pathname = usePathname();
  const decorOn = useDecorOn();
  const previewed = useNewYearPreview("wishes");
  const { list, mode } = wishes;
  const shown = decorOn && (wishes.on || previewed) && list.length > 0;
  const index = useSyncExternalStore(
    still,
    () => (shown ? chosenFor(`${pathname}|${list.length}|${mode}`, list.length, mode) : null),
    () => null,
  );

  if (!shown || index === null) return null;
  const wish = list[index % list.length];
  const signature = wishes.signature.trim();
  return (
    <figure data-festive className="mx-auto mb-8 max-w-[640px] motion-safe:animate-[ellenFadeIn_0.8s_ease-out]">
      <blockquote className="text-balance font-display text-[clamp(1.125rem,2.4vw,1.375rem)] italic leading-[1.3] text-[#E8C98A]">
        {inLang(wish, language)}
      </blockquote>
      {signature && <figcaption className="mt-3 font-display text-sm tracking-[0.08em] text-[#C4A97A]">— {signature}</figcaption>}
    </figure>
  );
}
