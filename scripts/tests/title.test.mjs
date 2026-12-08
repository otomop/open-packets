import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "./runtime.mjs";

const { pageTitle, HOME_TITLE } = runtime().load("src/lib/title.ts");

const chapters = { "21-ospfv2": "OSPFv2" };
const title = (path, ...parts) => pageTitle(path, parts, (id) => chapters[id]);

test("the home page keeps the site's full name", () => {
  assert.equal(title(""), HOME_TITLE);
});

test("each tool page is named before the site", () => {
  assert.equal(title("practice"), "Practice · OpenPackets");
  assert.equal(title("cards"), "Flashcards · OpenPackets");
  assert.equal(title("reference"), "Key facts · OpenPackets");
  assert.equal(title("tickets", "ospfv2-t01"), "Tickets · OpenPackets");
});

test("a chapter is named by its title, and a tab other than the lesson is added", () => {
  assert.equal(title("chapter", "21-ospfv2"), "OSPFv2 · OpenPackets");
  assert.equal(title("chapter", "21-ospfv2", "learn"), "OSPFv2 · OpenPackets");
  assert.equal(title("chapter", "21-ospfv2", "lab"), "OSPFv2: Guided lab · OpenPackets");
  assert.equal(title("chapter", "21-ospfv2", "check"), "OSPFv2: Checkpoint · OpenPackets");
});

test("an unknown chapter or page says so", () => {
  assert.equal(title("chapter", "99-nothing"), "Chapter not found · OpenPackets");
  assert.equal(title("chapter"), "Chapter not found · OpenPackets");
  assert.equal(title("nowhere"), "Page not found · OpenPackets");
});
