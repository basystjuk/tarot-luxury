import { NextRequest, NextResponse } from "next/server";
import { isPreviewFromRequest } from "@/lib/preview";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { splitReading } from "@/lib/ai/format";
import { getMeaning } from "@/lib/data/tarot-meanings";
import { canonReading, loadCanon } from "@/lib/data/tarot-canon";
import { TAROT_CARDS, getCardName } from "@/lib/data/tarot-cards";
import { clientIp, consumeDailyQuota } from "@/lib/rate-limit";
import { cleanText, readJsonBody } from "@/lib/request-limits";

export const maxDuration = 30;

// Anonymous endpoint, small bodies only.
const BODY_LIMIT_BYTES = 4 * 1024;

/**
 * Personal readings a Kyiv day from one network address (owner, 2026-12-05).
 * Not one: a home Wi-Fi or a mobile operator gives many people the same
 * address, and the browser already keeps one card per device a day. The cap
 * only stops a single address from spending everybody's AI quota.
 */
const READINGS_PER_ADDRESS = 20;

type Lang = "uk" | "ru" | "en";

/** The page sends the suit as its element ("Fire"); the deck itself knows the suit. */
const ELEMENT_SUIT: Record<string, string> = { Fire: "wands", Water: "cups", Air: "swords", Earth: "pentacles" };

/** Suit, element and sphere in the response language: no English words in a uk/ru prompt line. */
const SUIT_LINE: Record<string, Record<Lang, { name: string; sphere: string }>> = {
  wands: {
    uk: { name: "Жезли (Вогонь)", sphere: "дія, воля, проєкти" },
    ru: { name: "Жезлы (Огонь)", sphere: "действие, воля, проекты" },
    en: { name: "Wands (Fire)", sphere: "action, will, projects" },
  },
  cups: {
    uk: { name: "Кубки (Вода)", sphere: "емоції, почуття, стосунки" },
    ru: { name: "Кубки (Вода)", sphere: "эмоции, чувства, отношения" },
    en: { name: "Cups (Water)", sphere: "emotions, feelings, relationships" },
  },
  swords: {
    uk: { name: "Мечі (Повітря)", sphere: "думки, рішення, спілкування" },
    ru: { name: "Мечи (Воздух)", sphere: "мысли, решения, общение" },
    en: { name: "Swords (Air)", sphere: "thoughts, decisions, communication" },
  },
  pentacles: {
    uk: { name: "Пентаклі (Земля)", sphere: "гроші, робота, тіло, побут" },
    ru: { name: "Пентакли (Земля)", sphere: "деньги, работа, тело, быт" },
    en: { name: "Pentacles (Earth)", sphere: "money, work, body, everyday life" },
  },
};

/**
 * The arcana-context sentence, pre-rendered in the response language. The
 * admin-editable template only sees the final string — it doesn't know
 * about uk/ru/en branches.
 */
function arcanaContextLine(isMajor: boolean, suit: string | undefined, language: string): string {
  const lang: Lang = language === "ru" ? "ru" : language === "en" ? "en" : "uk";
  if (isMajor) {
    return {
      uk: "Це карта Старших Арканів — архетипічна сила, велика тема життя, духовний урок або поворотний момент.",
      ru: "Это карта Старших Арканов — архетипическая сила, большая тема жизни, духовный урок или поворотный момент.",
      en: "This is a Major Arcana card — archetypal power, a great life theme, spiritual lesson or turning point.",
    }[lang];
  }
  const line = suit ? SUIT_LINE[suit]?.[lang] : undefined;
  if (!line) {
    return {
      uk: "Це карта Молодших Арканів — повсякденна енергія, конкретна ситуація.",
      ru: "Это карта Младших Арканов — повседневная энергия, конкретная ситуация.",
      en: "This is a Minor Arcana card — everyday energy, a concrete situation.",
    }[lang];
  }
  return {
    uk: `Це карта Молодших Арканів, масть ${line.name}: повсякденна енергія, конкретна ситуація; сфера — ${line.sphere}.`,
    ru: `Это карта Младших Арканов, масть ${line.name}: повседневная энергия, конкретная ситуация; сфера — ${line.sphere}.`,
    en: `This is a Minor Arcana card, the suit of ${line.name}: everyday energy, a concrete situation; sphere: ${line.sphere}.`,
  }[lang];
}

/**
 * Відповідь: { meaning, advice, affirmation, source }.
 * source "ai" — особисте тлумачення; "canon" — AI не відповів, тож віддаємо
 * канонічне значення карти тією ж мовою. Порожньої карти не буває.
 */
export async function POST(req: NextRequest) {
  const parsed = await readJsonBody(req, BODY_LIMIT_BYTES);
  if (parsed.deny) return parsed.deny;
  const { arcanaType, reversed = false } = parsed.data;
  const language = cleanText(parsed.data.language, 2);
  const cardName = cleanText(parsed.data.cardName, 80);
  const suitElement = cleanText(parsed.data.suitElement, 20);
  const userQuestion = cleanText(parsed.data.userQuestion, 240);

  // ── Pull canonical RWS meaning ─────────────────────────────────────────────
  // This is the authoritative anchor — AI contextualises it but cannot
  // invent contradicting interpretations.
  const canon = getMeaning(cardName);
  if (!canon) return NextResponse.json({ error: "unknown_card" }, { status: 400 });

  // Preview mode (admin cookie) bypasses rate limit so the owner can keep
  // iterating on prompts without burning the public daily quota.
  if (!isPreviewFromRequest(req) && !(await consumeDailyQuota("tarot-reading", clientIp(req), READINGS_PER_ADDRESS))) {
    return NextResponse.json(
      { error: "rate_limit", message: "Особисті тлумачення з цієї адреси на сьогодні закінчились." },
      { status: 429 }
    );
  }

  const orientation = reversed ? "reversed" : "upright";
  const facet = canon[orientation];

  // The card as the site shows it, in the response language: the AI names it
  // only so («Двійка Жезлів», not "Two of Wands", BACKLOG W30). Suit and arcana
  // come from the deck itself; the page's own fields are the fallback.
  const card = TAROT_CARDS.find((c) => c.nameEn === cardName);
  const cardNameLocal = card ? getCardName(card, language) : cardName;
  const suit = card ? card.suit : ELEMENT_SUIT[suitElement ?? ""];
  const isMajor = card ? card.suit === "major" : arcanaType === "major";
  const arcanaContext = arcanaContextLine(isMajor, suit, language);

  // Resolve admin overrides (cached 30s) and render template.
  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("tarot-reading", overrides);
  const vars = {
    language_name: getLanguageName(language),
    cardName,
    cardNameLocal,
    orientation,
    arcanaContext,
    canonicalCore: facet.core,
    canonicalPsychology: facet.psychology,
    canonicalAdvice: facet.advice,
    canonicalKeywords: facet.keywords.join(", "),
    userQuestion,
  };

  const answer = await askAi({
    task: "tarot-reading",
    system: renderTemplate(tpl.system, vars),
    user: renderTemplate(tpl.user, vars),
    language,
    maxTokens: 700,
    // Lower than the old 0.85: plainer words, fewer invented details (W30).
    temperature: 0.6,
    parse: splitReading,
  });
  if (answer.ok) {
    const { main, advice, affirmation } = answer.value;
    return NextResponse.json({ meaning: main, advice, affirmation, source: "ai" });
  }

  const local = (await loadCanon(language))(cardName, Boolean(reversed));
  if (!local) return NextResponse.json({ error: answer.error }, { status: 503 });
  return NextResponse.json({ ...canonReading(local), source: "canon" });
}
