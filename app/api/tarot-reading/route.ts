import { NextRequest, NextResponse } from "next/server";
import { isPreviewFromRequest } from "@/lib/preview";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { splitReading } from "@/lib/ai/format";
import { getMeaning } from "@/lib/data/tarot-meanings";
import { canonReading, loadCanon } from "@/lib/data/tarot-canon";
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

  // Pre-render the arcana-context sentence in the response language. The
  // admin-editable template only sees the final string — it doesn't know
  // about uk/ru/en branches.
  const isMajor = arcanaType === "major";
  const arcanaContext = language === "en"
    ? (isMajor
        ? "This is a Major Arcana card — archetypal power, a great life theme, spiritual lesson or turning point."
        : `This is a Minor Arcana card of the ${suitElement ?? ""} suit — everyday energy, concrete situation, sphere: ${suitElement === "Fire" ? "action, will, projects" : suitElement === "Water" ? "emotions, feelings, relationships" : suitElement === "Air" ? "thoughts, decisions, communication" : "matter, body, resources"}.`)
    : language === "ru"
    ? (isMajor
        ? "Это карта Старших Арканов — архетипическая сила, большая тема жизни, духовный урок или поворотный момент."
        : `Это карта Младших Арканов масти ${suitElement ?? ""} — повседневная энергия, конкретная ситуация, сфера: ${suitElement === "Fire" ? "действие, воля, проекты" : suitElement === "Water" ? "эмоции, чувства, отношения" : suitElement === "Air" ? "мысли, решения, коммуникация" : "материя, тело, ресурсы"}.`)
    : (isMajor
        ? "Це карта Старших Арканів — архетипічна сила, велика тема життя, духовний урок або поворотний момент."
        : `Це карта Молодших Арканів масті ${suitElement ?? ""} — повсякденна енергія, конкретна ситуація, сфера: ${suitElement === "Fire" ? "дія, воля, проєкти" : suitElement === "Water" ? "емоції, почуття, стосунки" : suitElement === "Air" ? "думки, рішення, комунікація" : "матерія, тіло, ресурси"}.`);

  // Resolve admin overrides (cached 30s) and render template.
  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("tarot-reading", overrides);
  const vars = {
    language_name: getLanguageName(language),
    cardName,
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
    temperature: 0.85,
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
