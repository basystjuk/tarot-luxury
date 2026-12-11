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
