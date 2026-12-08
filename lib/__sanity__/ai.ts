/**
 * Перевірки AI-частини: розбір відповідей, запасні моделі, переклади карт.
 * Частина `npm test`. Мережі не потребує: fetch підмінено.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { AI_MODELS, askAi, availableModels, checkAi, requestBody } from "../ai/complete";
import { inLanguage, parseJsonObject, plainText, splitReading, splitSections } from "../ai/format";
import { CANON_RU } from "../data/tarot-canon/ru";
import { CANON_UK } from "../data/tarot-canon/uk";
import { canonReading, loadCanon } from "../data/tarot-canon";
import { ALL_PROMPT_TOOL_IDS, DEFAULT_PROMPTS, validatePromptOverride } from "../ai-prompts";
import { TAROT_CARDS, getCardName } from "../data/tarot-cards";
import { TAROT_MEANINGS, cardKey, getMeaning } from "../data/tarot-meanings";
import type { CanonTable } from "../data/tarot-canon/types";

function eq(label: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    console.error(`FAIL ${label}\n  expected: ${e}\n  actual:   ${a}`);
    process.exitCode = 1;
  } else {
    console.log(`OK   ${label}`);
  }
}

function canon() {
  const keys = Object.keys(TAROT_MEANINGS).sort();
  eq("canon: every card of the deck has a key", TAROT_CARDS.map((c) => cardKey(c.nameEn)).sort(), keys);
  const problems: string[] = [];
  const check = (lang: string, table: CanonTable, foreign: RegExp) => {
    eq(`canon ${lang}: the same 78 cards`, Object.keys(table).sort(), keys);
    const seen = new Map<string, string>();
    for (const [key, entry] of Object.entries(table)) {
      for (const side of ["u", "r"] as const) {
        entry[side].forEach((text, i) => {
          const id = `${lang}/${key}/${side}/${i}`;
          if (text.trim().length < 15) problems.push(`${id}: too short`);
          if (!/[.?!]$/.test(text)) problems.push(`${id}: no final punctuation`);
          if (/[a-z]/i.test(text)) problems.push(`${id}: latin letters`);
          if (foreign.test(text)) problems.push(`${id}: letters of another language`);
          if (/\p{L}\/|\(л?а\)/u.test(text)) problems.push(`${id}: gender slash`);
          if (seen.has(text)) problems.push(`${id}: same text as ${seen.get(text)}`);
          seen.set(text, id);
        });
      }
    }
  };
  check("uk", CANON_UK, /[ыэъё]/i);
  check("ru", CANON_RU, /[іїєґʼ]/i);
  eq("canon: texts are complete and clean", problems, []);
  eq("getMeaning: unknown and prototype names", [getMeaning("No Such Card"), getMeaning("constructor")], [null, null]);
}

async function canonLookup() {
  for (const lang of ["uk", "ru", "en"]) {
    const lookup = await loadCanon(lang);
    const missing = TAROT_CARDS.filter((c) => !lookup(c.nameEn, false) || !lookup(c.nameEn, true)).map((c) => c.nameEn);
    eq(`canon ${lang}: lookup works for all cards`, missing, []);
  }
  const uk = await loadCanon("uk");
  const text = uk("The Fool", false)!;
  eq("canon as a reading: meaning = essence + state", canonReading(text).meaning, `${text.core} ${text.psychology}`);
  eq("upright and reversed differ", uk("The Fool", true)!.core === text.core, false);
}

function formats() {
  const plain = "Імператриця сьогодні говорить про родючість і спокій.\n\nПосади щось живе.\n\nЯ дозволяю собі рости.";
  const want = { main: "Імператриця сьогодні говорить про родючість і спокій.", advice: "Посади щось живе.", affirmation: "Я дозволяю собі рости." };
  eq("reading: three paragraphs", splitReading(plain), want);
  eq(
    "reading: markdown, numbering, labels, quotes",
    splitReading("**1) ЗНАЧЕННЯ:** Імператриця сьогодні говорить про родючість і спокій.\n\n2) Порада: Посади щось живе.\n\n3) **Афірмація:** «Я дозволяю собі рости.»"),
    want,
  );
  eq("reading: single line breaks", splitReading(plain.replace(/\n\n/g, "\n")), want);
  eq(
    "reading: extra paragraph stays in the meaning",
    splitReading("Перший абзац про значення карти.\n\nДругий абзац про те саме.\n\nЗроби крок.\n\nЯ йду."),
    { main: "Перший абзац про значення карти. Другий абзац про те саме.", advice: "Зроби крок.", affirmation: "Я йду." },
  );
  eq("reading: headings on their own lines", splitReading(plain.split("\n\n").map((p, i) => `### ${["Значення", "Порада", "Афірмація"][i]}:\n\n${p}`).join("\n\n")), want);
  eq("reading: one blob is not a reading", splitReading("Лише один рядок без структури і порад."), null);

  eq("sections: dashes", splitSections("Раз.\n---\nДва.\n---\nТри.", 3), ["Раз.", "Два.", "Три."]);
  eq("sections: other separators and labels", splitSections("essence — Раз.\n\n***\n\n**gifts**\nДва.\n\n———\n\nwork: Три.", 3), ["Раз.", "Два.", "Три."]);
  eq("sections: English sentence keeps its first word", splitSections("Work — the real kind — calls.\n---\nB.\n---\nC.", 3), ["Work — the real kind — calls.", "B.", "C."]);
  eq("sections: too few", splitSections("Раз.\n---\nДва.", 3), null);
  eq("sections: the rest joins the last one", splitSections("a\n---\nb\n---\nc\n---\nd", 3), ["a", "b", "c\n\nd"]);

  eq("plain: emphasis and headings removed", plainText("## Тема\n*Слово* і **інше**.\r\n\r\n\r\nКінець"), "Тема\nСлово і інше.\n\nКінець");
  eq("json: fenced object", parseJsonObject('```json\n{"a":1}\n```'), { a: 1 });
  eq("json: array or broken text", [parseJsonObject("[1]"), parseJsonObject("{oops")], [null, null]);

  const uk = "Сьогодні твій день просить тиші, і ти це вже відчуваєш, чи не так?";
  const ru = "Сегодня твой день просит тишины, и ты это уже чувствуешь, верно? Всё хорошо, мы рядом, ты прекрасна.";
  const en = "Today asks for silence, and you already feel it, don't you?";
  eq("language: right ones accepted", [inLanguage(uk, "uk"), inLanguage(ru, "ru"), inLanguage(en, "en")], [true, true, true]);
  eq("language: mixed up ones rejected", [inLanguage(ru, "uk"), inLanguage(uk, "ru"), inLanguage(en, "uk"), inLanguage(uk, "en")], [false, false, false, false]);
  eq("language: English card name inside Ukrainian is fine", inLanguage(`The High Priestess кличе в тишу. ${uk}`, "uk"), true);
  eq("language: a Ukrainian name in a Russian reading", inLanguage(`Наталія, ${ru} Наталія и Андрій растут вместе: Наталію ведёт сердце, Андрія дело.`, "ru", ["Наталія", "Андрій"]), true);
  eq("language: a Russian name in a Ukrainian reading", inLanguage(`Алёна, ${uk} Алёна чує себе, і Алёну чують інші.`, "uk", ["Алёна"]), true);
  eq("language: Cyrillic names in an English reading", inLanguage(`Олександра and Володимир. ${en} Олександра leads, Володимир listens, Олександра rests.`, "en", ["Олександра", "Володимир"]), true);
  eq("language: a name does not hide the wrong language", [inLanguage(`Андрій, ${uk}`, "ru", ["Андрій"]), inLanguage(`Алёна, ${ru}`, "uk", ["Алёна", undefined])], [false, false]);
}

// ── Запасні моделі (fetch підмінено) ──────────────────────────────────────

type Call = { url: string; body: Record<string, unknown> };

async function withFetch<T>(reply: (call: Call, n: number) => Response | Error, run: (calls: Call[], errors: string[]) => Promise<T>): Promise<T> {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  const calls: Call[] = [];
  const errors: string[] = [];
  globalThis.fetch = (async (url: unknown, init?: { body?: unknown }) => {
    const call = { url: String(url), body: JSON.parse(String(init?.body)) as Record<string, unknown> };
    calls.push(call);
    const r = reply(call, calls.length);
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
  console.error = (...args: unknown[]) => void errors.push(args.map(String).join(" "));
  try {
    return await run(calls, errors);
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }
}

const say = (content: string, finish = "stop") =>
  new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }), { status: 200 });
const fail = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ error: { code, message, type: "invalid_request_error" } }), { status });

async function fallback() {
  const ask = () =>
    askAi({
      task: "test",
      system: "system",
      user: "СЕКРЕТНЕ ПИТАННЯ ЛЮДИНИ",
      language: "uk",
      maxTokens: 700,
      temperature: 0.8,
      parse: splitReading,
    });
  const good = "Карта говорить про спокій і довіру до себе.\n\nЗроби один крок.\n\nЯ довіряю собі.";
  const keep = { gemini: process.env.GEMINI_API_KEY, groq: process.env.GROQ_API_KEY };
  const keys = (gemini?: string, groq?: string) => {
    for (const [name, value] of [["GEMINI_API_KEY", gemini], ["GROQ_API_KEY", groq]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
  try {
    keys();
    eq("no keys → not_configured, no request", await withFetch(() => say(good), async (calls) => [await ask(), calls.length]), [{ ok: false, error: "not_configured" }, 0]);

    keys(undefined, "g");
    eq("only Groq key → only Groq models", availableModels().every((m) => m.provider === "groq"), true);
    await withFetch(
      (_c, n) => (n === 1 ? fail(404, "model_not_found", "The model does not exist") : say(good)),
      async (calls, errors) => {
        const r = await ask();
        eq("retired model → the next one answers", [r.ok, calls.map((c) => c.body.model)], [true, AI_MODELS.filter((m) => m.provider === "groq").map((m) => m.id)]);
        eq("the log names the model and the reason", errors.length === 1 && errors[0].includes("model_not_found") && errors[0].includes(String(calls[0].body.model)), true);
        eq("the log has no words of the visitor", errors.some((e) => e.includes("СЕКРЕТНЕ")), false);
      },
    );
    await withFetch(
      (_c, n) => (n === 1 ? say("Карта говорит о спокойствии, и это всё, что нужно услышать сегодня тебе.\n\nСделай шаг.\n\nЯ верю себе.") : say(good)),
      async () => eq("Russian answer for a Ukrainian page → next model", (await ask()).ok, true),
    );
    await withFetch(
      (_c, n) => (n === 1 ? say("Карта говорить про", "length") : say(good)),
      async () => eq("cut off answer → next model", (await ask()).ok, true),
    );
    await withFetch(
      () => new Error("socket hang up"),
      async (calls) => eq("everything down → ai_unavailable after all models", [await ask(), calls.length], [{ ok: false, error: "ai_unavailable" }, availableModels().length]),
    );

    keys("k", "g");
    await withFetch(
      () => say(good),
      async (calls) => {
        const r = await ask();
        eq("Gemini key present → Gemini first", [r.ok && r.model.provider, calls.length, calls[0].url.includes("generativelanguage.googleapis.com")], ["gemini", 1, true]);
      },
    );
    await withFetch(
      (c) => (c.url.includes("groq") ? say("ok") : fail(400, "INVALID_ARGUMENT", "API key not valid")),
      async () => {
        const h = await checkAi(true);
        eq("health: each model on its own", h.map((x) => [x.provider, x.ok]), availableModels().map((m) => [m.provider, m.provider === "groq"]));
        eq("health: reason of the failure", h[0].error?.includes("API key not valid"), true);
      },
    );
  } finally {
    keys(keep.gemini, keep.groq);
  }

  const prompt = { system: "s", user: "u", maxTokens: 100, temperature: 1, json: true };
  const groq = requestBody({ provider: "groq", id: "m" }, prompt);
  eq("Groq request", [groq.reasoning_effort, groq.include_reasoning, typeof groq.max_completion_tokens, "max_tokens" in groq, groq.response_format], ["low", false, "number", false, { type: "json_object" }]);
  const gemini = requestBody({ provider: "gemini", id: "m" }, { ...prompt, json: false });
  eq("Gemini request", [gemini.reasoning_effort, typeof gemini.max_tokens, "include_reasoning" in gemini, "response_format" in gemini], ["minimal", "number", false, false]);
}

/**
 * Стандартні промпти несуть свої обовʼязкові змінні, а карта дня називає карту
 * мовою відповіді, як сайт (BACKLOG W30: «Two of Wands» в українському тексті).
 */
