/**
 * POST /api/numerology-activation
 *
 * Phase Н2 — concrete actions for today / week / month based on the
 * user's numerology profile.
 *
 * AUTH-GATED (Phase В soft-gating rule): requires a signed-in user.
 * Anonymous browsers get a 401 + a hint to sign in. The Daily Card AI
 * remains anonymous-accessible — only secondary AI tools (this one,
 * Moon reading, Moon recs, future tools) follow the new policy.
 *
 * Rate limit: 1 request per Kyiv-day per user (not per IP). The user
 * already paid the cost of signing in, so we trust their session
 * for the quota key.
 */

import { NextRequest, NextResponse } from "next/server";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { splitSections } from "@/lib/ai/format";
import { getSupabaseServer } from "@/lib/supabase/server";
import { consumeDailyQuota } from "@/lib/rate-limit";
import { readJsonBody } from "@/lib/request-limits";

export const maxDuration = 30;

interface Body {
  name: string;
  lifePath: number;
  destiny: number;
  personalYear: number;
  personalMonth?: number;
  personalDay?: number;
  activePinnacle?: number;
  activeChallenge?: number;
  hiddenPassion?: number;
  karmicLessons?: number[];
  language: string;
}

export async function POST(req: NextRequest) {
  const supa = await getSupabaseServer();
  if (!supa) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const { data: { user } } = await supa.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "auth_required", message: "Sign in to receive your activation plan." },
      { status: 401 }
    );
  }

  if (!(await consumeDailyQuota("numerology-activation", user.id))) {
    return NextResponse.json(
      { error: "rate_limit", message: "Ліміт 1 активація на добу." },
      { status: 429 }
    );
  }

  const parsed = await readJsonBody<Body>(req);
  if (parsed.deny) return parsed.deny;
  const body = parsed.data;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("numerology-activation", overrides);

  const vars: Record<string, string | number | undefined> = {
    language_name: getLanguageName(body.language),
    name: body.name?.trim() || "—",
    lifePath: body.lifePath,
    destiny:  body.destiny,
    personalYear:  body.personalYear,
    personalMonth: body.personalMonth ?? "—",
    personalDay:   body.personalDay ?? "—",
    activePinnacle:  body.activePinnacle ?? "—",
    activeChallenge: body.activeChallenge ?? "—",
    hiddenPassion:   body.hiddenPassion ?? "—",
    karmicLessons:   (body.karmicLessons && body.karmicLessons.length > 0)
                       ? body.karmicLessons.join(", ")
                       : "—",
  };

  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt        = renderTemplate(tpl.user, vars);

  const answer = await askAi({
    task: "numerology-activation",
    system: SYSTEM_PROMPT,
    user: prompt,
    language: body.language,
    names: [body.name],
    maxTokens: 700,
    temperature: 0.7,
    parse: (text) => splitSections(text, 3),
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  const [today, this_week, this_month] = answer.value;
  return NextResponse.json({ today, this_week, this_month });
}
