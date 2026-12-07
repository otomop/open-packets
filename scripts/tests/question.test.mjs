import test from "node:test";
import assert from "node:assert/strict";
import { runtime, plain } from "./runtime.mjs";

const { MATCH_BASE, matchCode, matchChoice, withMatchChoice, isComplete, isCorrect, seriesOrder } = runtime().load("src/lib/question.ts");

const single = { type: "single", options: ["a", "b", "c", "d"], answer: [2] };
const multi = { type: "multi", options: ["a", "b", "c", "d"], answer: [0, 3] };
// Two items share an option, as in "sort these into TCP and UDP".
const match = { type: "match", items: ["w", "x", "y", "z"], options: ["one", "two", "three"], answer: [0, 2, 0, 1] };

test("single and multi questions grade as before", () => {
  assert.equal(isCorrect(single, [2]), true);
  assert.equal(isCorrect(single, [1]), false);
  assert.equal(isCorrect(single, []), false);
  assert.equal(isCorrect(multi, [3, 0]), true);
  assert.equal(isCorrect(multi, [0]), false);
  assert.equal(isCorrect(multi, [0, 1]), false);
  assert.equal(isCorrect(multi, [0, 3, 1]), false);
  assert.equal(isComplete(single, []), false);
  assert.equal(isComplete(single, [1]), true);
  assert.equal(isComplete(multi, [0]), false);
  assert.equal(isComplete(multi, [0, 1]), true);
});

test("a matching pick keeps one choice per item and can be changed or cleared", () => {
  let picked = [];
  picked = withMatchChoice(picked, 1, 2);
  picked = withMatchChoice(picked, 0, 0);
  assert.deepEqual(plain(picked), [matchCode(0, 0), matchCode(1, 2)]);
  assert.equal(matchChoice(picked, 0), 0);
  assert.equal(matchChoice(picked, 1), 2);
  assert.equal(matchChoice(picked, 2), -1);
  picked = withMatchChoice(picked, 1, 1);
  assert.equal(matchChoice(picked, 1), 1);
  assert.equal(picked.length, 2);
  picked = withMatchChoice(picked, 0, -1);
  assert.deepEqual(plain(picked), [matchCode(1, 1)]);
});

test("a matching question is correct only when every item has its own option", () => {
  const all = (choices) => choices.reduce((picked, option, item) => withMatchChoice(picked, item, option), []);
  assert.equal(isCorrect(match, all([0, 2, 0, 1])), true);
  assert.equal(isCorrect(match, all([0, 2, 1, 0])), false, "the right options on the wrong items");
  assert.equal(isCorrect(match, all([0, 2, 0])), false, "one item left out");
  assert.equal(isCorrect(match, []), false);
  assert.equal(isComplete(match, all([0, 2, 0])), false);
  assert.equal(isComplete(match, all([1, 1, 1, 1])), true);
  assert.equal(isCorrect({ ...match, items: [], answer: [] }, []), false, "an empty question is never correct");
});

test("saved matching answers fit what saved progress accepts: distinct integers from 0 to 100", () => {
  // The validator caps a matching question at 6 items and 8 options.
  for (let items = 3; items <= 6; items++) {
    for (let options = 2; options <= MATCH_BASE; options++) {
      let picked = [];
      for (let item = 0; item < items; item++) picked = withMatchChoice(picked, item, (item * 3) % options);
      assert.equal(new Set(picked).size, items);
      assert.ok(picked.every((code) => Number.isInteger(code) && code >= 0 && code <= 100));
      for (let item = 0; item < items; item++) assert.equal(matchChoice(picked, item), (item * 3) % options);
    }
  }
});

test("options that differ only in one number are listed in ascending order", () => {
  assert.deepEqual(plain(seriesOrder(["Prompt 3", "Prompt 1", "Prompt 4", "Prompt 2"])), [1, 3, 0, 2]);
  assert.deepEqual(plain(seriesOrder(["3rd", "1st", "2nd", "10th"])), [1, 2, 0, 3]);
  assert.deepEqual(plain(seriesOrder(["600 seconds", "60 seconds", "300 seconds"])), [1, 2, 0]);
  assert.deepEqual(plain(seriesOrder(["/64", "/48", "/128", "/56"])), [1, 3, 0, 2]);
  assert.deepEqual(plain(seriesOrder(["443", "22", "161"])), [1, 2, 0]);
});

test("any other set of options is left to be shuffled", () => {
  assert.equal(seriesOrder(["TCP", "UDP"]), null);
  assert.equal(seriesOrder(["VLAN 10", "Port 20"]), null);
  assert.equal(seriesOrder(["10 Mb/s", "1 Gb/s"]), null);
  assert.equal(seriesOrder(["192.168.1.0/26", "192.168.1.64/26"]), null);
  assert.equal(seriesOrder(["1.5", "2.5"]), null);
  assert.equal(seriesOrder(["Standard", "100"]), null);
});
