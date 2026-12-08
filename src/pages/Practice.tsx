import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { chapterById, domainsFor, isRequired, objectiveText } from "@/lib/course";
import { questionBank, questionById } from "@/lib/banks/questions";
import { chapterHref, href, useRoute } from "@/lib/router";
import { logActivity, recordPracticeAttempt, recordQuestionResult, updateChapter, useProgress } from "@/lib/store";
import { mistakeIds } from "@/lib/mastery";
import { pickExamMix } from "@/lib/exam-mix";
import { hasAnswer, isComplete, isCorrect, matchChoice, seriesOrder, withMatchChoice } from "@/lib/question";
import { clearSavedSession, readSavedSession, writeSavedSession } from "@/lib/practice-session";
import { inScope, scoredIndexes, sessionLabel, trackPool, validScope } from "@/lib/practice-scope";
import { inlineHtml } from "@/lib/markdown";
import { ExhibitView, LETTERS, Reveal, fmtDate, fmtMinutes, shuffle } from "@/components/ui";
import { JumpGrid, TabLayout, jumpToId } from "@/components/ChapterLayout";
import type { BankQuestion, ChapterSummary, Progress, Question } from "@/lib/types";

/* ---------- a single question ---------- */

export interface QState { order: number[]; picked: number[]; revealed: boolean }

export function newQState(q: Question): QState {
  return { order: seriesOrder(q.options) ?? shuffle(q.options.map((_, i) => i)), picked: [], revealed: false };
}

