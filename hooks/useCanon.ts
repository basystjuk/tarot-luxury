"use client";

import { useEffect, useState } from "react";
import { canonLang, loadCanon, type CanonLookup } from "@/lib/data/tarot-canon";

/** Значення карт мовою сторінки; null, доки тексти не завантажились. */
export function useCanon(language: string): CanonLookup | null {
  const lang = canonLang(language);
  const [entry, setEntry] = useState<{ lang: string; lookup: CanonLookup } | null>(null);

  useEffect(() => {
    let alive = true;
    loadCanon(lang)
      .then((lookup) => { if (alive) setEntry({ lang, lookup }); })
      .catch(() => { /* мережа: спробуємо при наступному відкритті */ });
    return () => { alive = false; };
  }, [lang]);

  return entry?.lang === lang ? entry.lookup : null;
}
