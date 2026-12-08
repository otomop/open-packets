import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const SENTENCE = "Practice revised December 2026. If you completed an earlier version, repeat the revised exercise and update its checkmarks.";

test("the revision notice comes off the front of the introduction, and the rest keeps its own paragraph", () => {
  const { splitRevisionNotice } = runtime({}).load("src/lib/lab-notice.ts");
  const alone = splitRevisionNotice(`<p>${SENTENCE}</p><p>Build a small network.</p>`);
  assert.equal(alone.notice, SENTENCE);
  assert.equal(alone.month, "2026-12");
  assert.equal(alone.rest, "<p>Build a small network.</p>");
  // Four labs run the notice straight into the lab's own description.
  const joined = splitRevisionNotice(`<p>${SENTENCE} <strong>Steps 1–8 are the core.</strong> The rest is optional.</p>`);
  assert.equal(joined.notice, SENTENCE);
  assert.equal(joined.rest, "<p><strong>Steps 1–8 are the core.</strong> The rest is optional.</p>");
  assert.equal(splitRevisionNotice(`<p>${SENTENCE.replace("December", "September")}</p>`).month, "2026-09");
  // In most labs it is a later paragraph of the introduction.
  const later = splitRevisionNotice(`<p>Build a small network.</p>\n<p>${SENTENCE}</p>\n<p>Use the supplied addresses.</p>`);
  assert.equal(later.notice, SENTENCE);
  assert.equal(later.rest, "<p>Build a small network.</p>\n<p>Use the supplied addresses.</p>");
  assert.equal(splitRevisionNotice("<p>Build a small network.</p>"), null);
  assert.equal(splitRevisionNotice("<p>Practice revised Smarch 2026. If you completed an earlier version, repeat it.</p>"), null);
});

test("the notice is for checkmarks older than the revision, never for a first attempt", () => {
  const { revisionApplies } = runtime({}).load("src/lib/lab-notice.ts");
  assert.equal(revisionApplies(undefined, "2026-12"), false);
  assert.equal(revisionApplies({ stepsDone: [] }, "2026-12"), false);
  // Checkmarks saved before the date was recorded are older than any revision.
  assert.equal(revisionApplies({ stepsDone: ["step-1"] }, "2026-12"), true);
  assert.equal(revisionApplies({ stepsDone: [], labDone: true }, "2026-12"), true);
  assert.equal(revisionApplies({ stepsDone: ["step-1"], labAt: "2026-11-30T23:00:00.000Z" }, "2026-12"), true);
  assert.equal(revisionApplies({ stepsDone: ["step-1"], labAt: "2026-12-07T10:00:00.000Z" }, "2026-12"), false);
  assert.equal(revisionApplies({ stepsDone: ["step-1"], labAt: "2027-01-02T10:00:00.000Z" }, "2026-12"), false);
});

test("ticking a lab step records when, and the saved progress still loads", () => {
  const rt = runtime();
  const store = rt.load("src/lib/store.ts");
  store.toggleInList("routing", "sectionsDone", "intro");
  assert.equal(store.getProgress().chapters.routing.labAt, undefined);
  store.toggleInList("routing", "stepsDone", "step-1");
  const at = store.getProgress().chapters.routing.labAt;
  assert.match(at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(store.importProgress(store.exportProgress()), null);
  assert.equal(store.getProgress().chapters.routing.labAt, at);
});

test("every lab's revision notice is one the page recognises", () => {
  const { splitRevisionNotice } = runtime({}).load("src/lib/lab-notice.ts");
  const root = new URL("../../content/chapters/", import.meta.url);
  let labs = 0;
  for (const dir of readdirSync(root)) {
    let intro;
    try { intro = readFileSync(new URL(`${dir}/lab.md`, root), "utf8").replace(/\r\n/g, "\n").split("\n---\n")[1] ?? ""; } catch { continue; }
    const first = intro.split("\n## ")[0].split("\n\n").map((s) => s.trim()).find((s) => s.startsWith("Practice revised"));
    if (!first) continue;
    labs++;
    const split = splitRevisionNotice(`<p>${first}</p>`);
    assert.ok(split, `${dir}: notice not recognised`);
    assert.match(split.month, /^20\d\d-(0[1-9]|1[0-2])$/);
  }
  assert.ok(labs >= 46,`only ${labs} labs with a notice were found`);
});
