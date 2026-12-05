"use client";

/**
 * A small «i» that explains a field or a setting in a pop-up.
 *
 * Owner, 2026-12-05: «при наведені на текст кожного поля висвічується попап
 * із поясненням навіщо це; все це має бути адаптовано в мобільну версію».
 *
 * - Phone: a tap opens it; a tap anywhere else, Escape or the same «i» closes
 *   it. Only a real mouse opens it on hover: a tap also fires the emulated
 *   hover, and reacting to both opened and closed it in one go.
 * - Desktop: hovering the «i» shows it, a click keeps it open.
 * - One at a time: opening one closes the one before.
 * - Rendered into <body> with a fixed position, so no card clips it; it stays
 *   inside the screen, follows the page while it scrolls and opens above the
 *   «i» when there is no room below.
 *
 * TermHint is the same with a word in front of it, and uses this one.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/** Closes whichever tip is open, so only one is ever on screen. */
let closeOpenTip: (() => void) | null = null;

interface Place {
  top: number;
  left: number;
  width: number;
  above: boolean;
  /** Arrow position from the tip's left edge. */
  arrow: number;
}

const GAP = 10;
const MARGIN = 12;

export function InfoTip({
  label,
  children,
  className,
  iconSize = 15,
}: {
  /** What the «i» says to a screen reader, e.g. «Навіщо це: повне імʼя». */
  label: string;
  /** The explanation. */
  children: React.ReactNode;
  className?: string;
  iconSize?: number;
}) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const id = useId();

  // The portal needs document.body, which exists only after hydration.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMounted(true); }, []);

  const close = useCallback(() => {
    setOpen(false);
    setPinned(false);
  }, []);

  const show = useCallback((pin: boolean) => {
    if (closeOpenTip && closeOpenTip !== close) closeOpenTip();
    closeOpenTip = close;
    setOpen(true);
    if (pin) setPinned(true);
  }, [close]);

  useEffect(() => () => { if (closeOpenTip === close) closeOpenTip = null; }, [close]);

  const measure = useCallback(() => {
    const button = buttonRef.current;
    if (!button) return;
    const r = button.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const width = Math.min(300, vw - MARGIN * 2);
    const center = r.left + r.width / 2;
    const left = Math.max(MARGIN, Math.min(center - width / 2, vw - width - MARGIN));
    const height = tipRef.current?.offsetHeight ?? 0;
    const roomBelow = vh - r.bottom - GAP - MARGIN;
    const above = height > roomBelow && r.top - GAP - height > MARGIN;
    setPlace({
      top: above ? r.top - GAP - height : r.bottom + GAP,
      left,
      width,
      above,
      arrow: Math.max(14, Math.min(center - left, width - 14)),
    });
  }, []);

  // Place it once it is on screen (it is laid out hidden first, so its height
  // can decide above or below), and keep it beside the «i» while the page
  // scrolls or the screen turns.
  useLayoutEffect(() => {
    if (!open) return;
    measure();
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [open, measure]);

  // A tap or click elsewhere and Escape close it.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (buttonRef.current?.contains(e.target as Node)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (open && pinned) close();
          else show(true);
        }}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") show(false); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse" && !pinned) close(); }}
        onBlur={close}
        className={cn(
          // 44px to tap, the size of the icon in the layout.
          "relative inline-flex shrink-0 items-center justify-center rounded-full align-middle text-[#C4A97A] transition-colors hover:text-[#B8883A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A853]/60",
          "after:absolute after:-inset-3 after:content-['']",
          open && "text-[#B8883A]",
          className,
        )}
      >
        <Info aria-hidden size={iconSize} strokeWidth={2} />
      </button>
      {mounted && open && createPortal(
        <div
          ref={tipRef}
          id={id}
          role="tooltip"
          style={place ? { top: place.top, left: place.left, width: place.width } : { top: 0, left: 0, width: 300, visibility: "hidden" }}
          className="fixed z-[300] rounded-xl border border-[#C4A97A]/40 bg-[#1C1512] px-4 py-3 text-left text-[14px] font-normal normal-case leading-relaxed tracking-normal text-[#FDFBF7]/95 shadow-[0_12px_40px_rgba(28,21,18,0.35)] transition-[opacity,translate] duration-150 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:transition-none"
        >
          {children}
          {place && (
            <span
              aria-hidden
              style={{ left: place.arrow - 6 }}
              className={cn(
                "absolute h-3 w-3 rotate-45 border-[#C4A97A]/40 bg-[#1C1512]",
                place.above ? "-bottom-1.5 border-b border-r" : "-top-1.5 border-l border-t",
              )}
            />
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
