/**
 * POST /api/year-forecast-portrait
 *
 * Takes the engine-computed Solar Return + progression context and asks the
 * AI to write the year synthesis — theme / season / focus.
 *
 * Auth-gated per Phase В. 1 request/Kyiv-day/user. The AI does NOT recompute
 * astrology — it only interprets the supplied points.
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
  age: number;
  srAscSign?: string;
  srSunHouse?: string;
  progSunSign: string;
  progMoonSign: string;
  progMoonChange?: string;
  progAspects?: string;
}

export async function POST(req: NextRequest) {
  if (!isPreviewFromRequest(req)) {
    const gate = await requireAiAuth();
    if (gate.deny) return gate.deny;
    if (!(await checkPerUserDailyRate("year-forecast-portrait", gate.user!.id))) {
      return NextResponse.json(
        { error: "rate_limit", message: "1 прогноз року на добу. Повертайся завтра ✨" },
        { status: 429 }
      );
    }
  }

  const parsed = await readJsonBody<Body>(req);
  if (parsed.deny) return parsed.deny;
  const body = parsed.data;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("year-forecast-portrait", overrides);
  const vars: Record<string, string | number | undefined> = {
    language_name: getLanguageName(body.language),
    name: body.name?.trim() || "",
    age: Math.round(body.age),
    srAscSign: body.srAscSign || "—",
    srSunHouse: body.srSunHouse || "—",
    progSunSign: body.progSunSign,
    progMoonSign: body.progMoonSign,
    progMoonChange: body.progMoonChange || "—",
    progAspects: body.progAspects || "—",
  };

  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt        = renderTemplate(tpl.user, vars);

  const answer = await askAi({
    task: "year-forecast-portrait",
    system: SYSTEM_PROMPT,
    user: prompt,
    language: body.language,
    names: [body.name],
    maxTokens: 700,
    temperature: 0.75,
    parse: (text) => splitSections(text, 3),
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  const [theme, season, focus] = answer.value;
  return NextResponse.json({ theme, season, focus });
}
