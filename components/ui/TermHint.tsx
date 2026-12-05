"use client";

/**
 * Shared inline term-tooltip used across Soul Studio tools (numerology,
 * moon-phase, etc.): the word, then a little «i» that explains it.
 *
 * The pop-up itself is InfoTip (components/ui/InfoTip.tsx): tap on phones,
 * hover or click on desktop, rendered into <body> and kept inside the screen.
 * Until 2026-12-05 this file had its own copy, which on phones could open
 * and close in the same tap.
 *
 * Originally lived in app/[lang]/studio/numerology/_components.tsx; lifted
 * here when the moon-phase tool started reusing the pattern. Numerology
 * still re-exports it from its _components.tsx so existing imports work.
 */

import { InfoTip } from "./InfoTip";

export function TermHint({ children, hint }: { children: React.ReactNode; hint: string }) {
  return (
    <span className="inline-flex items-center gap-1 align-middle">
      {children}
      <InfoTip label={hint} iconSize={13}>{hint}</InfoTip>
    </span>
  );
}
