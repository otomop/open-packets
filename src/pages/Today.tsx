import { Fragment } from "react";
import { cardBank, chapterMinutes, chapters, course, questionBank, totals } from "@/lib/course";
import { inScope, practiceHref, topicOf, trackPool } from "@/lib/practice-scope";
import { chapterHref, href } from "@/lib/router";
import { useProgress } from "@/lib/store";
import { sectionProgress } from "@/lib/section-progress";
import { continueChapter, daysToExam, examDate, formatExamDate, minutesThisWeek, planSummary, requiredChapters, streak, trackLabel } from "@/lib/plan";
import { openExamDateDialog } from "@/components/ExamDate";
import { domainMastery } from "@/lib/mastery";
import { introducedToday, queueCounts } from "@/lib/srs";
import { studyDeckChapters } from "@/lib/study-deck";
import { ticketForToday } from "@/lib/ticket-list";
import { Bar, Reveal, Ring, caps, fmtMinutes } from "@/components/ui";

export default function Today() {
  const p = useProgress();
  const track = p.settings.track;
  const c = continueChapter(p);
  const cp = c ? p.chapters[c.id] : undefined;
  const { done: sectionsDone, total: sectionsTotal } = sectionProgress(c?.sections ?? [], cp?.sectionsDone);
  const required = requiredChapters(p);
  const done = required.filter((x) => p.chapters[x.id]?.completed).length;
  const pct = required.length ? Math.round((done / required.length) * 100) : 0;
  const date = examDate(p);
  const days = daysToExam(p);
  // The same deck and the same daily limit as the flashcard page, so this line promises what that page serves.
  const inStudyDeck = studyDeckChapters(p);
  const deck = cardBank.filter((k) => inStudyDeck(k.chapterId));
  const cards = queueCounts(deck, p.cards, p.settings.newCardsPerDay - introducedToday(p.cards));
  const cardsNow = cards.review + cards.fresh;
  const mastery = domainMastery(p, track);
  const weakest = mastery.filter((d) => d.weakest).sort((a, b) => a.score - b.score)[0];
  const weakTopic = weakest?.weakest ? topicOf(weakest.weakest.id) : "";
  // A focused session is twenty questions, or every question on the topic when there are fewer.
  const weakCount = weakTopic ? Math.min(20, inScope(trackPool(questionBank, track), track, "obj:" + weakTopic).length) : 0;
  // One fault to diagnose from a chapter whose checkpoint is taken or which is marked complete.
  const ticket = ticketForToday(chapters, (id) => !!(p.chapters[id]?.completed || p.chapters[id]?.checkpoint), (id) => !!p.tickets[id]?.correct);
  const plan = planSummary(p);
  const week = minutesThisWeek(p);
  const st = streak(p);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = p.settings.name ? `, ${p.settings.name}` : "";
  const lastAttempt = p.attempts[p.attempts.length - 1];
  // Nothing opened and nothing answered: a first visit, so offer the two ways in.
  const firstVisit = !Object.values(p.chapters).some((x) => x?.opened) && p.attempts.length === 0;
  const pace = plan.hoursPerWeekNeeded === null || plan.remainingMinutes === 0 ? "" : plan.hoursPerWeekNeeded === Infinity ? "not enough weeks left for a full pass, so focus on practice" : `${plan.hoursPerWeekNeeded} h/week needed`;

  return (
    <div className="page">
      <div className="hero-row">
        <div className="page-head">
          <div className="eyebrow tone-accent">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · {trackLabel(track)} track</div>
          <h1 className="display wipe">{c ? caps(c.title) : greet}</h1>
          <p className="lead">{greet}{name}. {c ? (cp?.opened ? `Pick up chapter ${String(c.number).padStart(2, "0")} — ${sectionsDone} of ${sectionsTotal} sections done.` : `Next up is chapter ${String(c.number).padStart(2, "0")}.`) : "Every chapter on your track is complete."}</p>
        </div>
        <div className="countdown">
          <span className="eyebrow">Days until your exam</span>
          {date && days !== null ? (
            <>
              <b className="num">{days < 0 ? "—" : days}</b>
              <span className="muted">{days < 0 ? "Your exam date has passed." : days === 0 ? "It's exam day. Good luck." : `${formatExamDate(date)} · ${trackLabel(track)}`}{days > 0 && pace ? ` · ${pace}` : ""}</span>
              <span className="countdown-actions"><button type="button" className="link" onClick={openExamDateDialog}>Change date</button><a className="link" href={href("plan")}>Study plan</a></span>
            </>
          ) : (
            <>
              <b className="num">—</b>
              <span className="muted">No exam date yet. Set one and the plan paces itself to it.</span>
              <span className="countdown-actions"><button type="button" className="link" onClick={openExamDateDialog}>Set your exam date →</button></span>
            </>
          )}
        </div>
      </div>
      <div className="rule draw" />
      {firstVisit && (
        <div className="grid-cards start-paths">
          <a className="cell lift" href={chapterHref("00-start-here")}>
            <span className="eyebrow">New to networking</span>
            <h2>Start at chapter 00 →</h2>
            <span className="muted">No experience needed. The course goes in order, from what a network is to a full enterprise build, with a Packet Tracer lab in almost every chapter.</span>
          </a>
          <a className="cell lift" href={href("practice") + "?mode=placement"}>
            <span className="eyebrow">Already work with networks</span>
            <h2>Take the placement test →</h2>
            <span className="muted">One question per chapter, about 45 minutes. You finish with two lists: chapters to study, and chapters to check and skim.</span>
          </a>
          <a className="cell lift" href={href("reference")}>
            <span className="eyebrow">Exam booked</span>
            <h2>Open the key facts →</h2>
            <span className="muted">Every timer, port, default and command the lessons mark as must-know, on one printable page. Then sit an exam simulation.</span>
          </a>
        </div>
      )}
      <Reveal className="today-grid" stagger>
        <div className="cell">
          <span className="eyebrow">01 · Continue</span>
          {c ? (
            <>
              <p style={{ fontSize: 17, lineHeight: 1.45 }}>{c.subtitle || c.summary}</p>
              <div className="progress-segs" aria-label={`${sectionsDone} of ${sectionsTotal} sections`}>{Array.from({ length: Math.max(1, sectionsTotal) }, (_, i) => <span key={i} className={i < sectionsDone ? "done" : ""} />)}</div>
              <span className="muted">{fmtMinutes(chapterMinutes(c))} · {sectionsTotal} sections · lab {c.lab ? fmtMinutes(c.minutes.lab) : "—"}</span>
              <div style={{ marginTop: "auto" }}><a className="btn" href={chapterHref(c.id)}>{cp?.opened ? "Resume reading" : "Start chapter"} →</a></div>
            </>
          ) : <p>All done. Head to practice and the blueprint map to shore up weak objectives.</p>}
        </div>
        <div className="cell">
          <span className="eyebrow">02 · Today</span>
          <div className="plan-list">
            {c && <a href={chapterHref(c.id)}><i className="dot" />Read {c.title}, §{sectionsDone + 1}+<span className="time">{fmtMinutes(Math.max(15, c.minutes.lesson - (sectionsDone / Math.max(1, sectionsTotal)) * c.minutes.lesson))}</span></a>}
            {/* Before the first chapter is opened the deck is empty: there is nothing to review and nothing "done". */}
            {deck.length > 0 && <a href={href("cards")}><i className="dot" style={{ background: "var(--d-infra)" }} />{cards.review && cards.fresh ? `Flashcards · ${cards.review} due, ${cards.fresh} new` : cards.review ? `Review ${cards.review} due card${cards.review === 1 ? "" : "s"}` : cards.fresh ? `Learn ${cards.fresh} new flashcard${cards.fresh === 1 ? "" : "s"}` : "Flashcards are done for today"}<span className="time">{cardsNow ? fmtMinutes(Math.max(5, Math.min(25, Math.round(cardsNow * 0.5)))) : "done"}</span></a>}
            {/* The weak topic's item opens practice on that topic, and says how many questions that is. */}
            {weakCount > 0
              ? <a href={practiceHref("obj:" + weakTopic)}><i className="dot" style={{ background: "var(--d-routing)" }} />{weakCount} question{weakCount === 1 ? "" : "s"} on exam topic {weakTopic}<span className="time">{fmtMinutes(Math.max(5, Math.round(weakCount * 1.5 / 5) * 5))}</span></a>
              : <a href={href("practice")}><i className="dot" style={{ background: "var(--d-routing)" }} />10 mixed questions<span className="time">15 min</span></a>}
            {c?.lab && cp?.opened && !cp.labDone && <a href={chapterHref(c.id, "lab")}><i className="dot" style={{ background: "var(--d-switching)" }} />Lab · {c.lab.title}<span className="time">{fmtMinutes(c.minutes.lab)}</span></a>}
            {ticket && <a href={href("tickets", ticket.id)}><i className="dot" style={{ background: "var(--d-security)" }} />Ticket · {ticket.title}<span className="time">10 min</span></a>}
          </div>
          <a className="link" href={href("plan")} style={{ marginTop: "auto" }}>Full study plan →</a>
        </div>
        <div className="cell">
          <span className="eyebrow">03 · Mastery</span>
          <div className="mastery-rows">
            {mastery.map((d) => (
              <Fragment key={d.id}>
                <span>{d.title.replace(" and Network", " &").replace("Network ", "")} <span className="dim">· {d.weight}%</span></span>
                <span className="val">{d.accuracy < 0 ? "—" : d.score}</span>
                <Bar value={d.score} tone={d.id} />
              </Fragment>
            ))}
          </div>
          <span className="muted" style={{ marginTop: "auto" }}>{weakest?.weakest ? <>Weakest: <b>{weakest.weakest.id}</b> {weakest.weakest.text}</> : "Answer questions to map your weak spots."} <a className="link" href={href("blueprint")}>Blueprint map →</a></span>
        </div>
        <div className="cell stat">
          <span className="eyebrow">04 · Path</span>
          <Ring value={pct} label={`${pct}%`} sub={`${done} / ${required.length}`} />
          <span className="muted">{fmtMinutes(week)} this week · {st}-day streak{lastAttempt ? ` · last quiz ${Math.round((lastAttempt.score / lastAttempt.total) * 100)}%` : ""}</span>
          <a className="link" href={href("chapters")} style={{ marginTop: "auto" }}>All chapters →</a>
        </div>
      </Reveal>
      <Reveal className="grid-cards" stagger>
        {[
          ["practice", "Practice", "Exam-style questions with exhibits; mistakes come back until you beat them."],
          ["subnetting", "Subnetting trainer", "Network, mask, wildcard, VLSM and IPv6 drills with a binary view."],
          ["drill", "Command drill", "Type the IOS command from the task. Everyday abbreviations accepted."],
          ["tickets", "Tickets", "Read the outputs, name the root cause, see the fix."],
        ].map(([to, t, d]) => (
          <a key={to} className="cell lift" href={href(to)} style={{ textDecoration: "none", gridColumn: "span 1" }}>
            <h2>{t}</h2><span className="muted">{d}</span>
          </a>
        ))}
      </Reveal>
      <p className="muted small panel">{chapters.length} chapters · {totals.questions} practice questions · {cardBank.length} flashcards · sources checked {new Date(course.sourceCheckedOn + "T00:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" })}. Progress is stored in this browser; export it from Settings.</p>
    </div>
  );
}
