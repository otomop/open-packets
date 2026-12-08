import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const chapters = new Map([
  ["cabling", { id: "cabling", objectives: { v1: ["1.3"], v2: ["1.1"] } }],
  ["ospf", { id: "ospf", title: "OSPFv2", objectives: { v1: ["3.4"], v2: ["3.2"] } }],
  ["legacy", { id: "legacy", objectives: { v1: ["1.13"], v2: [] } }],
]);
const bank = [
  { id: "a", chapterId: "cabling", objectives: ["v1:1.3.a", "v2:1.1"], domainV1: "fundamentals", domainV2: "infra" },
  { id: "b", chapterId: "cabling", objectives: ["v2:1.10"], domainV1: "fundamentals", domainV2: "infra" },
  { id: "c", chapterId: "ospf", objectives: ["v1:3.4.b", "v2:3.2.a"], domainV1: "ip", domainV2: "routing" },
  { id: "d", chapterId: "legacy", objectives: ["v1:1.13.c"], domainV1: "fundamentals", domainV2: "none" },
  { id: "e", chapterId: "gone", objectives: ["v2:1.1"], domainV1: "fundamentals", domainV2: "infra" },
];

function load() {
  return runtime({
    "./course": {
      chapterById: chapters,
      domainsFor: (track) => (track === "v1" ? [{ id: "fundamentals" }, { id: "ip", title: "IP Connectivity" }] : [{ id: "infra" }, { id: "routing", title: "IP Routing" }]),
      // Required on v2: everything but the v1-only chapter.
      isRequired: (c, track) => track === "v1" || c.id !== "legacy",
      objectiveText: new Map([["v2:1.1", "cables"], ["v2:1.10", "tools"], ["v2:3.2", "ospf"], ["v2:3.2.a", "neighbours"], ["v1:1.3", "cables"], ["v1:3.4", "ospf"]]),
    },
  }).load("src/lib/practice-scope.ts");
}
const ids = (list) => Array.from(list, (q) => q.id);

test("a track's pool leaves out the other version's chapters and questions with no chapter", () => {
  const { trackPool } = load();
  assert.deepEqual(ids(trackPool(bank, "v2")), ["a", "b", "c"]);
  assert.deepEqual(ids(trackPool(bank, "v1")), ["a", "b", "c", "d"]);
});

test("a topic scope takes the topic and its sub-topics, and nothing that only starts with the same digits", () => {
  const { inScope, trackPool } = load();
  const pool = trackPool(bank, "v2");
  // 1.1 must not swallow 1.10.
  assert.deepEqual(ids(inScope(pool, "v2", "obj:1.1")), ["a"]);
  assert.deepEqual(ids(inScope(pool, "v2", "obj:3.2")), ["c"]);
  assert.deepEqual(ids(inScope(pool, "v2", "domain:infra")), ["a", "b"]);
  assert.deepEqual(ids(inScope(pool, "v2", "chapter:ospf")), ["c"]);
  assert.deepEqual(ids(inScope(pool, "v2", "")), ["a", "b", "c"]);
  // The same number means a different topic on the other blueprint.
  assert.deepEqual(ids(inScope(trackPool(bank, "v1"), "v1", "obj:1.3")), ["a"]);
});

test("only a scope the practice page offers is accepted from a link", () => {
  const { validScope, topicOf, practiceHref } = load();
  assert.equal(validScope("v2", "obj:1.1"), true);
  assert.equal(validScope("v2", "domain:routing"), true);
  assert.equal(validScope("v2", "chapter:ospf"), true);
  // Sub-topics are practised through their topic; the page's list has no entry for them.
  assert.equal(validScope("v2", "obj:3.2.a"), false);
  assert.equal(topicOf("3.2.a"), "3.2");
  assert.equal(topicOf("3.2"), "3.2");
  assert.equal(validScope("v2", "obj:9.9"), false);
  assert.equal(validScope("v2", "obj:1.3"), false, "a v1.1 topic number is not a v2.0 topic");
  assert.equal(validScope("v2", "domain:ip"), false);
  assert.equal(validScope("v2", "chapter:nowhere"), false);
  assert.equal(validScope("v2", ""), false);
  assert.equal(validScope("v2", "bogus"), false);
  assert.equal(practiceHref("obj:1.1"), "#/practice?scope=obj%3A1.1");
});

test("a question never attempted is not scored, except in an exam that was sat", () => {
  const { scoredIndexes } = load();
  const some = [true, false, true, false];
  // Checked as it goes: ending early keeps what was answered and leaves the rest unseen.
  assert.deepEqual(Array.from(scoredIndexes(false, some)), [0, 2]);
  // Exam and placement: every question counts, as on the exam.
  assert.deepEqual(Array.from(scoredIndexes(true, some)), [0, 1, 2, 3]);
  assert.deepEqual(Array.from(scoredIndexes(false, [true, true])), [0, 1]);
  // Opened and left without an answer: not a session, in either kind.
  assert.deepEqual(Array.from(scoredIndexes(false, [false, false])), []);
  assert.deepEqual(Array.from(scoredIndexes(true, [false, false])), []);
});

test("a past session is named in the reader's words", () => {
  const { sessionLabel } = load();
  assert.equal(sessionLabel("quick", ""), "Quick 10");
  assert.equal(sessionLabel("placement", ""), "Placement test");
  assert.equal(sessionLabel("focus", "obj:1.1"), "Focused 20 · exam topic 1.1");
  assert.equal(sessionLabel("focus", "chapter:ospf"), "Focused 20 · OSPFv2");
  assert.equal(sessionLabel("focus", "domain:routing"), "Focused 20 · IP Routing");
  assert.equal(sessionLabel("focus", "domain:ip"), "Focused 20 · IP Connectivity", "a session saved under the other exam version keeps its name");
  assert.equal(sessionLabel("focus", "chapter:removed"), "Focused 20 · removed");
  assert.equal(sessionLabel("later-mode", ""), "later-mode");
});
