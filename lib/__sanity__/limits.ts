/**
 * Перевірки вкладки «Ліміти сервісів»: коли рядок жовтий чи червоний і коли
 * знімок треба зібрати заново. Частина `npm test`, без мережі.
 */

import { readFileSync } from "node:fs";
import { isStaleFor, levelOf } from "../limits/types";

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
