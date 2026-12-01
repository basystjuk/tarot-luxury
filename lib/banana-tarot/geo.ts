/**
 * Регіон для статистики обрізання (друга карта) — без питання в формі.
 *
 * 1) Країна за IP: Vercel додає до запиту заголовок `x-vercel-ip-country` (ISO 3166-1 alpha-2);
 *    сторінка читає його на сервері й передає сюди. Нічого не зберігаємо.
 * 2) Якщо країни нема (локально, приховано) — часовий пояс браузера (`Europe/Kyiv` → Україна).
 * 3) Інакше — регіон за замовчуванням із бази (Україна).
 * Групування країн за континентами — як у статистиці бази (`banana/data/circumcision.csv`):
 * Росія — Європа; Туреччина, Кавказ, Кіпр — Азія; Єгипет — Африка; Центральна Америка й Кариби — Північна.
 */

import type { RegionKey } from "./types";

const BY_REGION: Record<Exclude<RegionKey, "UA">, string> = {
  EU: "AD AL AT AX BA BE BG BY CH CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM VA XK",
  AS: "AE AF AM AZ BD BH BN BT CN CY GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE",
  AF: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  NA: "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI",
  SA: "AR BO BR CL CO EC FK GF GY PE PY SR UY VE",
};

const COUNTRY_REGION: Map<string, RegionKey> = new Map([
  ["UA", "UA" as RegionKey],
  ...Object.entries(BY_REGION).flatMap(([region, codes]) =>
    codes.split(" ").map((c): [string, RegionKey] => [c, region as RegionKey]),
  ),
]);

const UA_ZONES = new Set(["Europe/Kyiv", "Europe/Kiev", "Europe/Uzhgorod", "Europe/Zaporozhye", "Europe/Simferopol"]);
const SA_ZONES = new Set([
  "America/Asuncion", "America/Belem", "America/Boa_Vista", "America/Bogota", "America/Campo_Grande",
  "America/Caracas", "America/Cayenne", "America/Cuiaba", "America/Eirunepe", "America/Fortaleza",
  "America/Guayaquil", "America/Guyana", "America/La_Paz", "America/Lima", "America/Maceio", "America/Manaus",
  "America/Montevideo", "America/Noronha", "America/Paramaribo", "America/Porto_Velho", "America/Punta_Arenas",
  "America/Recife", "America/Rio_Branco", "America/Santarem", "America/Santiago", "America/Sao_Paulo",
  "America/Araguaina", "America/Bahia", "Atlantic/Stanley",
]);
const EU_ATLANTIC = new Set(["Atlantic/Azores", "Atlantic/Canary", "Atlantic/Faroe", "Atlantic/Madeira", "Atlantic/Reykjavik"]);

/** Регіон за кодом країни (ISO alpha-2); невідома країна (напр. Океанія) → null. */
export function regionFromCountry(code: string | null | undefined): RegionKey | null {
  if (!code) return null;
  return COUNTRY_REGION.get(code.trim().toUpperCase()) ?? null;
}

/** Регіон за часовим поясом IANA; невідомий пояс → null. */
export function regionFromTimeZone(tz: string | null | undefined): RegionKey | null {
  if (!tz) return null;
  if (UA_ZONES.has(tz)) return "UA";
  if (tz === "Europe/Istanbul" || tz === "Asia/Istanbul") return "AS";
  if (tz.startsWith("America/Argentina/") || SA_ZONES.has(tz)) return "SA";
  if (EU_ATLANTIC.has(tz)) return "EU";
  const head = tz.split("/")[0];
  if (head === "Europe") return "EU";
  if (head === "Asia") return "AS";
  if (head === "Africa") return "AF";
  if (head === "America") return "NA";
  return null;
}

export type RegionSource = "country" | "timezone" | "default";

export function detectRegion(
  country: string | null | undefined,
  timeZone: string | null | undefined,
  fallback: RegionKey,
): { region: RegionKey; source: RegionSource } {
  const byCountry = regionFromCountry(country);
  if (byCountry) return { region: byCountry, source: "country" };
  const byZone = regionFromTimeZone(timeZone);
  if (byZone) return { region: byZone, source: "timezone" };
  return { region: fallback, source: "default" };
}
