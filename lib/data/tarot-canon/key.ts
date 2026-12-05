/** "The Fool" → "the-fool", "Ace of Wands" → "ace-of-wands". */
export function cardKey(nameEn: string): string {
  return nameEn.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z-]/g, "");
}
