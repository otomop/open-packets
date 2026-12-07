import test from "node:test";
import assert from "node:assert/strict";
import { runtime, plain } from "./runtime.mjs";

const { examTargets, pickExamMix } = runtime().load("src/lib/exam-mix.ts");

/** `spec` is a string of difficulty digits in serving order; ids are `<prefix><index>`. */
const bank = (spec, prefix = "q") => [...spec].map((d, i) => ({ id: `${prefix}${i}`, difficulty: Number(d) }));
const levels = (qs) => [1, 2, 3].map((d) => qs.filter((q) => q.difficulty === d).length);
const allUnseen = () => 0;

test("targets are one easy and one hard question in five, and always add up to the quota", () => {
  assert.deepEqual(plain(examTargets(15)), [3, 9, 3]);
  assert.deepEqual(plain(examTargets(12)), [2, 8, 2]);
  assert.deepEqual(plain(examTargets(9)), [2, 5, 2]);
  assert.deepEqual(plain(examTargets(6)), [1, 4, 1]);
  assert.deepEqual(plain(examTargets(0)), [0, 0, 0]);
  for (let quota = 0; quota <= 60; quota++) {
    const [easy, standard, hard] = examTargets(quota);
    assert.equal(easy + standard + hard, quota);
    assert.ok(easy >= 0 && standard >= 0 && hard >= 0);
  }
});

test("a domain with enough unseen questions of every level gets the target mix in serving order", () => {
  const ranked = bank("111111222222222222333333");
  const picked = pickExamMix(ranked, 15, allUnseen);
  assert.deepEqual(levels(picked), [3, 9, 3]);
  assert.deepEqual(plain(picked.map((q) => q.id)), ["q0", "q1", "q2", "q6", "q7", "q8", "q9", "q10", "q11", "q12", "q13", "q14", "q18", "q19", "q20"]);
});

test("a level that runs short is made up from the same tier, soonest first", () => {
  const ranked = bank("1212121212123");
  const picked = pickExamMix(ranked, 10, allUnseen);
  assert.equal(picked.length, 10);
  assert.deepEqual(levels(picked), [3, 6, 1]);
  assert.ok(picked.some((q) => q.id === "q12"), "the only hard question is taken");
});

test("no seen question is served while an unseen one is left, whatever its level", () => {
  const unseen = bank("1111111111", "new");
  const seen = bank("3333322222", "old");
  const tier = (q) => (q.id.startsWith("new") ? 0 : 1);
  const picked = pickExamMix([...unseen, ...seen], 10, tier);
  assert.deepEqual(plain(picked.map((q) => q.id)), unseen.map((q) => q.id));
});

test("when the unseen questions run out, the rest of the mix comes from seen ones", () => {
  const unseen = bank("1111", "new");
  const seen = bank("222222223333", "old");
  const tier = (q) => (q.id.startsWith("new") ? 0 : 1);
  const picked = pickExamMix([...seen, ...unseen], 10, tier);
  assert.equal(picked.length, 10);
  assert.deepEqual(plain(picked.slice(0, 4).map((q) => q.id)), ["new0", "new1", "new2", "new3"]);
  // Four easy questions already exceed the easy target of two, so the six places left go to hard (2) and standard (4).
  assert.deepEqual(levels(picked), [4, 4, 2]);
});

test("the pick never exceeds the quota, never repeats a question and returns everything when the pool is small", () => {
  let state = 7;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  for (let run = 0; run < 300; run++) {
    const size = Math.floor(random() * 40);
    const ranked = Array.from({ length: size }, (_, i) => ({ id: `q${i}`, difficulty: 1 + Math.floor(random() * 3), tier: Math.floor(random() * 3) }));
    const quota = Math.floor(random() * 20);
    const picked = pickExamMix(ranked, quota, (q) => q.tier);
    assert.equal(picked.length, Math.min(quota, size));
    assert.equal(new Set(picked.map((q) => q.id)).size, picked.length);
    const worstPicked = Math.max(-1, ...picked.map((q) => q.tier));
    const left = ranked.filter((q) => !picked.includes(q));
    assert.ok(left.every((q) => q.tier >= worstPicked), "a fresher question was left behind");
  }
});
