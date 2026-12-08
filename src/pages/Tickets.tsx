import { useEffect, useRef, useState } from "react";
import { ticketBank } from "@/lib/banks/tickets";
import { chapterById, course, isRequired } from "@/lib/course";
import { nextTicketId, ticketShown, type TicketFilter } from "@/lib/ticket-list";
import { chapterHref, href } from "@/lib/router";
import { logActivity, update, useProgress } from "@/lib/store";
import Markdown, { CodeBlock } from "@/components/Markdown";
import { Inline, LETTERS, shuffle } from "@/components/ui";

export default function Tickets({ id }: { id?: string }) {
  const p = useProgress();
  const track = p.settings.track;
  const t = id ? ticketBank.find((x) => x.id === id) : undefined;
  const [order, setOrder] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [filter, setFilter] = useState<TicketFilter>("all");
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { if (t) { setOrder(shuffle(t.options.map((_, i) => i))); setPicked(null); setRevealed(false); } }, [t?.id]);
  if (!t) {
    // Topic numbers come from the learner's own exam version; the other version numbers the same topics differently.
    const topics = (objectives: string[]) => { const own = objectives.filter((o) => o.startsWith(track + ":")).map((o) => o.slice(track.length + 1)); return own.length ? `exam topic${own.length > 1 ? "s" : ""} ${own.join(", ")}` : ""; };
    const solved = ticketBank.filter((x) => p.tickets[x.id]?.correct).length;
    return (
      <div className="page">
        <div className="page-head"><div className="eyebrow tone-accent">Troubleshooting tickets · {solved ? `${solved} of ${ticketBank.length} solved` : ticketBank.length}</div><h1 className="display wipe">Read the evidence. Name the cause.</h1><p className="lead">Each ticket gives you a fault report and the command output you would collect. Name the root cause, then compare your reasoning and repair with the worked answer.</p></div>
        {id && <p className="muted small" role="status">No ticket has that address; it may have been renamed. Here is the full list.</p>}
        <div className="q-bar toolbar">
          <div className="seg" role="group" aria-label="Show tickets">
            {([["all", `All · ${ticketBank.length}`], ["todo", `To do · ${ticketBank.length - solved}`], ["solved", `Solved · ${solved}`]] as const).map(([f, label]) => <button key={f} type="button" className={filter === f ? "on" : ""} aria-pressed={filter === f} onClick={() => setFilter(f)}>{label}</button>)}
          </div>
        </div>
        {course.parts.map((part) => {
          const list = ticketBank.filter((x) => chapterById.get(x.chapterId)?.part === part.id && ticketShown(filter, !!p.tickets[x.id]?.correct));
          if (!list.length) return null;
          return (
            <section key={part.id} className="part-block">
              <div className="part-head"><h2>{part.title}</h2><small>{list.length} ticket{list.length === 1 ? "" : "s"}</small></div>
              <div className="panel-list">
                {list.map((x) => { const s = p.tickets[x.id]; const c = chapterById.get(x.chapterId); const optional = !!c && !isRequired(c, track); return (
                  <a key={x.id} href={href("tickets", x.id)} className="ticket-row"><span><b>{x.title}</b><small>{[x.chapterTitle, topics(x.objectives), optional ? `optional for ${track === "v1" ? "v1.1" : "v2.0"}` : ""].filter(Boolean).join(" · ")}</small></span><span className="muted">{x.exhibits.length} exhibit{x.exhibits.length === 1 ? "" : "s"}</span><span className={`pill ${s ? (s.correct ? "ok" : "") : "dim"}`}>{s ? (s.correct ? "solved" : "retry") : "new"}</span></a>
                ); })}
              </div>
            </section>
          );
        })}
        {filter === "solved" && !solved && <div className="empty">No ticket solved yet. A ticket counts as solved once you name its root cause.</div>}
        {filter === "todo" && solved === ticketBank.length && <div className="empty">Every ticket is solved. Open any of them under All to work it again.</div>}
      </div>
    );
  }
  const solve = () => {
    if (picked === null) return;
    const ok = t.answer.includes(picked);
    setRevealed(true);
    // The Diagnose button disappears with the answer; keep focus beside the worked answer.
    card.current?.focus({ preventScroll: true });
    update((d) => { d.tickets = { ...d.tickets, [t.id]: { correct: ok, date: new Date().toISOString() } }; });
    logActivity(4);
  };
  const idx = ticketBank.indexOf(t);
  // After a ticket comes the next one still to solve, not one already done.
  const nextId = nextTicketId(ticketBank.map((x) => x.id), t.id, (x) => !!p.tickets[x]?.correct);
  return (
    <div className="page">
      <a className="link" href={href("tickets")}>← All tickets</a>
      <div className="ticket">
        <div><div className="eyebrow tone-accent">Ticket {idx + 1} · {t.chapterTitle}</div><h1 className="display as-written wipe" style={{ fontSize: "clamp(36px,5vw,64px)", marginTop: 6 }}>{t.title}</h1></div>
        <div className="md"><Markdown text={t.scenario} /></div>
        <div className="exhibits">{t.exhibits.map((e, i) => <CodeBlock key={i} lang="output" kind="exhibit" title={e.title} text={e.text} />)}</div>
        <div className="q-card" ref={card} tabIndex={-1}>
          <span role="status" style={{ position: "absolute", left: -9999 }}>{!revealed ? "" : t.answer.includes(picked!) ? "Root cause identified." : "That is not the root cause."}</span>
          <p className="q-prompt"><Inline text={t.question} /></p>
          <div className="q-options">
            {order.map((oi, pos) => {
              const isAns = t.answer.includes(oi);
              const cls = revealed ? (picked === oi && isAns ? "right" : picked === oi ? "wrong" : isAns ? "missed" : "") : picked === oi ? "sel" : "";
              return <button key={oi} type="button" className={`opt ${cls}`} disabled={revealed} aria-pressed={picked === oi} onClick={() => setPicked(oi)}><span className="letter">{LETTERS[pos]}</span><Inline text={t.options[oi]} /></button>;
            })}
          </div>
          {!revealed ? <div><button type="button" className="btn" disabled={picked === null} onClick={solve}>Diagnose</button></div> : (
            <div className="explain">
              <b style={{ color: t.answer.includes(picked!) ? "var(--ok)" : "var(--bad)" }}>{t.answer.includes(picked!) ? "Root cause identified." : "That is not the root cause."}</b>
              <div className="md"><Markdown text={t.explanation} /></div>
              {t.fix && <><div className="eyebrow">The fix</div><Markdown text={t.fix} /></>}
              <div className="q-bar"><a className="link" href={chapterHref(t.chapterId)}>Review · {t.chapterTitle} →</a>{nextId && <a className="btn ghost sm" href={href("tickets", nextId)}>Next ticket →</a>}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
