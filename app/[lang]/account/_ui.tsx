"use client";

/**
 * Small pieces the account page's cards share: the card with its heading,
 * a field label with its «i», the on/off switch.
 */

import { InfoTip } from "@/components/ui/InfoTip";
import { cn } from "@/lib/utils";

/**
 * `.card-luxury` sits outside the Tailwind layers (BACKLOG D10), so the
 * utilities need `!`. Less padding on phones; no lift on hover: these cards
 * hold forms, and a lifted card also became its own layer, hiding the city
 * list under the next card (DESIGN_SYSTEM).
 */
export const CARD = "card-luxury p-5! sm:p-8! hover:transform-none!";

export function CabinetCard({
  title,
  icon,
  tip,
  tipLabel,
  aside,
  children,
  className,
  id,
}: {
  title: string;
  icon?: React.ReactNode;
  tip?: React.ReactNode;
  tipLabel?: string;
  /** At the right end of the heading: a short status that must not move the content. */
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn(CARD, "space-y-5", className)}>
      <div className="flex items-center gap-2.5">
        {icon && (
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D4A853]/12 text-[#B8883A]">
            {icon}
          </span>
        )}
        <h2 className="font-[family-name:var(--font-cormorant)] text-[1.6rem] font-medium leading-tight text-[#1C1512]">{title}</h2>
        {tip && tipLabel && <InfoTip label={tipLabel}>{tip}</InfoTip>}
        {aside && <div className="ml-auto pl-2 text-right text-xs">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** A field label and its «i». The «i» is outside the <label>, so a tap on it does not jump into the field. */
export function FieldLabel({
  htmlFor,
  children,
  tip,
  tipLabel,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  tip?: React.ReactNode;
  tipLabel?: string;
}) {
  return (
    <div className="mb-2 flex min-h-6 items-center gap-1.5">
      <label htmlFor={htmlFor} className="text-xs uppercase tracking-widest text-[#9A6E28]">{children}</label>
      {tip && tipLabel && <InfoTip label={tipLabel}>{tip}</InfoTip>}
    </div>
  );
}

/** An on/off switch with a 44px target. */
export function Switch({
  id,
  checked,
  onChange,
  disabled,
  labelledBy,
}: {
  id: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  labelledBy: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-labelledby={labelledBy}
      disabled={disabled}
      onClick={onChange}
      className="group -mr-1.5 inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-full focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={cn(
          "relative h-6 w-11 rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[#D4A853]/60",
          checked ? "bg-[#B8883A]" : "bg-[#C4A97A]/35",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none",
            checked && "translate-x-5",
          )}
        />
      </span>
    </button>
  );
}
