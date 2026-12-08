import { useMemo, useState } from "react";
import { factsBank } from "@/lib/banks/facts";
import { course, isRequired, chapterById } from "@/lib/course";
import { chapterHref, useRoute } from "@/lib/router";
import { useProgress } from "@/lib/store";
import { inlineHtml } from "@/lib/markdown";
import { hasAllWords, queryWords } from "@/lib/text-search";
import { caps } from "@/components/ui";

/** The key-facts box of every lesson on one page: a revision sheet for the last week, and a fast first pass
    for someone who already knows the material. */
export default function Reference() {
  const track = useProgress((p) => p.settings.track);
  // A search hit opens this page already filtered (#/reference?q=ssh 22). The fact may sit in a chapter outside the track, so nothing is hidden then.
  const asked = useRoute().query.get("q") ?? "";
  const [q, setQ] = useState(asked);
  const [onlyRequired, setOnlyRequired] = useState(!asked);
  const needle = q.trim().toLowerCase();
  const words = queryWords(needle);
  const chapters = useMemo(() => {
    const by = new Map<string, { id: string; title: string; number: number; part: string; items: string[] }>();
    for (const f of factsBank) {
      const c = by.get(f.chapterId) ?? { id: f.chapterId, title: f.chapterTitle, number: f.chapterNumber, part: f.part, items: [] };
      c.items.push(...f.items);
      by.set(f.chapterId, c);
    }
    return [...by.values()].sort((a, b) => a.number - b.number);
  }, []);
  const visible = chapters
    .filter((c) => { const full = chapterById.get(c.id); return !onlyRequired || !full || isRequired(full, track); })
    .map((c) => ({ ...c, items: needle && !c.title.toLowerCase().includes(needle) ? c.items.filter((i) => hasAllWords(i, words)) : c.items }))
    .filter((c) => c.items.length);
  const total = visible.reduce((n, c) => n + c.items.length, 0);
  return (
    <div className="page">
      <div className="page-head">
        <div className="eyebrow tone-accent">Key facts · {track === "v1" ? "200-301 v1.1" : "200-301 v2.0"} track</div>
        <h1 className="display wipe">The numbers you must know.</h1>
        <p className="lead">The key-facts box from every lesson, in course order. Use it as a revision sheet in the last week, or read it first if you already work with networks and want to find the gaps. Each chapter title opens its lesson.</p>
      </div>
      <div className="q-bar toolbar">
        <label className="field" style={{ minWidth: "min(320px, 100%)" }}><span className="sr-only" style={{ position: "absolute", left: -9999 }}>Filter the facts</span><input placeholder="Filter: a port, a timer, a command…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={onlyRequired} onChange={(e) => setOnlyRequired(e.target.checked)} /> Required for my track only</label>
        <span className="muted num">{total} facts · {visible.length} chapters</span>
        <button type="button" className="btn ghost sm" onClick={() => window.print()}>Print</button>
      </div>
      {visible.length === 0 && <p className="panel">Nothing matches “{q}”.</p>}
      {course.parts.map((part) => {
        const list = visible.filter((c) => c.part === part.id);
        if (!list.length) return null;
        return (
          <section key={part.id} className="part-block facts-part">
            <div className="part-head"><h2>{caps(part.title)}</h2><small>{part.blurb}</small></div>
            <div className="facts-grid">
              {list.map((c) => (
                <article key={c.id} className="facts-card">
                  <h3><span className="n">{String(c.number).padStart(2, "0")}</span><a href={chapterHref(c.id)}>{c.title}</a></h3>
                  <ul>{c.items.map((item, i) => <li key={i} dangerouslySetInnerHTML={{ __html: inlineHtml(item) }} />)}</ul>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
