import { chapterMinutes, chapters, course, isRequired } from "./course";
import { localDateKey } from "./store";
import type { ChapterSummary, Progress, Track } from "./types";

const DAY = 86_400_000;

export function daysUntil(dateIso: string, now = new Date()): number | null {
  if (!dateIso) return null;
  const d = new Date(dateIso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / DAY);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The learner's own target exam date (YYYY-MM-DD), or "" if they have not set one. */
export function examDate(p: Progress): string {
  const d = p.settings.examDate;
  return d && DATE_RE.test(d) && daysUntil(d) !== null ? d : "";
}

/** Days until the learner's exam, or null when no date is set. Negative once the date has passed. */
export function daysToExam(p: Progress, now = new Date()): number | null {
  const d = examDate(p);
  return d ? daysUntil(d, now) : null;
}

/** The exam version a given sitting date falls under: v1.1 up to its last test day, v2.0 after. */
export function trackForDate(dateIso: string): Track {
  return dateIso <= course.exam.v1.lastTestDate ? "v1" : "v2";
}

/** Settings patch for a new exam date. A valid date also selects the only exam version you can sit on that day. */
export function examDatePatch(dateIso: string): Partial<Progress["settings"]> {
  if (!dateIso || !DATE_RE.test(dateIso)) return { examDate: "", onboarded: true };
  return { examDate: dateIso, track: trackForDate(dateIso), onboarded: true };
}

export function formatExamDate(dateIso: string, style: "long" | "short" = "long"): string {
  const d = new Date(dateIso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, style === "long" ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" });
}

export function requiredChapters(p: Progress): ChapterSummary[] {
  return chapters.filter((c) => isRequired(c, p.settings.track));
}

export function remainingChapters(p: Progress): ChapterSummary[] {
  return requiredChapters(p).filter((c) => !p.chapters[c.id]?.completed);
}

export interface PlanSummary {
  remaining: ChapterSummary[];
  remainingMinutes: number;
  weeksAtPace: number;
  weeksAvailable: number | null;
  hoursPerWeekNeeded: number | null;
  onTrack: boolean | null;
  reviewWeeks: number;
  /** One entry per week. `minutes` is the study time that falls in the week; `spans` marks a chapter that continues into another week. */
  schedule: { week: number; chapters: ChapterSummary[]; minutes: number; spans: Record<string, { part: number; of: number; minutes: number }> }[];
}

/**
 * Lay chapters out along a time line at `perWeek` minutes a week. Each week lists the chapters
 * studied in it, and a chapter that crosses into the next week is listed in both as a part.
 *
 * The weeks then add up to the pace: the list is never longer than total time divided by weekly
 * time, rounded up. Filling each week with whole chapters up to the limit left every week short,
 * so the list ran several weeks past the count the plan promised.
 */
export function weekSchedule(chapters: ChapterSummary[], perWeek: number, minutesOf: (c: ChapterSummary) => number = chapterMinutes): PlanSummary["schedule"] {
  const weeks: PlanSummary["schedule"] = [];
  let start = 0;
  for (const c of chapters) {
    const m = Math.max(1, minutesOf(c));
    const end = start + m;
    let parts: { w: number; minutes: number }[] = [];
    for (let w = Math.floor(start / perWeek); w * perWeek < end; w++) parts.push({ w, minutes: Math.min(end, (w + 1) * perWeek) - Math.max(start, w * perWeek) });
    // A few minutes left over at either end are not worth a line of their own: they join the neighbouring part.
    const worthALine = Math.max(30, Math.min(m, perWeek) / 4);
    while (parts.length > 1 && parts[0].minutes < worthALine && parts[0].minutes <= parts[parts.length - 1].minutes) { parts[1].minutes += parts[0].minutes; parts = parts.slice(1); }
    while (parts.length > 1 && parts[parts.length - 1].minutes < worthALine) { parts[parts.length - 2].minutes += parts[parts.length - 1].minutes; parts = parts.slice(0, -1); }
    while (parts.length > 1 && parts[0].minutes < worthALine) { parts[1].minutes += parts[0].minutes; parts = parts.slice(1); }
    parts.forEach((part, i) => {
      const week = (weeks[part.w] ??= { week: part.w + 1, chapters: [], minutes: 0, spans: {} });
      week.chapters.push(c);
      week.minutes += part.minutes;
      if (parts.length > 1) week.spans[c.id] = { part: i + 1, of: parts.length, minutes: part.minutes };
    });
    start = end;
  }
  return weeks;
}

/** Study plan: schedule remaining chapters into weeks at the configured pace, reserving review time before the exam. */
export function planSummary(p: Progress, now = new Date()): PlanSummary {
  const remaining = remainingChapters(p);
  const remainingMinutes = remaining.reduce((n, c) => n + chapterMinutes(c), 0);
  const perWeek = Math.max(1, p.settings.hoursPerWeek) * 60;
  const days = daysToExam(p, now);
  const weeksAvailable = days === null ? null : Math.max(0, Math.floor(days / 7));
  const reviewWeeks = weeksAvailable === null ? 2 : Math.min(3, Math.max(1, Math.round(weeksAvailable * 0.2)));
  const studyWeeks = weeksAvailable === null ? null : Math.max(0, weeksAvailable - reviewWeeks);
  const hoursPerWeekNeeded =
    studyWeeks === null || (days !== null && days < 0) ? null : remainingMinutes === 0 ? 0 : studyWeeks === 0 ? Infinity : Math.round((remainingMinutes / 60 / studyWeeks) * 10) / 10;
  const onTrack = hoursPerWeekNeeded === null ? null : hoursPerWeekNeeded <= p.settings.hoursPerWeek;
  const schedule = weekSchedule(remaining, perWeek);
  // The count shown is the length of the list below it. It is at most the total time divided by the weekly time, rounded up.
  const weeksAtPace = schedule.length;
  return { remaining, remainingMinutes, weeksAtPace, weeksAvailable, hoursPerWeekNeeded, onTrack, reviewWeeks, schedule };
}

/** First day of plan week n (1-based). The plan starts today: week 1 is today and the six days after it. */
export function weekStart(week: number, now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 * (week - 1));
}

/**
 * Where the exam falls in the week list, so the list can show it. `reviewFrom` is the plan week
 * review time starts in, `examAfter` the last whole week before the exam, and `spare` the weeks
 * left between the last chapter and review. Null without an exam date still ahead.
 */
export function planMilestones(plan: Pick<PlanSummary, "weeksAvailable" | "hoursPerWeekNeeded" | "reviewWeeks" | "schedule">): { reviewFrom: number; examAfter: number; spare: number } | null {
  if (plan.weeksAvailable === null || plan.hoursPerWeekNeeded === null) return null;
  const studyWeeks = Math.max(0, plan.weeksAvailable - plan.reviewWeeks);
  return { reviewFrom: studyWeeks + 1, examAfter: plan.weeksAvailable, spare: Math.max(0, studyWeeks - plan.schedule.length) };
}

/** Consecutive days (ending today or yesterday) with any recorded activity. */
export function streak(p: Progress, now = new Date()): number {
  const has = (d: Date) => (p.activity[localDateKey(d)] ?? 0) > 0;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let n = 0;
  if (!has(d)) d.setDate(d.getDate() - 1);
  while (has(d)) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function minutesThisWeek(p: Progress, now = new Date()): number {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    total += p.activity[localDateKey(d)] ?? 0;
  }
  return Math.round(total);
}

/** The chapter to continue: most recently opened incomplete required chapter, else first incomplete. */
export function continueChapter(p: Progress): ChapterSummary | undefined {
  const required = requiredChapters(p);
  const opened = required
    .filter((c) => !p.chapters[c.id]?.completed && p.chapters[c.id]?.opened)
    .sort((a, b) => (p.chapters[b.id]!.opened! > p.chapters[a.id]!.opened! ? 1 : -1));
  return opened[0] ?? required.find((c) => !p.chapters[c.id]?.completed) ?? required[0];
}

export function trackLabel(t: Track): string {
  return t === "v1" ? "200-301 v1.1" : "200-301 v2.0";
}
