/**
 * Канонічне значення карти мовою читача.
 *
 * Показуємо його щоразу, коли немає особистого AI-тлумачення: ліміт на сьогодні
 * вичерпано, AI не відповів, «Карта тижня», дні журналу без послання. Тож карта
 * ніколи не лишається без опису. Тексти вантажаться окремо для кожної мови.
 */
import { cardKey } from "./key";
import type { CanonLang, CanonTable, CanonText } from "./types";

export type { CanonLang, CanonText } from "./types";
export type CanonLookup = (nameEn: string, reversed: boolean) => CanonText | null;

export function canonLang(language: string): CanonLang {
  return language === "ru" ? "ru" : language === "en" ? "en" : "uk";
}

function fromTable(table: CanonTable): CanonLookup {
  return (nameEn, reversed) => {
    const facet = table[cardKey(nameEn)]?.[reversed ? "r" : "u"];
    return facet ? { core: facet[0], psychology: facet[1], advice: facet[2] } : null;
  };
}

async function load(lang: CanonLang): Promise<CanonLookup> {
  if (lang === "ru") return fromTable((await import("./ru")).CANON_RU);
  if (lang === "uk") return fromTable((await import("./uk")).CANON_UK);
  const { getMeaning } = await import("../tarot-meanings");
  return (nameEn, reversed) => {
    const facet = getMeaning(nameEn)?.[reversed ? "reversed" : "upright"];
    return facet ? { core: facet.core, psychology: facet.psychology, advice: facet.advice } : null;
  };
}

const loaded = new Map<CanonLang, Promise<CanonLookup>>();

export function loadCanon(language: string): Promise<CanonLookup> {
  const lang = canonLang(language);
  let lookup = loaded.get(lang);
  if (!lookup) {
    lookup = load(lang);
    // Не вдалося завантажити — наступний виклик спробує ще раз.
    lookup.catch(() => loaded.delete(lang));
    loaded.set(lang, lookup);
  }
  return lookup;
}

/** Те саме значення у формі тлумачення «значення, порада, афірмація». */
export function canonReading(text: CanonText): { meaning: string; advice: string; affirmation: string } {
  return { meaning: `${text.core} ${text.psychology}`, advice: text.advice, affirmation: "" };
}
