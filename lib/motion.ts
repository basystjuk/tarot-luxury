/**
 * How a scroll that the page starts itself moves: smoothly, unless the person
 * asked their phone or computer for less motion. Then "auto", which with the
 * reduced-motion rule for `html` in globals.css means at once (BACKLOG W25).
 * Not "instant": older Safari rejects it.
 */
export function scrollMotion(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}
