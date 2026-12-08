import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const chapter = (id, m) => ({ id, m, number: 1, title: id });
const minutesOf = (c) => c.m;

function load(chapters = [], settings = {}) {
  const rt = runtime({
    "./course": { chapterMinutes: minutesOf, chapters, course: { exam: { v1: { lastTestDate: "2027-02-02" } } }, isRequired: () => true },
    "./store": { localDateKey: () => "2026-12-07" },
  });
  const plan = rt.load("src/lib/plan.ts");
  const progress = { settings: { track: "v2", examDate: "", hoursPerWeek: 6, ...settings }, chapters: {} };
  return { ...plan, progress };
}

test("the week list is as long as the pace says, not longer", () => {
  const { weekSchedule } = load();
  // 43 chapters of about two and a half hours at 6 hours a week: whole chapters packed under the
  // limit used to take 23 weeks for 20 weeks of work.
  const chapters = Array.from({ length: 43 }, (_, i) => chapter("c" + i, 130 + ((i * 37) % 60)));
  const total = chapters.reduce((n, c) => n + c.m, 0);
  const weeks = weekSchedule(chapters, 360, minutesOf);
  assert.ok(weeks.length <= Math.ceil(total / 360), `${weeks.length} weeks for ${total} minutes`);
  assert.ok(weeks.length >= Math.ceil(total / 360) - 1);
  assert.deepEqual(Array.from(weeks, (w) => w.week), Array.from(weeks, (_, i) => i + 1));
  // Every chapter is listed, in course order; one that crosses a week boundary is listed in both weeks.
  const listed = Array.from(weeks).flatMap((w) => Array.from(w.chapters, (c) => c.id));
  assert.deepEqual(listed.filter((id, i) => id !== listed[i - 1]), chapters.map((c) => c.id));
  assert.ok(listed.length > chapters.length);
  assert.equal(weeks.reduce((n, w) => n + w.minutes, 0), total);
  // No week is far from the pace: at most half a chapter either way.
  for (const w of weeks.slice(0, -1)) assert.ok(Math.abs(w.minutes - 360) <= 95, `week ${w.week} has ${w.minutes} minutes`);
});

test("a chapter longer than a week takes several weeks and says which part each is", () => {
  const { weekSchedule } = load();
  const weeks = weekSchedule([chapter("short", 60), chapter("capstone", 470), chapter("after", 60)], 120, minutesOf);
  const parts = Array.from(weeks).filter((w) => w.spans.capstone).map((w) => ({ ...w.spans.capstone }));
  assert.ok(parts.length >= 3);
  assert.deepEqual(parts.map((p) => p.part), parts.map((_, i) => i + 1));
  assert.ok(parts.every((p) => p.of === parts.length));
  assert.equal(weeks.length, Math.ceil(590 / 120));
  assert.equal(weeks[0].spans.short, undefined);
});

test("any mix of chapter lengths and weekly hours gives a list with no empty week, in course order", () => {
  const { weekSchedule } = load();
  let seed = 7;
  const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let run = 0; run < 400; run++) {
    const chapters = Array.from({ length: 1 + random(50) }, (_, i) => chapter("c" + i, 5 + random(run % 3 === 0 ? 900 : 240)));
    const perWeek = 60 * (1 + random(run % 2 === 0 ? 8 : 60));
    const total = chapters.reduce((n, c) => n + c.m, 0);
    const weeks = weekSchedule(chapters, perWeek, minutesOf);
    assert.ok(weeks.length <= Math.ceil(total / perWeek), `run ${run}: ${weeks.length} weeks for ${total} minutes at ${perWeek}`);
    for (let i = 0; i < weeks.length; i++) assert.ok(weeks[i] && weeks[i].chapters.length > 0, `run ${run}: week ${i + 1} is empty`);
    const firstWeek = chapters.map((c) => weeks.findIndex((w) => w.chapters.includes(c)));
    assert.ok(firstWeek.every((w, i) => w >= 0 && (i === 0 || w >= firstWeek[i - 1])), `run ${run}: chapters out of order`);
  }
});

test("a plan that is on track has a week list that fits before the review weeks", () => {
  const chapters = Array.from({ length: 43 }, (_, i) => chapter("c" + i, 165));
  // 118 hours of work, 23 weeks to the exam, 3 of them for review: 5.9 h/week needed at 6 h/week.
  const { planSummary, progress } = load(chapters, { examDate: "2027-05-17", hoursPerWeek: 6 });
  const plan = planSummary(progress, new Date(2026, 11, 7));
  assert.equal(plan.weeksAvailable, 23);
  assert.equal(plan.reviewWeeks, 3);
  assert.equal(plan.onTrack, true);
  assert.ok(plan.schedule.length <= plan.weeksAvailable - plan.reviewWeeks, `${plan.schedule.length} weeks listed, ${plan.weeksAvailable - plan.reviewWeeks} available`);
  assert.equal(plan.weeksAtPace, plan.schedule.length);
});

test("the week list knows where review and the exam fall in it", () => {
  const chapters = Array.from({ length: 43 }, (_, i) => chapter("c" + i, 165));
  const now = new Date(2026, 11, 7);
  const at = (examDate, hoursPerWeek = 6) => {
    const { planSummary, planMilestones, progress } = load(chapters, { examDate, hoursPerWeek });
    const plan = planSummary(progress, now);
    return { plan, marks: planMilestones(plan) };
  };
  // On pace: 20 weeks of chapters, 3 for review, 23 available. Review starts in week 21, nothing to spare.
  const fits = at("2027-05-17");
  assert.deepEqual({ ...fits.marks }, { reviewFrom: 21, examAfter: 23, spare: 0 });
  // A far date leaves spare weeks between the last chapter and review.
  const far = at("2027-09-01");
  assert.equal(far.marks.examAfter, far.plan.weeksAvailable);
  assert.equal(far.marks.spare, far.plan.weeksAvailable - far.plan.reviewWeeks - far.plan.schedule.length);
  assert.ok(far.marks.spare > 10);
  // Behind: both marks land inside the list, review first.
  const late = at("2027-03-15");
  assert.deepEqual({ ...late.marks }, { reviewFrom: 12, examAfter: 14, spare: 0 });
  assert.ok(late.plan.schedule.length > late.marks.examAfter);
  // An exam this week: no review mark before the exam one.
  const soon = at("2026-12-10");
  assert.deepEqual({ ...soon.marks }, { reviewFrom: 1, examAfter: 0, spare: 0 });
  // No date, or a date that has passed: nothing to mark.
  assert.equal(at("").marks, null);
  assert.equal(at("2026-12-01").marks, null);
});

test("plan week 1 starts today and each week starts seven days after the last", () => {
  const { weekStart } = load();
  const now = new Date(2026, 11, 7, 15, 30);
  const key = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  assert.equal(key(weekStart(1, now)), "2026-12-7");
  assert.equal(key(weekStart(2, now)), "2026-12-14");
  // Across a year end.
  assert.equal(key(weekStart(5, now)), "2027-1-4");
});
