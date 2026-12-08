import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const NOW = 1_800_000_000_000;
const options = { a: 4, b: 4, c: 5 };
const optionCount = (id) => options[id];

function session(changes = {}) {
  return {
    v: 1, mode: "exam", scope: "", questionIds: ["a", "b", "c"],
    states: [{ order: [2, 0, 3, 1], picked: [3], revealed: false }, { order: [0, 1, 2, 3], picked: [], revealed: false }, { order: [4, 3, 2, 1, 0], picked: [0, 9], revealed: false }],
    cur: 1, deadline: NOW + 60_000, startedAt: NOW - 3_600_000, attemptId: "attempt-1", seenBefore: 2, savedAt: NOW - 5_000,
    ...changes,
  };
}

test("an exam in progress is picked up with its answers, place and end time", () => {
  const { parseSavedSession } = runtime().load("src/lib/practice-session.ts");
  const back = parseSavedSession(JSON.stringify(session()), NOW, optionCount);
  assert.equal(back.cur, 1);
  assert.equal(back.deadline, NOW + 60_000);
  assert.deepEqual([...back.states[0].picked], [3]);
  assert.deepEqual([...back.states[0].order], [2, 0, 3, 1]);
});

test("an exam whose time ran out, and an untimed session left for half a day, are not resumed", () => {
  const { parseSavedSession, UNTIMED_KEEP_MS } = runtime().load("src/lib/practice-session.ts");
  assert.equal(parseSavedSession(JSON.stringify(session({ deadline: NOW })), NOW, optionCount), null);
  const quick = { mode: "quick", deadline: 0 };
  assert.ok(parseSavedSession(JSON.stringify(session({ ...quick, savedAt: NOW - UNTIMED_KEEP_MS })), NOW, optionCount));
  assert.equal(parseSavedSession(JSON.stringify(session({ ...quick, savedAt: NOW - UNTIMED_KEEP_MS - 1 })), NOW, optionCount), null);
});

test("a session that no longer fits the question bank is refused whole", () => {
  const { parseSavedSession } = runtime().load("src/lib/practice-session.ts");
  const refuse = (changes, why) => assert.equal(parseSavedSession(JSON.stringify(session(changes)), NOW, optionCount), null, why);
  refuse({ questionIds: ["a", "b", "gone"] }, "a question was removed from the course");
  refuse({ questionIds: ["a", "a", "c"] }, "the same question twice");
  refuse({ states: session().states.slice(0, 2) }, "fewer answers than questions");
  refuse({ states: [{ order: [0, 1, 2], picked: [], revealed: false }, ...session().states.slice(1)] }, "a question gained an option since the save");
  refuse({ states: [{ order: [0, 1, 2, 2], picked: [], revealed: false }, ...session().states.slice(1)] }, "an option listed twice");
  refuse({ states: [{ order: [0, 1, 2, 7], picked: [], revealed: false }, ...session().states.slice(1)] }, "an option that does not exist");
  refuse({ cur: 3 }, "a place past the last question");
  refuse({ mode: "speedrun" }, "an unknown mode");
  refuse({ v: 2 }, "a later format");
  refuse({ attemptId: "" }, "no attempt id, so the result could be recorded twice");
});

test("text that is not a saved session is ignored", () => {
  const { parseSavedSession } = runtime().load("src/lib/practice-session.ts");
  for (const text of [null, "", "{", "null", "[]", "42", JSON.stringify({ v: 1 })]) assert.equal(parseSavedSession(text, NOW, optionCount), null);
});
