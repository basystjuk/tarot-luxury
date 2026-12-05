import { NextRequest, NextResponse } from "next/server";
import { isPreviewFromRequest } from "@/lib/preview";
import { renderTemplate, resolvePrompt, getLanguageName, type PromptOverrides } from "@/lib/ai-prompts";
import { loadPromptOverrides } from "@/lib/server-content";
import { askAi } from "@/lib/ai/complete";
import { parseJsonObject } from "@/lib/ai/format";
import { requireAiAuth, checkPerUserDailyRate } from "@/lib/auth/gate";
import { readJsonBody } from "@/lib/request-limits";

export const maxDuration = 30;

// Per-user daily limit (Phase В policy: AI = signed-in only). Separate
// bucket from /api/moon-reading so a user can still pull a reading after
// using recommendations.

interface Recommendation {
  name: string;
  why: string;
}
interface RecPayload {
  crystals: Recommendation[];
  oils: Recommendation[];
  teas: Recommendation[];
}

/** Light validator — keeps the response shape predictable for the UI. */
function isValidPayload(x: unknown): x is RecPayload {
  if (!x || typeof x !== "object") return false;
  const r = x as Record<string, unknown>;
  const ok = (arr: unknown) =>
    Array.isArray(arr) &&
    arr.length > 0 &&
    arr.every(it =>
      it && typeof it === "object" &&
      typeof (it as Record<string, unknown>).name === "string" &&
      typeof (it as Record<string, unknown>).why === "string"
    );
  return ok(r.crystals) && ok(r.oils) && ok(r.teas);
}

export async function POST(req: NextRequest) {
  // ── Auth gate (Phase В) ─────────────────────────────────────────────────
  if (!isPreviewFromRequest(req)) {
    const gate = await requireAiAuth();
    if (gate.deny) return gate.deny;
    if (!(await checkPerUserDailyRate("moon-recommendations", gate.user!.id))) {
      return NextResponse.json(
        { error: "rate_limit", message: "Ліміт 1 запит на добу вичерпано." },
        { status: 429 }
      );
    }
  }

  const parsed = await readJsonBody(req);
  if (parsed.deny) return parsed.deny;
  const { language, moonSign, moonSignEn, element } = parsed.data;

  // Localise the element name into the response language. We accept either
  // the English key ("fire" | ...) from the client or an already-localised
  // string. Falls back gracefully.
  const ELEMENT_LOCAL: Record<string, { uk: string; ru: string; en: string }> = {
    fire:  { uk: "Вогонь",  ru: "Огонь",   en: "Fire"  },
    earth: { uk: "Земля",   ru: "Земля",   en: "Earth" },
    air:   { uk: "Повітря", ru: "Воздух",  en: "Air"   },
    water: { uk: "Вода",    ru: "Вода",    en: "Water" },
  };
  const elementLoc =
    ELEMENT_LOCAL[element]?.[language === "ru" ? "ru" : language === "en" ? "en" : "uk"]
    ?? String(element ?? "");
  const moonSignResolved = language === "en" ? (moonSignEn ?? moonSign) : moonSign;

  const overrides = (await loadPromptOverrides()) as PromptOverrides | null;
  const tpl = resolvePrompt("moon-recommendations", overrides);
  const vars = {
    language_name: getLanguageName(language),
    moonSign: moonSignResolved,
    element: elementLoc,
  };
  const SYSTEM_PROMPT = renderTemplate(tpl.system, vars);
  const prompt = renderTemplate(tpl.user, vars);

  const answer = await askAi<RecPayload>({
    task: "moon-recommendations",
    system: SYSTEM_PROMPT,
    user: prompt,
    language,
    maxTokens: 700,
    temperature: 0.7,
    json: true,
    parse: (text) => {
      const payload = parseJsonObject(text);
      return isValidPayload(payload) ? payload : null;
    },
  });
  if (!answer.ok) return NextResponse.json({ error: answer.error }, { status: 503 });
  return NextResponse.json(answer.value);
}