function prompts() {
  const missing = ALL_PROMPT_TOOL_IDS.flatMap((id) => {
    const def = DEFAULT_PROMPTS[id];
    return validatePromptOverride(id, { system: def.defaultSystem, user: def.defaultUser }).missing.map((v) => `${id}: ${v}`);
  });
  eq("prompts: every default carries its required variables", missing, []);
  const tarot = (["tarot-reading", "tarot-clarify"] as const).map((id) => DEFAULT_PROMPTS[id].defaultSystem + DEFAULT_PROMPTS[id].defaultUser);
  eq("prompts: the daily card names the card in the response language", tarot.map((t) => [t.includes("{{cardNameLocal}}"), /original English form/i.test(t)]), [[true, false], [true, false]]);
  const latin = TAROT_CARDS.flatMap((c) => ["uk", "ru"].map((l) => getCardName(c, l)).filter((n) => /[A-Za-z]/.test(n)));
  eq("card names in uk/ru have no Latin letters", latin, []);
}

/** Урок 16.08.2026: назва моделі в кожному роуті = одна зміна в провайдера ламає все. */
function oneModelList() {
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name);
      if (statSync(file).isDirectory()) walk(file);
      else if (/\.tsx?$/.test(name) && /api\.groq\.com|generativelanguage\.googleapis|llama-\d|gpt-oss|gemini-\d/.test(readFileSync(file, "utf8"))) found.push(file);
    }
  };
  for (const dir of ["app", "lib", "components", "hooks"]) walk(dir);
  eq("AI models and addresses are named in one file only", found.filter((f) => !f.startsWith(path.join("lib", "__sanity__"))), [path.join("lib", "ai", "complete.ts")]);
}

(async () => {
  canon();
  await canonLookup();
  formats();
  await fallback();
  prompts();
  oneModelList();
  console.log("\nAI sanity checks done");
})();
