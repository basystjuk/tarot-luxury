/**
 * Єдине місце, де сайт звертається до AI (лише сервер).
 *
 * Чому одне: 16 серпня 2026 Groq вимкнув модель, назва якої була вписана в 11
 * роутах, і всі AI-інструменти перестали відповідати так, що цього ніхто не
 * помітив. Тепер назви моделей живуть лише тут, кожен запит має запасні моделі,
 * а екран «Налаштування і стан» в адмінці справді питає AI, а не перевіряє ключ.
 *
 * Порядок спроб: Gemini (якщо в середовищі є GEMINI_API_KEY) → Groq → менша
 * модель Groq. Gemini дозволений лише з платним проєктом Google: за умовами
 * безкоштовного рівня Google може використовувати тексти людей для навчання, а
 * для відвідувачів з ЄС, Британії та Швейцарії потрібні платні сервіси.
 *
 * Міняєш модель: онови AI_MODELS, перевір 2–3 відповіді кожною мовою
 * (_os/2_STANDARDS/TOOLS_AI.md) і глянь дати вимкнення моделей у провайдера.
 * Документація: console.groq.com/docs/deprecations · aistudio.google.com/docs/openai
 */

import { inLanguage } from "./format";

export type AiProvider = "gemini" | "groq";
export interface AiModel {
  provider: AiProvider;
  id: string;
}

export const AI_MODELS: readonly AiModel[] = [
  { provider: "gemini", id: "gemini-3.5-flash-lite" },
  { provider: "groq", id: "openai/gpt-oss-120b" },
  { provider: "groq", id: "openai/gpt-oss-20b" },
];