export function QuestionView({ q, state, onPick, onCheck, chapterLink, index, total, anchorId, blind }: { q: Question; state: QState; onPick: (picked: number[]) => void; onCheck?: () => void; anchorId?: string; chapterLink?: { id: string; title: string }; index?: number; total?: number; /** An exam or placement question: its topic number would be a hint, so it shows only with the answer. */ blind?: boolean }) {
  const multi = q.type === "multi";
  const match = q.type === "match";
  // The exam topic shown is the one from the learner's own blueprint; a question tagged only for the other version shows none.
  const track = useProgress((p) => p.settings.track);
  const objective = q.objectives.find((o) => o.startsWith(track + ":"));
  const checked = useRef(state.revealed);
  useEffect(() => { checked.current = state.revealed; }, [q.id, state.revealed]);
  const card = useRef<HTMLDivElement>(null);
  // The question whose result was just checked here, so only a fresh result is read out.
  const [announced, setAnnounced] = useState<string | null>(null);
  const pick = (i: number) => {
    if (state.revealed || match) return;
    onPick(multi ? (state.picked.includes(i) ? state.picked.filter((x) => x !== i) : [...state.picked, i]) : [i]);
  };
  const check = () => {
    if (!onCheck || checked.current || !isComplete(q, state.picked)) return;
    checked.current = true;
    onCheck();
    // The Check button disappears with the result. Focus goes to the card, where the keys still
    // work, instead of dropping to the top of the page.
    card.current?.focus({ preventScroll: true });
    setAnnounced(q.id);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector("dialog[open]")) return;
    const target = e.target as HTMLElement;
    if (target.isContentEditable || target.closest("input, textarea, select, [contenteditable=true]")) return;
    const n = Number(e.key);
    if (n >= 1 && n <= state.order.length && !state.revealed) { e.preventDefault(); pick(state.order[n - 1]); }
    if (e.key === "Enter" && !target.closest("button, a, [role=button]") && onCheck && !state.revealed) { e.preventDefault(); check(); }
  };
  const correct = state.revealed && isCorrect(q, state.picked);
  const answerLetters = q.answer.map((a) => LETTERS[state.order.indexOf(a)]).sort().join(", ");
  const verdict = !state.revealed || announced !== q.id ? "" : correct ? "Correct." : match ? "Not quite." : `Not quite. The answer is ${answerLetters}.`;
  return (
    <div className="q-card" id={anchorId} ref={card} tabIndex={0} onKeyDown={onKey}>
      <span role="status" style={{ position: "absolute", left: -9999 }}>{verdict}</span>
      <div className="q-bar">
        <span className="eyebrow">{index !== undefined && total ? `Question ${index + 1} of ${total} · ` : ""}{match ? "match each item" : multi ? `choose ${q.answer.length}` : "choose one"}{objective && (!blind || state.revealed) ? ` · exam topic ${objective.slice(objective.indexOf(":") + 1)}` : ""}</span>
        <span className="eyebrow">{"◆".repeat(q.difficulty || 1)}<span className="dim">{"◆".repeat(3 - (q.difficulty || 1))}</span></span>
      </div>
      <ExhibitView exhibit={q.exhibit} />
      <p className="q-prompt" dangerouslySetInnerHTML={{ __html: inlineHtml(q.prompt) }} />
      {match && (
        <div className="q-match">
          {(q.items ?? []).map((item, i) => {
            const choice = matchChoice(state.picked, i);
            const ok = choice === q.answer[i];
            return (
              <label key={i} className={`match-row ${state.revealed ? (ok ? "right" : "wrong") : choice >= 0 ? "sel" : ""}`}>
                <span className="match-item">{state.revealed && <b aria-hidden="true">{ok ? "✓" : "✗"}</b>}<span dangerouslySetInnerHTML={{ __html: inlineHtml(item) }} />{state.revealed && <span className="sr-only" style={{ position: "absolute", left: -9999 }}>{ok ? " (correct)" : " (incorrect)"}</span>}</span>
                <select value={choice} disabled={state.revealed} onChange={(e) => onPick(withMatchChoice(state.picked, i, Number(e.target.value)))}>
                  <option value={-1}>Choose…</option>
                  {state.order.map((oi) => <option key={oi} value={oi}>{q.options[oi]}</option>)}
                </select>
                {state.revealed && !ok && <span className="match-fix">Answer: {q.options[q.answer[i]]}</span>}
              </label>
            );
          })}
        </div>
      )}
      {!match && <div className="q-options">
        {state.order.map((oi, pos) => {
          const sel = state.picked.includes(oi);
          const isAns = q.answer.includes(oi);
          const cls = state.revealed ? (sel && isAns ? "right" : sel && !isAns ? "wrong" : !sel && isAns ? "missed" : "") : sel ? "sel" : "";
          return (
            <button key={oi} type="button" className={`opt ${cls}`} disabled={state.revealed} aria-pressed={sel} onClick={() => pick(oi)}>
              <span className="letter">{LETTERS[pos]}</span>
              <span dangerouslySetInnerHTML={{ __html: inlineHtml(q.options[oi]) }} />
            </button>
          );
        })}
      </div>}
      {!state.revealed && onCheck && <div><button type="button" className="btn" disabled={!isComplete(q, state.picked)} onClick={check}>Check answer</button></div>}
      {state.revealed && (
        <div className="explain">
          <b style={{ color: correct ? "var(--ok)" : "var(--bad)" }}>{correct ? "Correct." : state.picked.length ? "Not quite." : "Not answered."}{!match && <> <span className="dim" style={{ fontWeight: 400 }}>Answer: {answerLetters}</span></>}</b>
          <div className="md" dangerouslySetInnerHTML={{ __html: inlineHtml(q.explanation) }} />
          {q.whyWrong && !match && (
            <div className="why">
              {Object.entries(q.whyWrong).filter(([k]) => !q.answer.includes(Number(k))).map(([k, v]) => <span key={k}><b>{LETTERS[state.order.indexOf(Number(k))]}</b><span dangerouslySetInnerHTML={{ __html: inlineHtml(v) }} /></span>)}
            </div>
          )}
          {chapterLink && <a className="link" href={chapterHref(chapterLink.id)}>Review · {chapterLink.title} →</a>}
        </div>
      )}
    </div>
  );
}

/* ---------- chapter checkpoint ---------- */

