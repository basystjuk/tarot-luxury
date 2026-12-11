import {
  ZodiacAquarius,
  ZodiacAries,
  ZodiacCancer,
  ZodiacCapricorn,
  ZodiacGemini,
  ZodiacLeo,
  ZodiacLibra,
  ZodiacPisces,
  ZodiacSagittarius,
  ZodiacScorpio,
  ZodiacTaurus,
  ZodiacVirgo,
  type LucideProps,
} from "lucide-react";

/**
 * A zodiac sign as a line drawing in the colour of the text (lucide icons).
 * Not the text glyph ♋︎: iPhones draw it as a coloured emoji even with U+FE0E,
 * and other systems each in a font of their own (owner's video, 2026-12-11).
 * The index is as in SIGN_GLYPHS (lib/astro/calculations.ts): 0 is Aries.
 */
const SIGNS = [
  ZodiacAries,
  ZodiacTaurus,
  ZodiacGemini,
  ZodiacCancer,
  ZodiacLeo,
  ZodiacVirgo,
  ZodiacLibra,
  ZodiacScorpio,
  ZodiacSagittarius,
  ZodiacCapricorn,
  ZodiacAquarius,
  ZodiacPisces,
];

export function ZodiacSign({ sign, ...props }: LucideProps & { sign: number }) {
  const Sign = SIGNS[sign];
  return Sign ? <Sign aria-hidden {...props} /> : null;
}

/**
 * A sign inside a line of text, where the glyph ♈…♓ used to be: 1em, on the
 * baseline, in the colour of the text (BACKLOG W39, owner 2026-12-11).
 */
export function InlineSign({ sign, className = "" }: { sign: number; className?: string }) {
  return (
    <ZodiacSign
      sign={sign}
      strokeWidth={1.75}
      className={`inline-block h-[1em] w-[1em] shrink-0 align-[-0.125em] ${className}`}
    />
  );
}
