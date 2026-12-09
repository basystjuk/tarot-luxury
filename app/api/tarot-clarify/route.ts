/**
 * Tarot clarification endpoint (Phase A).
 *
 * Used when the user wants to dig deeper into the SAME card already
 * drawn today — separate from the main `/api/tarot-reading` quota, so
 * a user can: (1) draw their daily card, get the primary reading, then
 * (2) ask a clarifying question once and receive a follow-up. Each
 * gets its own 1-per-IP-per-Kyiv-day budget.
 *
 * Replaces the "new card" button request: the magic of one card per day
 * is preserved, but the user gets a second AI pass for nuance.
 */

import { NextRequest, NextResponse } from "next/server";
import { isPreviewFromRequest } from "@/lib/preview";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { plainText } from "@/lib/ai/format";
import { getMeaning } from "@/lib/data/tarot-meanings";
import { TAROT_CARDS, getCardName } from "@/lib/data/tarot-cards";
import { requireAiAuth, checkPerUserDailyRate } from "@/lib/auth/gate";
import { cleanText, readJsonBody } from "@/lib/request-limits";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  // Auth gate per Phase В: only the first daily-card draw is anonymous.
  if (!isPreviewFromRequest(req)) {
    const gate = await requireAiAuth();
    if (gate.deny) return gate.deny;
    if (!(await checkPerUserDailyRate("tarot-clarify", gate.user!.id))) {
      return NextResponse.json(
        { error: "rate_limit", message: "Ліміт 1 уточнення на добу вичерпано." },
        { status: 429 }
      );
    }
  }

  const parsed = await readJsonBody(req);
  if (parsed.deny) return parsed.deny;
  const { language, reversed = false } = parsed.data;
  const cardName = cleanText(parsed.data.cardName, 80);
  const previousReading = cleanText(parsed.data.previousReading, 4000);
  const userQuestion = cleanText(parsed.data.userQuestion, 240);
  if (!userQuestion) {
    return NextResponse.json({ error: "no_question" }, { status: 400 });
  }

  const canon = getMeaning(cardName);
  const orientation = reversed ? "reversed" : "upright";
  const canonicalCore = canon?.[orientation].core ?? "";
  // The card in the response language, as the site shows it (BACKLOG W30).
  const card = TAROT_CARDS.find((c) => c.nameEn === cardName);
  const cardNameLocal = card ? getCardName(card, String(language)) : cardName;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("tarot-clarify", overrides);
  const vars = {
    language_name: getLanguageName(language),
    cardName, cardNameLocal, orientation,
    previousReading,
    userQuestion,
    canonicalCore,
  };
  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt = renderTemplate(tpl.user, vars);

  const answer = await askAi({
    task: "tarot-clarify",
    system: SYSTEM_PROMPT,
    user: prompt,
    language,
    maxTokens: 500,
    // As the reading itself: plainer words, fewer invented details (W30).
    temperature: 0.6,
    parse: (text) => plainText(text) || null,
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  return NextResponse.json({ clarification: answer.value });
}