const ENDPOINTS: Record<AiProvider, { url: string; env: string }> = {
  gemini: { url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", env: "GEMINI_API_KEY" },
  groq: { url: "https://api.groq.com/openai/v1/chat/completions", env: "GROQ_API_KEY" },
};

/** Роути мають maxDuration = 30 с; лишаємо запас на все інше. */
const TOTAL_MS = 25_000;
const ATTEMPT_MS = 12_000;
const MIN_ATTEMPT_MS = 2_000;
/** Ці моделі спершу «думають», і роздуми рахуються в ліміт відповіді. */
const THINKING_ROOM = 1200;

export interface AiRequest<T> {
  /** Назва інструмента — лише для журналу помилок. */
  task: string;
  system: string;
  user: string;
  /** Мова відповіді: uk / ru / en. Відповідь іншою мовою відкидається. */
  language: string;
  /** Імена людей із запиту: написані іншою абеткою, вони не роблять відповідь «не тією мовою». */
  names?: readonly unknown[];
  /** Скільки токенів потрібно на сам текст відповіді. */
  maxTokens: number;
  temperature: number;
  /** Просити JSON-обʼєкт. */
  json?: boolean;
  /** Перетворює текст на потрібну форму; null — відповідь непридатна. */
  parse: (text: string) => T | null;
}

export type AiError = "not_configured" | "ai_unavailable";
export type AiResult<T> = { ok: true; value: T; model: AiModel } | { ok: false; error: AiError };

function apiKey(provider: AiProvider): string | null {
  return process.env[ENDPOINTS[provider].env]?.trim() || null;
}

/** Моделі, для яких є ключ, у порядку спроб. */
export function availableModels(): AiModel[] {
  return AI_MODELS.filter((m) => apiKey(m.provider) !== null);
}

type Prompt = Pick<AiRequest<unknown>, "system" | "user" | "maxTokens" | "temperature" | "json">;

export function requestBody(model: AiModel, req: Prompt): Record<string, unknown> {
  const limit = req.maxTokens + THINKING_ROOM;
  return {
    model: model.id,
    messages: [
      { role: "system", content: req.system },
      { role: "user", content: req.user },
    ],
    temperature: req.temperature,
    ...(req.json ? { response_format: { type: "json_object" } } : {}),
    ...(model.provider === "groq"
      ? { max_completion_tokens: limit, reasoning_effort: "low", include_reasoning: false }
      : { max_tokens: limit, reasoning_effort: "minimal" }),
  };
}

/** Короткий опис помилки провайдера. Без тіла запиту: там можуть бути слова людини. */
async function providerError(res: Response): Promise<string> {
  const body: unknown = await res.json().catch(() => null);
  const first = (Array.isArray(body) ? body[0] : body) as { error?: { code?: unknown; status?: unknown; message?: unknown } } | null;
  const code = [first?.error?.status, first?.error?.code].find((v) => typeof v === "string") ?? "";
  const message = typeof first?.error?.message === "string" ? first.error.message.slice(0, 160) : "";
  return `${res.status} ${code} ${message}`.replace(/\s+/g, " ").trim();
}

type Answer = { ok: true; text: string } | { ok: false; error: string };

async function callModel(model: AiModel, prompt: Prompt, timeoutMs: number): Promise<Answer> {
  try {
    const res = await fetch(ENDPOINTS[model.provider].url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey(model.provider)}`, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody(model, prompt)),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, error: await providerError(res) };
    const data = (await res.json()) as { choices?: { finish_reason?: string; message?: { content?: unknown } }[] };
    const choice = data.choices?.[0];
    const text = typeof choice?.message?.content === "string" ? choice.message.content.trim() : "";
    if (!text) return { ok: false, error: "empty answer" };
    if (choice?.finish_reason === "length") return { ok: false, error: "answer cut off" };
    return { ok: true, text };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === "TimeoutError" ? "timeout" : "network error" };
  }
}

/** Питає моделі по черзі, доки одна не дасть придатну відповідь. */
export async function askAi<T>(req: AiRequest<T>): Promise<AiResult<T>> {
  const models = availableModels();
  if (models.length === 0) return { ok: false, error: "not_configured" };

  const deadline = Date.now() + TOTAL_MS;
  for (const model of models) {
    const left = deadline - Date.now();
    if (left < MIN_ATTEMPT_MS) break;
    const answer = await callModel(model, req, Math.min(ATTEMPT_MS, left));
    let problem = answer.ok ? "unusable answer" : answer.error;
    if (answer.ok) {
      if (!inLanguage(answer.text, req.language, req.names)) problem = "wrong language";
      else {
        const value = req.parse(answer.text);
        if (value !== null) return { ok: true, value, model };
      }
    }
    console.error(`[ai] ${req.task}: ${model.provider}/${model.id} — ${problem}`);
  }
  return { ok: false, error: "ai_unavailable" };
}

// ── Перевірка для адмінки ─────────────────────────────────────────────────

export interface AiHealth {
  provider: AiProvider;
  model: string;
  ok: boolean;
  ms: number;
  error?: string;
}

let health: { at: number; data: AiHealth[] } | null = null;
const HEALTH_TTL_MS = 5 * 60_000;

/** Ставить кожній моделі одне крихітне запитання (результат тримаємо 5 хвилин). */
export async function checkAi(fresh = false): Promise<AiHealth[]> {
  if (!fresh && health && Date.now() - health.at < HEALTH_TTL_MS) return health.data;
  const prompt: Prompt = { system: "Answer with one word.", user: "Say: ok", maxTokens: 20, temperature: 0 };
  const data = await Promise.all(
    availableModels().map(async (m): Promise<AiHealth> => {
      const started = Date.now();
      const answer = await callModel(m, prompt, 10_000);
      const base = { provider: m.provider, model: m.id, ms: Date.now() - started };
      return answer.ok ? { ...base, ok: true } : { ...base, ok: false, error: answer.error };
    }),
  );
  health = { at: Date.now(), data };
  return data;
}

// ── Ліміти Groq для вкладки «Ліміти сервісів» ─────────────────────────────

export interface RateLimitProbe {
  model: string;
  status: number;
  /** x-ratelimit-limit-requests / remaining-requests: запити за добу (RPD). */
  requestsPerDay: number;
  requestsLeft: number;
  /** x-ratelimit-limit-tokens: токени за хвилину (TPM). */
  tokensPerMinute: number;
}

/** Одне крихітне запитання кожній моделі Groq, щоб прочитати заголовки лімітів (console.groq.com/docs/rate-limits). */
export async function probeGroqLimits(): Promise<RateLimitProbe[]> {
  const key = apiKey("groq");
  if (!key) return [];
  const prompt: Prompt = { system: "Answer with one word.", user: "Say: ok", maxTokens: 20, temperature: 0 };
  const out: RateLimitProbe[] = [];
  for (const model of AI_MODELS.filter((m) => m.provider === "groq")) {
    const res = await fetch(ENDPOINTS.groq.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(requestBody(model, prompt)),
      signal: AbortSignal.timeout(10_000),
    });
    await res.body?.cancel();
    const n = (h: string) => Number(res.headers.get(h));
    out.push({
      model: model.id,
      status: res.status,
      requestsPerDay: n("x-ratelimit-limit-requests"),
      requestsLeft: n("x-ratelimit-remaining-requests"),
      tokensPerMinute: n("x-ratelimit-limit-tokens"),
    });
  }
  return out;
}
