/* Filters for the glossary and the key-facts sheet. A query is its words, in any order:
   "vlan native" finds "Native VLAN", and "ssh 22" finds the fact that names both. */

export function queryWords(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function hasAllWords(text: string, words: readonly string[]): boolean {
  const t = text.toLowerCase();
  return words.every((w) => t.includes(w));
}

/**
 * Glossary entries that match a query, best first: the term itself or its abbreviation
 * ("stp" finds "Spanning Tree Protocol (STP)"), then terms that start with the query, terms that
 * contain it, terms that hold all its words, and last the entries that only mention it in the
 * definition. Entries of the same rank keep the order of the list.
 */
export function searchGlossary<T extends { term: string; def: string }>(list: readonly T[], query: string): T[] {
  const words = queryWords(query);
  if (!words.length) return [...list];
  const needle = words.join(" ");
  const rank = (g: T) => {
    const t = g.term.toLowerCase();
    if (t === needle || t.endsWith(`(${needle})`)) return 0;
    if (t.startsWith(needle)) return 1;
    if (t.includes(needle)) return 2;
    if (hasAllWords(t, words)) return 3;
    return 4;
  };
  return list
    .filter((g) => hasAllWords(g.term + " " + g.def, words))
    .map((g, i) => ({ g, r: rank(g), i }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.g);
}
