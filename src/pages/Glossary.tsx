import { useEffect, useMemo, useState } from "react";
import glossary from "@/lib/glossary";
import { chapterById } from "@/lib/course";
import { chapterHref } from "@/lib/router";
import { searchGlossary } from "@/lib/text-search";

const letterOf = (term: string) => { const c = term.trim()[0]?.toUpperCase() ?? "#"; return c >= "A" && c <= "Z" ? c : "#"; };

export default function Glossary() {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const groups = useMemo(() => {
    // The term the reader typed comes first (or the term it abbreviates), then terms that start with it, terms that contain it, then definitions.
    const ordered = needle ? searchGlossary(glossary, needle) : glossary;
    const by = new Map<string, typeof glossary>();
    for (const g of ordered) { const k = needle ? "Matches" : letterOf(g.term); by.set(k, [...(by.get(k) ?? []), g]); }
    return [...by.entries()];
  }, [needle]);
  const letters = useMemo(() => [...new Set(glossary.map((g) => letterOf(g.term)))], []);
  const shown = groups.reduce((n, [, list]) => n + list.length, 0);
  // A search-palette link such as #/glossary/ospf opens with that term already filtered.
  useEffect(() => {
    const m = window.location.hash.match(/^#\/glossary\/(.+)$/);
    if (m) setQ(decodeURIComponent(m[1]));
  }, []);
  return (
    <div className="page">
      <div className="page-head">
        <div className="eyebrow tone-accent">Glossary · {glossary.length} terms</div>
        <h1 className="display wipe">Every term, in plain words.</h1>
        <p className="lead">The vocabulary of the CCNA, each term defined in a sentence or two and linked to the chapter that teaches it.</p>
      </div>
      <div className="q-bar toolbar glossary-bar">
        <label className="field" style={{ minWidth: "min(320px, 100%)" }}><span className="sr-only" style={{ position: "absolute", left: -9999 }}>Search the glossary</span><input placeholder="Search terms and definitions…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        {!needle && <nav className="glossary-letters" aria-label="Jump to a letter">{letters.map((l) => <a key={l} href={"#g-" + l} onClick={(e) => { e.preventDefault(); document.getElementById("g-" + l)?.scrollIntoView({ block: "start" }); }}>{l}</a>)}</nav>}
        {needle && <span className="muted num">{shown} of {glossary.length}</span>}
      </div>
      {shown === 0 && <p className="panel">No term matches “{q}”. Try a shorter word, or search the whole course with <kbd>/</kbd>.</p>}
      {groups.map(([letter, list]) => (
        <section key={letter} className={needle ? "glossary-group flat" : "glossary-group"} id={"g-" + letter} aria-label={needle ? "Matching terms" : undefined}>
          {!needle && <h2 className="glossary-letter">{letter}</h2>}
          <dl className="glossary-list">
            {list.map((g) => {
              const c = chapterById.get(g.chapter);
              return (
                <div key={g.term} className="glossary-item">
                  <dt>{g.term}</dt>
                  <dd>{g.def}{c && <a className="glossary-link" href={chapterHref(c.id)}>{String(c.number).padStart(2, "0")} · {c.title} →</a>}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