export function Checkpoint({ chapter }: { chapter: ChapterSummary }) {
  return <CheckpointContent key={chapter.id} chapter={chapter} />;
}
function CheckpointContent({ chapter }: { chapter: ChapterSummary }) {
  const checkpoint = useProgress(p => p.chapters[chapter.id]?.checkpoint);
  const questions = useMemo(() => questionBank.filter(q => q.chapterId === chapter.id), [chapter.id]);
  const [states, setStates] = useState<QState[]>(() => questions.map(newQState));
  const [done, setDone] = useState(false);
  const answered = states.filter((s) => s.revealed).length;
  const score = states.filter((s, i) => s.revealed && isCorrect(questions[i], s.picked)).length;
  const finish = () => {
    setDone(true);
    updateChapter(chapter.id, { checkpoint: { date: new Date().toISOString(), score, total: questions.length } });
    logActivity(questions.length * 0.75);
  };
  // The score is recorded when the last answer is checked. It used to need a separate Save button,
  // so a learner who answered everything and moved on left no checkpoint behind.
  useEffect(() => { if (questions.length && answered === questions.length && !done) finish(); }, [answered]);
  if (!questions.length) return <div className="empty">No checkpoint questions yet.</div>;
  const passed = score / questions.length >= 0.8;
  return (
    <TabLayout
      nav={<JumpGrid label="Questions" count={questions.length} current={-1}
        stateOf={(i) => (states[i]?.revealed ? (isCorrect(questions[i], states[i].picked) ? "ok" : "bad") : states[i] && hasAnswer(questions[i], states[i].picked) ? "done" : undefined)}
        ariaLabel={(i) => `Question ${i + 1}`}
        onPick={(i) => jumpToId("q-" + questions[i].id)} />}
    >
    <div className="article">
      <div className="q-bar">
        <div><span className="eyebrow">Checkpoint</span><h2 className="display" style={{ marginTop: 6 }}>Can you explain the answer?</h2></div>
        <span className="muted">{answered} / {questions.length} answered · {score} correct{checkpoint ? ` · last ${checkpoint.score}/${checkpoint.total}` : ""}</span>
      </div>
      <p className="muted">Answer first, then read the reasoning — knowing why the alternatives are wrong matters as much as the answer. Results feed your mistakes pool and the blueprint map.</p>
      {questions.map((q, i) => (
        <QuestionView key={q.id} q={q} anchorId={"q-" + q.id} state={states[i]} index={i} total={questions.length}
          onPick={(picked) => setStates((s) => s.map((x, j) => (j === i ? { ...x, picked } : x)))}
          onCheck={() => { const ok = isCorrect(q, states[i].picked); recordQuestionResult(q.id, ok); setStates((s) => s.map((x, j) => (j === i ? { ...x, revealed: true } : x))); }} />
      ))}
      <div className="q-bar">
        <span role="status" className={done ? "" : "muted"}>{done
          ? <><b style={{ color: passed ? "var(--ok)" : "var(--bad)" }}>{score} of {questions.length} correct.</b> {passed ? "Saved. That is past the 80% this course asks for before you move on." : "Saved. This course asks for 80% before you move on: re-read what you missed, then try again."}</>
          : `${questions.length - answered} left to answer. The score is saved when all ${questions.length} are checked.`}</span>
        <button type="button" className="btn ghost" onClick={() => { setStates(questions.map(newQState)); setDone(false); }}>Try again</button>
      </div>
      <ChapterTickets chapter={chapter} />
    </div>
    </TabLayout>
  );
}

