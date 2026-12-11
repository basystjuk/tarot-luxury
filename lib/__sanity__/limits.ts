/**
 * Перевірки вкладки «Ліміти сервісів»: коли рядок жовтий чи червоний і коли
 * знімок треба зібрати заново. Частина `npm test`, без мережі.
 */

import { readFileSync } from "node:fs";
import { clearedText, planAlerts, raisedText } from "../limits/alerts";
import { isStaleFor, levelOf, type ServiceLimits } from "../limits/types";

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

// 1. Рівні: до 70 % — норма, 70–89 % — жовтий, від 90 % — червоний.
eq("1.1 0 з 1000 — норма", levelOf(0, 1000), "ok");
eq("1.2 699 з 1000 — норма", levelOf(699, 1000), "ok");
eq("1.3 700 з 1000 — понад 70%", levelOf(700, 1000), "warn");
eq("1.4 899 з 1000 — понад 70%", levelOf(899, 1000), "warn");
eq("1.5 900 з 1000 — майже вичерпано", levelOf(900, 1000), "danger");
eq("1.6 більше за ліміт — майже вичерпано", levelOf(1200, 1000), "danger");
eq("1.7 ліміт невідомий", levelOf(5, 0), "unknown");

// 2. Коли збирати новий знімок.
eq("2.1 знімка ще нема", isStaleFor(null, "dpl_a"), true);
eq("2.2 знімка нема і локально", isStaleFor(null, null), true);
eq("2.3 той самий деплой", isStaleFor({ deployment: "dpl_a" }, "dpl_a"), false);
eq("2.4 новий деплой", isStaleFor({ deployment: "dpl_a" }, "dpl_b"), true);
eq("2.5 знімок із локального запуску на проді", isStaleFor({ deployment: null }, "dpl_b"), true);
eq("2.6 локально (деплою нема)", isStaleFor({ deployment: "dpl_a" }, null), false);

// 3. Щоденне оновлення стоїть у розкладі Vercel, оновлення після деплою — у GitHub.
const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons?: { path: string; schedule: string }[] };
const daily = vercel.crons?.find((c) => c.path === "/api/cron/service-limits");
eq("3.1 щоденний cron є", Boolean(daily), true);
eq("3.2 cron раз на добу (Hobby)", /^\d+ \d+ \* \* \*$/.test(daily?.schedule ?? ""), true);
const workflow = readFileSync(".github/workflows/service-limits-after-deploy.yml", "utf8");
eq("3.3 після деплою: лише успішний деплой на прод", /state == 'success'/.test(workflow) && /environment == 'Production'/.test(workflow), true);
eq("3.4 після деплою: той самий адрес", workflow.includes("/api/cron/service-limits?after=deploy"), true);

// 4. Telegram: про ліміт ≥ 90 % пишемо один раз, і ще раз — коли він у нормі.
const svc = (state: ServiceLimits["state"], used: number): ServiceLimits => ({
  id: "groq", name: "Groq (AI)", plan: "—", role: "", state,
  rows: state === "ok"
    ? [{ id: "groq-rpd-a", name: "Запити за добу", limit: "1 000 на добу", used, max: 1000, usedText: String(used), level: levelOf(used, 1000) }]
    : [],
});
const keys = (p: ReturnType<typeof planAlerts>) => ({ raised: p.raised.map((a) => a.key), cleared: p.cleared.map((a) => a.key), kept: p.kept });
eq("4.1 норма — нічого", keys(planAlerts([], { services: [svc("ok", 500)] })), { raised: [], cleared: [], kept: [] });
eq("4.2 85 % — ще не пишемо", keys(planAlerts([], { services: [svc("ok", 850)] })), { raised: [], cleared: [], kept: [] });
eq("4.3 уперше 95 % — пишемо", keys(planAlerts([], { services: [svc("ok", 950)] })), { raised: ["groq/groq-rpd-a"], cleared: [], kept: [] });
eq("4.4 досі 97 % — не повторюємо", keys(planAlerts(["groq/groq-rpd-a"], { services: [svc("ok", 970)] })), { raised: [], cleared: [], kept: ["groq/groq-rpd-a"] });
eq("4.5 впало до 40 % — «знову в нормі»", keys(planAlerts(["groq/groq-rpd-a"], { services: [svc("ok", 400)] })), { raised: [], cleared: ["groq/groq-rpd-a"], kept: [] });
eq("4.6 сервіс не перевірився — не «норма» і не новий алерт", keys(planAlerts(["groq/groq-rpd-a"], { services: [svc("error", 0)] })), { raised: [], cleared: [], kept: ["groq/groq-rpd-a"] });
eq("4.7 рядка вже нема — просто забуваємо", keys(planAlerts(["groq/old-model"], { services: [svc("ok", 100)] })), { raised: [], cleared: [], kept: [] });
const slashed: ServiceLimits = { ...svc("ok", 300), rows: [{ ...svc("ok", 300).rows[0], id: "groq-rpd-openai/gpt-oss-120b" }] };
eq("4.11 «/» у назві моделі — «знову в нормі» теж приходить", keys(planAlerts(["groq/groq-rpd-openai/gpt-oss-120b"], { services: [slashed] })).cleared, ["groq/groq-rpd-openai/gpt-oss-120b"]);
const raised = planAlerts([], { services: [svc("ok", 950)] }).raised;
const text = raisedText(raised, "https://ellen-soul.com/admin/limits");
eq("4.8 текст: сервіс, ліміт, відсоток, посилання", text.includes("<b>Groq (AI)</b>") && text.includes("950 з 1 000 на добу (95%)") && text.includes("/admin/limits"), true);
eq("4.9 текст екранує HTML", raisedText([{ ...raised[0], row: { ...raised[0].row, name: "<x>" } }], "u").includes("&lt;x&gt;"), true);
eq("4.10 «знову в нормі»", clearedText(raised, "u").startsWith("✅ Знову в межах ліміту"), true);
