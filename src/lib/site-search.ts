import { hasAllWords, queryWords, searchGlossary } from "./text-search";

/* The search palette's results. Kept apart from the palette so the matching can be tested with a
   small course: a query is its words in any order, and a command is found by the start of its
   words, which is also the abbreviation an IOS user types ("sh ip ro"). */

export interface SearchHit { label: string; sub: string; to: string; chapterId?: string }

interface SearchChapter {
  id: string; number: number; title: string; subtitle: string;
  sections: { id: string; title: string }[];
  commands: { answer: string; mode: string }[];
}

export interface SearchSource {
  terms: readonly { term: string; def: string }[];
  chapters: readonly SearchChapter[];
  /** The key-facts box of each lesson. Loaded when search opens; absent until then. */
  facts?: readonly { chapterTitle: string; items: readonly string[] }[];
  /** Exam topics, keyed "v2:1.4". */
  objectiveText: ReadonlyMap<string, string>;
  href: (...parts: string[]) => string;
}

/**
 * True when every query word starts some word of the command, in any order: "sh ip ro" and
 * "route ip" both find "show ip route". A hyphenated keyword also counts by its parts, so "config"
 * finds running-config. A word inside another word does not count: "mo" is not in "remove".
 */
export function commandHasWords(words: readonly string[], command: string): boolean {
  const parts = command.toLowerCase().split(/\s+/).flatMap((p) => (p.includes("-") ? [p, ...p.split("-")] : [p]));
  return words.every((w) => parts.some((p) => p.startsWith(w)));
}

export function searchSite(query: string, track: string, source: SearchSource, limit = 12): SearchHit[] {
  const words = queryWords(query);
  if (!words.length) return [];
  const q = words.join(" ");
  const has = (text: string) => hasAllWords(text, words);
  const { href } = source;
  const hits: SearchHit[] = [];
  const topics: SearchHit[] = [];
  // Definitions answer "what is X?" fastest, so up to three glossary terms lead the list, the closest first.
  for (const g of searchGlossary(source.terms, q).filter((g) => has(g.term)).slice(0, 3)) {
    hits.push({ label: g.term, sub: `Glossary · ${g.def.length > 120 ? g.def.slice(0, 117) + "…" : g.def}`, to: href("glossary", encodeURIComponent(g.term)) });
  }
  for (const c of source.chapters) {
    if (has(c.title + " " + c.subtitle) || c.id.includes(q)) hits.push({ label: `${String(c.number).padStart(2, "0")} · ${c.title}`, sub: c.subtitle, to: href("chapter", c.id) });
    for (const s of c.sections) if (s.id !== "intro" && has(s.title)) hits.push({ label: s.title, sub: `Section · ${c.title}`, to: href("chapter", c.id) + "#" + s.id, chapterId: c.id });
    for (const d of c.commands) if (commandHasWords(words, d.answer)) hits.push({ label: d.answer, sub: `Command at ${d.mode} · ${c.title}`, to: href("chapter", c.id, "drill") });
  }
  // Key facts hold the ports, timers and defaults that no title names. A hit opens the Key facts page filtered to the query.
  // The three shown are the ones where most query words stand as words of their own: "port 22" should
  // lead with the fact about TCP 22, not with one that says "supports" and "Chapter 22".
  const wordStarts = (text: string) => { const parts = text.toLowerCase().split(/[^a-z0-9.]+/); return words.filter((w) => parts.some((p) => p.startsWith(w))).length; };
  const facts: { plain: string; chapterTitle: string; score: number }[] = [];
  for (const f of source.facts ?? []) {
    for (const item of f.items) {
      if (!has(item)) continue;
      const plain = item.replace(/[`*_]/g, "");
      facts.push({ plain, chapterTitle: f.chapterTitle, score: wordStarts(plain) });
    }
  }
  for (const f of facts.map((f, i) => ({ f, i })).sort((a, b) => b.f.score - a.f.score || a.i - b.i).slice(0, 3)) {
    hits.push({ label: f.f.plain.length > 110 ? f.f.plain.slice(0, 107) + "…" : f.f.plain, sub: `Key fact · ${f.f.chapterTitle}`, to: href("reference") + "?q=" + encodeURIComponent(q) });
  }
  // Exam topics from the learner's own exam version: the other version numbers the same topics differently.
  for (const [tag, text] of source.objectiveText) {
    if (!tag.startsWith(track + ":")) continue;
    const id = tag.slice(track.length + 1);
    if (id.startsWith(q) || has(text)) topics.push({ label: `${id} — ${text}`, sub: "Exam topic · Blueprint map", to: href("blueprint") + "?topic=" + encodeURIComponent(id) });
  }
  // A query that is a topic number ("1.4") is asking for the topic, not for commands that happen to contain those digits.
  const numbered = q.length > 1 && q[0] >= "0" && q[0] <= "9" && q[1] === ".";
  return (numbered ? [...topics.slice(0, 4), ...hits] : [...hits, ...topics]).slice(0, limit);
}
