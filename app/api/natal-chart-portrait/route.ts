/**
 * POST /api/natal-chart-portrait
 *
 * Generates a 3-section AI natal portrait (essence / gifts / work) from
 * the user's natal snapshot. Auth-gated per Phase В — anonymous → 401.
 * 1 request per Kyiv-day per user.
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
  name: string;
  sunSign: string;
  moonSign: string;
  ascSign: string;
  mcSign: string;
  venusSign: string;
  marsSign: string;
  stelliums?: string;
  majorAspects?: string;
}

export async function POST(req: NextRequest) {
  if (!isPreviewFromRequest(req)) {
    const gate = await requireAiAuth();
    if (gate.deny) return gate.deny;
    if (!(await checkPerUserDailyRate("natal-chart-portrait", gate.user!.id))) {
      return NextResponse.json(
        { error: "rate_limit", message: "1 натальний портрет на добу. Повертайся завтра ✨" },
        { status: 429 }
      );
    }
  }

  const parsed = await readJsonBody<Body>(req);
  if (parsed.deny) return parsed.deny;
  const body = parsed.data;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("natal-chart-portrait", overrides);
  const vars: Record<string, string | number | undefined> = {
    language_name: getLanguageName(body.language),
    name: body.name?.trim() || "—",
    sunSign:  body.sunSign,
    moonSign: body.moonSign,
    ascSign:  body.ascSign,
    mcSign:   body.mcSign,
    venusSign: body.venusSign,
    marsSign:  body.marsSign,
    stelliums: body.stelliums || "—",
    majorAspects: body.majorAspects || "—",
  };

  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt        = renderTemplate(tpl.user, vars);

  const answer = await askAi({
    task: "natal-chart-portrait",
    system: SYSTEM_PROMPT,
    user: prompt,
    language: body.language,
    names: [body.name],
    maxTokens: 900,
    temperature: 0.75,
    parse: (text) => splitSections(text, 3),
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  const [essence, gifts, work] = answer.value;
  return NextResponse.json({ essence, gifts, work });
}
