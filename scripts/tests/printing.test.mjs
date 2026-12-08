import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runtime } from "./runtime.mjs";

test("figures are told about a print before the print handlers return, and again when it ends", () => {
  const rt = runtime();
  const { usePrinting } = rt.load("src/lib/printing.ts");
  assert.equal(rt.render(() => usePrinting()), false);

  const seen = [];
  const stop = rt.external.subscribe(() => seen.push(rt.external.snapshot()));
  rt.window.dispatch("beforeprint");
  // The browser lays the page out for paper as soon as this returns, so the change cannot be deferred.
  assert.deepEqual(seen, [true]);
  assert.equal(rt.render(() => usePrinting()), true);

  rt.window.dispatch("afterprint");
  assert.deepEqual(seen, [true, false]);
  assert.equal(rt.render(() => usePrinting()), false);

  // A second "afterprint" with nothing to undo tells nobody.
  rt.window.dispatch("afterprint");
  assert.deepEqual(seen, [true, false]);

  stop();
  rt.window.dispatch("beforeprint");
  assert.deepEqual(seen, [true, false]);
});

test("the print stylesheet sets dark ink for every theme and names the terminal colours", async () => {
  const css = await readFile(new URL("../../src/styles/app.css", import.meta.url), "utf8");
  const print = css.slice(css.lastIndexOf("@media print"));
  const palette = print.slice(print.indexOf(":root, :root[data-theme] {"), print.indexOf("}"));
  assert.ok(palette.includes("--ink: #0d0d0f;"), "paper ink is not set for every theme");
  assert.ok(palette.includes("--term-ink: #0d0d0f;"), "terminal ink is not set for paper");
  // These are fixed light colours on screen, so each needs its own value on paper.
  const rules = print.split("\n").filter((line) => line.includes("!important"));
  for (const selector of [".cli-cmd", ".cli-prompt", ".cli-title", ".cli-note", ".cli-head"]) {
    assert.ok(rules.some((line) => line.split("{")[0].split(",").some((part) => part.trim() === selector) && line.includes("color: var(--")), `${selector} has no print colour`);
  }
});