/** After the checkpoint: the chapter's own faults to diagnose, so the tickets are part of the chapter and not a separate page to remember. */
function ChapterTickets({ chapter }: { chapter: ChapterSummary }) {
  const solved = useProgress(p => p.tickets);
  if (!chapter.tickets.length) return null;
  const left = chapter.tickets.filter((t) => !solved[t.id]?.correct).length;
  return (
    <section className="part-block chapter-tickets" aria-labelledby="chapter-tickets-title">
      <div className="part-head"><h2 id="chapter-tickets-title">Then find the fault</h2><small>{left ? `${left} of ${chapter.tickets.length} still to solve` : `all ${chapter.tickets.length} solved`}</small></div>
      <p className="muted">A troubleshooting ticket gives you a fault report and the command output you would collect. These come from this chapter.</p>
      <div className="panel-list">
        {chapter.tickets.map((t) => { const s = solved[t.id]; return (
          <a key={t.id} href={href("tickets", t.id)} className="ticket-row pair"><span><b>{t.title}</b></span><span className={`pill ${s ? (s.correct ? "ok" : "") : "dim"}`}>{s ? (s.correct ? "solved" : "retry") : "new"}</span></a>
        ); })}
      </div>
    </section>
  );
}

/* ---------- practice sessions ---------- */

type Mode = "quick" | "focus" | "exam" | "mistakes" | "placement";
const UNGRADED_UNTIL_END: Mode[] = ["exam", "placement"];

function selectQuestions(p: Progress, mode: Mode, scope: string, n: number): BankQuestion[] {
  const track = p.settings.track;
  let pool = trackPool(questionBank, track);
  if (mode === "mistakes") {
    const m = mistakeIds(p);
    pool = pool.filter((q) => m.has(q.id));
  } else if (mode === "focus" && scope) {
    pool = inScope(pool, track, scope);
  }
  const rank = (q: BankQuestion) => {
    const st = p.questions[q.id];
    if (!st) return 0 + Math.random(); // unseen first
    if (!st.lastCorrect) return 1 + Math.random();
    return 2 + Math.min(1, (Date.now() - new Date(st.last).getTime()) / (30 * 86_400_000)) * -1 + Math.random() * 0.3; // older = sooner
  };
  const ranks = new Map(pool.map(q => [q.id, rank(q)]));
  const byRank = (a: BankQuestion, b: BankQuestion) => ranks.get(a.id)! - ranks.get(b.id)!;
  if (mode === "placement") {
    // One question per required chapter, in course order: enough to sort chapters into "study" and "check, then skim".
    const picked: BankQuestion[] = [];
    for (const c of chapterById.values()) {
      if (!isRequired(c, track)) continue;
      const best = pool.filter((q) => q.chapterId === c.id).sort(byRank)[0];
      if (best) picked.push(best);
    }
    return picked;
  }
  if (mode === "exam") {
    const domains = domainsFor(track);
    const total = n;
    const picked: BankQuestion[] = [];
    // Unseen questions first, then the ones last missed, then the rest; inside each, a harder mix than the bank's own (see exam-mix.ts).
    const tier = (q: BankQuestion) => { const st = p.questions[q.id]; return !st ? 0 : st.lastCorrect ? 2 : 1; };
    for (const d of domains) {
      const quota = Math.round((d.weight / 100) * total);
      const ranked = pool.filter((q) => (track === "v1" ? q.domainV1 : q.domainV2) === d.id).sort(byRank);
      picked.push(...pickExamMix(ranked, quota, tier));
    }
    return shuffle(picked);
  }
  return shuffle(pool.sort(byRank).slice(0, n));
}

