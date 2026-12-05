/** [суть, внутрішній стан, порада] */
export type CanonFacet = readonly [core: string, psychology: string, advice: string];

/** Ключ = `cardKey(nameEn)`; u — пряма, r — перевернута. */
export type CanonTable = Record<string, { u: CanonFacet; r: CanonFacet }>;

export interface CanonText {
  core: string;
  psychology: string;
  advice: string;
}

export type CanonLang = "uk" | "ru" | "en";
