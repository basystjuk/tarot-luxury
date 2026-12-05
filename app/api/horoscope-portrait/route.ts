/**
 * POST /api/horoscope-portrait
 *
 * Takes the engine-computed horoscope context for today and asks the
 * AI to write the synthesis — essence / windows / do.
 *
 * Auth-gated per Phase В. 1 request/Kyiv-day/user.
 *
 * The engine's deterministic output (theme, signals, time windows) is
 * passed in directly — the AI does NOT recompute astrology. This keeps
 * the synthesis honest: it can only riff on the literal signals.
 */

import { NextRequest, NextResponse } from "next/server";
import { isPreviewFromRequest } from "@/lib/preview";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { splitSections } from "@/lib/ai/format";
import { requireAiAuth, checkPerUserDailyRate } from "@/lib/auth/gate";
import { readJsonBody } from "@/lib/request-limits";

export const maxDuration = 30;

interface Body {
  language: string;
  name?: string;
  quality: "flowing" | "mixed" | "turbulent" | "quiet";
  theme: string;
  topSignals: string;        // newline-separated, prebuilt by client
  windowsOfLuck?: string;    // newline-separated, prebuilt
  challenges?: string;       // newline-separated
  moonSign: string;
  moonPhase: string;
  personalDay?: string;      // string or "—"
}

export async function POST(req: NextRequest) {
  if (!isPreviewFromRequest(req)) {
    const gate = await requireAiAuth();
    if (gate.deny) return gate.deny;
    if (!(await checkPerUserDailyRate("horoscope-portrait", gate.user!.id))) {
      return NextResponse.json(
        { error: "rate_limit", message: "1 гороскоп на добу. Повертайся завтра ✨" },
        { status: 429 }
      );
    }
  }

  const parsed = await readJsonBody<Body>(req);
  if (parsed.deny) return parsed.deny;
  const body = parsed.data;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("horoscope-portrait", overrides);
  const vars: Record<string, string | number | undefined> = {
    language_name: getLanguageName(body.language),
    name: body.name?.trim() || "",
    quality: body.quality,
    theme: body.theme,
    topSignals: body.topSignals,
    windowsOfLuck: body.windowsOfLuck || "—",
    challenges: body.challenges || "—",
    moonSign: body.moonSign,
    moonPhase: body.moonPhase,
    personalDay: body.personalDay || "—",
  };

  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt        = renderTemplate(tpl.user, vars);

  const answer = await askAi({
    task: "horoscope-portrait",
    system: SYSTEM_PROMPT,
    user: prompt,
    language: body.language,
    names: [body.name],
    maxTokens: 700,
    temperature: 0.75,
    parse: (text) => splitSections(text, 3),
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  const [essence, windows, doToday] = answer.value;
  return NextResponse.json({ essence, windows, do: doToday });
}