export default function Practice() {
  const p = useProgress(p => p, (a, b) => a.settings.track === b.settings.track && a.questions === b.questions && a.attempts === b.attempts);
  const track = p.settings.track;
  const route = useRoute();
  const asked = route.query.get("mode");
  // A link can name what to practise (?scope=obj:1.4): the focused session opens with it chosen.
  const askedScope = route.query.get("scope") ?? "";
  const wanted = validScope(track, askedScope) ? askedScope : "";
  // A session left unfinished (a reload, a closed tab, a look at a lesson) is picked up where it stopped.
  const [saved] = useState(() => readSavedSession(Date.now(), (id) => questionById.get(id)?.options.length));
  const [mode, setMode] = useState<Mode>(saved ? saved.mode : wanted ? "focus" : asked === "placement" || asked === "exam" ? asked : "quick");
  const [scope, setScope] = useState<string>(saved?.scope ?? wanted);
  const [session, setSession] = useState<BankQuestion[] | null>(() => (saved ? saved.questionIds.map((id) => questionById.get(id)!) : null));
  const [states, setStates] = useState<QState[]>(saved?.states ?? []);
  const [cur, setCur] = useState(saved?.cur ?? 0);
  const [finished, setFinished] = useState(false);
  const [took, setTook] = useState(0); // seconds the finished session lasted
  const [skipped, setSkipped] = useState(0); // questions left unanswered when a check-as-you-go session ended early
  const [deadline, setDeadline] = useState(saved?.deadline ?? 0);
  const [left, setLeft] = useState(() => (saved?.deadline ? Math.max(0, Math.round((saved.deadline - Date.now()) / 1000)) : 0));
  const startedAt = useRef(saved?.startedAt ?? 0);
  const attemptId = useRef(saved?.attemptId ?? "");
  const finishing = useRef(false);
  const seenBefore = useRef(saved?.seenBefore ?? 0);
  useEffect(() => {
    if (!session || finished) { clearSavedSession(); return; }
    writeSavedSession({ v: 1, mode, scope, questionIds: session.map((q) => q.id), states, cur, deadline, startedAt: startedAt.current, attemptId: attemptId.current, seenBefore: seenBefore.current, savedAt: Date.now() });
  }, [session, states, cur, finished, deadline, mode, scope]);
  const mistakes = mistakeIds(p);
  const domains = domainsFor(track);
  const objectives = useMemo(() => [...objectiveText.entries()].filter(([k]) => k.startsWith(track + ":") && k.split(".").length === 2), [track]);
  useEffect(() => {
    if (session) document.querySelector<HTMLElement>(".q-card")?.focus({ preventScroll: true });
  }, [session, cur]);

  const start = (qs?: BankQuestion[], sessionMode: Mode = mode) => {
    const list = qs ?? selectQuestions(p, sessionMode, scope, sessionMode === "exam" ? 60 : sessionMode === "quick" ? 10 : 20);
    if (!list.length) return;
    setSession(list);
    setStates(list.map(newQState));
    setCur(0);
    setFinished(false);
    setTook(0);
    setSkipped(0);
    setMode(sessionMode);
    finishing.current = false;
    attemptId.current = crypto.randomUUID();
    seenBefore.current = list.filter((q) => p.questions[q.id]).length; // counted now: finishing the session marks every question seen
    startedAt.current = Date.now();
    setDeadline(sessionMode === "exam" ? Date.now() + 120 * 60_000 : 0);
    setLeft(120 * 60);
  };

  useEffect(() => {
    if (!deadline || finished) return;
    const t = setInterval(() => setLeft(Math.max(0, Math.round((deadline - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [deadline, finished]);
  useEffect(() => { if (deadline && left === 0 && session && !finished) finish(); }, [left]);

  const finish = () => {
    if (!session || finishing.current) return;
    // An exam scores every question. A session checked as it goes ends with the ones answered; the rest stay unseen.
    // One left with nothing answered is dropped, not saved as a row of wrong answers.
    const keep = scoredIndexes(UNGRADED_UNTIL_END.includes(mode), session.map((x, i) => hasAnswer(x, states[i].picked)));
    if (!keep.length) { setSession(null); return; }
    finishing.current = true;
    const scored = keep.map((i) => session[i]);
    const before = keep.map((i) => states[i]);
    const revealed = before.map((s) => ({ ...s, revealed: true }));
    setSession(scored);
    setSkipped(session.length - scored.length);
    setStates(revealed);
    setFinished(true);
    // The result summary sits above question 1, so finishing returns there.
    setCur(0);
    window.scrollTo({ top: 0 });
    let score = 0;
    const results: { questionId: string; correct: boolean }[] = [];
    scored.forEach((q, i) => { const ok = isCorrect(q, revealed[i].picked); if (ok) score++; if (!before[i].revealed) results.push({ questionId: q.id, correct: ok }); });
    const durationSec = Math.round((Date.now() - startedAt.current) / 1000);
    setTook(durationSec);
    recordPracticeAttempt({ id: attemptId.current, date: new Date().toISOString(), mode, scope, score, total: scored.length, questionIds: scored.map((q) => q.id), answers: Object.fromEntries(scored.map((q, i) => [q.id, revealed[i].picked])), durationSec }, results);
  };

  if (!session) {
    return (
      <div className="page">
        <div className="page-head"><div className="eyebrow tone-accent">Practice · {questionBank.length} questions</div><h1 className="display wipe">Find out what you know.</h1><p className="lead">Exhibit-based questions, shuffled options, and an explanation for every wrong answer. Unseen and missed questions are served first.</p></div>
        <div className="modes">
          {([["quick", "Quick 10", "Ten questions, check each as you go."], ["focus", "Focused 20", "Twenty from one chapter, domain or exam topic."], ["exam", "Exam simulation", `60 questions · 120 minutes · ${track === "v1" ? "v1.1" : "v2.0"} domain weights · no feedback until the end.`], ["mistakes", `Mistakes (${mistakes.size})`, "Questions you last got wrong, 20 at a time, until you beat them."], ["placement", "Placement test", "Already know some networking? One question per chapter, no feedback until the end, then a list of what to study and what to skim."]] as const).map(([m, t, d]) => (
            <button key={m} type="button" className={mode === m ? "on" : ""} onClick={() => setMode(m)}><b>{t}</b><small>{d}</small></button>
          ))}
        </div>
        {mode === "focus" && (
          <label className="field panel" style={{ maxWidth: 480 }}>Scope
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="">All required chapters</option>
              <optgroup label="Domains">{domains.map((d) => <option key={d.id} value={"domain:" + d.id}>{d.n} {d.title}</option>)}</optgroup>
              <optgroup label="Exam topics">{objectives.map(([k, t]) => <option key={k} value={"obj:" + k.slice(3)}>{k.slice(3)} {t}</option>)}</optgroup>
              <optgroup label="Chapters">{[...chapterById.values()].map((c) => <option key={c.id} value={"chapter:" + c.id}>{String(c.number).padStart(2, "0")} {c.title}</option>)}</optgroup>
            </select>
          </label>
        )}
        {mode === "mistakes" && !mistakes.size && <p className="muted small" role="status">Nothing waiting here. A question joins this list when you get it wrong, and leaves when you next get it right.</p>}
        <div><button type="button" className="btn" disabled={mode === "mistakes" && !mistakes.size} onClick={() => start()}>Start session →</button></div>
        {p.attempts.length > 0 && (
          <section className="part-block">
            <div className="part-head"><h2>Previous sessions</h2></div>
            <div className="review-list sessions panel-list">
              {p.attempts.slice(-12).reverse().map((a) => (
                <a key={a.id} href="#/practice" onClick={(e) => { e.preventDefault(); const qs = a.questionIds.map((id) => questionById.get(id)).filter(Boolean) as BankQuestion[]; if (!qs.length) return; setSession(qs); setStates(qs.map((q) => ({ order: q.options.map((_, i) => i), picked: a.answers[q.id] ?? [], revealed: true }))); setMode(a.mode as Mode); setScope(a.scope); finishing.current = true; setCur(0); setFinished(true); setDeadline(0); setTook(a.durationSec); setSkipped(0); }}>
                  <span className={`mark ${a.score / a.total >= 0.8 ? "ok" : "bad"}`}>{Math.round((a.score / a.total) * 100)}%</span>
                  <span>{fmtDate(a.date)} · {sessionLabel(a.mode, a.mode === "focus" ? a.scope : "")}</span>
                  <span className="dim num">{a.score} / {a.total}</span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const q = session[cur];
  const st = states[cur];
  const score = session.filter((x, i) => states[i].revealed && isCorrect(x, states[i].picked)).length;
  const answered = states.filter((s, i) => hasAnswer(session[i], s.picked)).length;
  const byDomain = finished ? domains.map((d) => { const idx = session.map((x, i) => [x, i] as const).filter(([x]) => (track === "v1" ? x.domainV1 : x.domainV2) === d.id); return { d, total: idx.length, ok: idx.filter(([x, i]) => isCorrect(x, states[i].picked)).length }; }).filter((r) => r.total) : [];
  const byChapter = finished ? [...session.reduce((m, x, i) => { const r = m.get(x.chapterId) ?? { id: x.chapterId, title: x.chapterTitle, total: 0, ok: 0 }; r.total++; if (isCorrect(x, states[i].picked)) r.ok++; return m.set(x.chapterId, r); }, new Map<string, { id: string; title: string; total: number; ok: number }>()).values()] : [];
  const revisit = byChapter.filter((r) => r.ok < r.total).sort((a, b) => (b.total - b.ok) - (a.total - a.ok));
  const solid = byChapter.filter((r) => r.ok === r.total);
  const pct = Math.round((score / session.length) * 100);
  // Shown until the learner answers or moves on, so landing in the middle of a session is not a surprise.
  const resumed = !!saved && !finished && cur === saved.cur && states === saved.states;
  // Asked before a session ends with questions open. Ending one with nothing answered loses nothing, so it is not asked.
  const mayEnd = (early: boolean) => {
    const open = session.length - answered;
    const those = `${open} question${open === 1 ? " is" : "s are"} unanswered`;
    if (!answered) return true;
    if (UNGRADED_UNTIL_END.includes(mode)) return open ? confirm(`${those} and will count as wrong. Finish anyway?`) : !early || confirm("End the session and see your result?");
    return !open || confirm(`${those} and will be left out of the result. Finish anyway?`);
  };
  return (
    <div className="page">
      <div className="q-bar toolbar">
        <button type="button" className="link" onClick={() => { if (finished) setSession(null); else if (mayEnd(true)) finish(); }}>{finished ? "← Practice" : "End session"}</button>
        <div className="dots">{session.map((x, i) => <button key={x.id} type="button" className={i === cur ? "cur" : finished ? (isCorrect(x, states[i].picked) ? "ok" : "bad") : hasAnswer(x, states[i].picked) ? "ans" : ""} aria-label={`Question ${i + 1}`} onClick={() => setCur(i)} />)}</div>
        {deadline > 0 && !finished && <span className={`timer${left < 600 ? " low" : ""}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>}
      </div>
      {resumed && <p className="muted small" role="status">Picked up where you left off: {answered} of {session.length} answered.{deadline > 0 ? " The exam clock kept running while you were away." : ""}</p>}
      {finished && cur === 0 && (
        <Reveal className="results-grid" stagger>
          <div><span className="eyebrow">Session result</span><div className="score num">{score}<span>/{session.length}</span></div><p className="muted">{pct}% · {sessionLabel(mode, mode === "focus" ? scope : "")}{took > 0 ? ` · ${took < 60 ? "under a minute" : fmtMinutes(Math.round(took / 60))}${mode === "exam" ? " of 2 h" : ""}` : ""}{skipped > 0 ? ` · ${skipped} not answered, left for another session` : ""}</p>{mode === "exam" && <p className="small" style={{ marginTop: 10 }}>{pct >= 85 ? "Above this course's readiness bar of 85% on questions you had not seen before." : pct >= 70 ? "Close. This course's readiness bar is 85% on questions you had not seen before; work through the chapters listed below, then sit another simulation." : "Not ready yet. Study the chapters listed below before another simulation."}{seenBefore.current > 0 ? ` You had answered ${seenBefore.current} of these ${session.length} questions before, so part of this score is memory.` : ""} Cisco does not publish its passing score.</p>}{mode === "placement" && <p className="small" style={{ marginTop: 10 }}>One question per chapter is a first sort, not a verdict. Study every chapter you missed. For a chapter you got right, pass its checkpoint before you skim it.</p>}</div>
          <div className="mastery-rows">{byDomain.map(({ d, total, ok }) => <Fragment key={d.id}><span>{d.title}</span><span className="val">{ok}/{total}</span><span className="bar"><i className={`tone-${d.id}`} style={{ width: `${(ok / total) * 100}%` }} /></span></Fragment>)}</div>
        </Reveal>
      )}
      {finished && cur === 0 && byChapter.length > 1 && (
        <div className="chapter-verdicts">
          {revisit.length > 0 && <div><span className="eyebrow">{mode === "placement" ? "Study these chapters" : "Chapters to revisit"}</span><ul>{revisit.map((r) => <li key={r.id}><a href={chapterHref(r.id)}>{r.title}</a><span className="num dim">{r.total - r.ok} missed{r.total > 1 ? ` of ${r.total}` : ""}</span></li>)}</ul></div>}
          {solid.length > 0 && <div><span className="eyebrow">{mode === "placement" ? "Check, then skim" : "All correct"}</span><ul>{solid.map((r) => <li key={r.id}><a href={chapterHref(r.id, mode === "placement" ? "check" : undefined)}>{r.title}</a><span className="num dim">{r.ok} / {r.total}</span></li>)}</ul></div>}
        </div>
      )}
      <QuestionView q={q} state={st} index={cur} total={session.length} blind={UNGRADED_UNTIL_END.includes(mode)} chapterLink={{ id: q.chapterId, title: q.chapterTitle }}
        onPick={(picked) => setStates((s) => s.map((x, i) => (i === cur ? { ...x, picked } : x)))}
        onCheck={UNGRADED_UNTIL_END.includes(mode) ? undefined : () => { recordQuestionResult(q.id, isCorrect(q, st.picked)); setStates((s) => s.map((x, i) => (i === cur ? { ...x, revealed: true } : x))); }} />
      <div className="q-bar toolbar">
        <button type="button" className="btn ghost" disabled={cur === 0} onClick={() => setCur(cur - 1)}>← Previous</button>
        <span className="muted num">{answered} / {session.length} answered{!finished && !UNGRADED_UNTIL_END.includes(mode) ? ` · ${score} correct` : ""}</span>
        {cur < session.length - 1 ? <button type="button" className="btn" onClick={() => setCur(cur + 1)}>Next →</button> : !finished ? <button type="button" className="btn accent" onClick={() => { if (mayEnd(false)) finish(); }}>Finish &amp; review</button> : <button type="button" className="btn" onClick={() => setSession(null)}>New session</button>}
      </div>
      {finished && (
        <div className="review-list panel-list">
          {session.map((x, i) => <a key={x.id} href="#" onClick={(e) => { e.preventDefault(); setCur(i); window.scrollTo({ top: 0 }); }}><span className={`mark ${isCorrect(x, states[i].picked) ? "ok" : "bad"}`}>{isCorrect(x, states[i].picked) ? "✓" : "✗"}</span><span>{x.prompt.slice(0, 90)}{x.prompt.length > 90 ? "…" : ""}</span><span className="dim">{x.chapterTitle}</span></a>)}
          {session.some((x, i) => !isCorrect(x, states[i].picked)) && <div style={{ paddingTop: 12, paddingBottom: 16 }}><button type="button" className="btn ghost sm" onClick={() => { const wrong = session.filter((x, i) => !isCorrect(x, states[i].picked)); start(wrong, "mistakes"); }}>Retry the {session.filter((x, i) => !isCorrect(x, states[i].picked)).length} you missed</button></div>}
        </div>
      )}
      <p className="muted small panel"><a href={href("blueprint")}>Blueprint map</a> shows mastery per exam topic from all your answers.</p>
    </div>
  );
}
