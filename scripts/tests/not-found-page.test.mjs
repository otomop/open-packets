import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../../public/404.html", import.meta.url), "utf8");
const source = html.match(/function plan\(hostname, pathname\) \{[\s\S]*?\n      \}\n/)[0];
const plan = vm.runInNewContext(`(${source.trim()})`);

test("a project site on github.io keeps its first path part as the base", () => {
  assert.deepEqual({ ...plan("someone.github.io", "/open-packets/nope") }, { base: "/open-packets/", forward: null });
  assert.equal(plan("someone.github.io", "/open-packets/").base, "/open-packets/");
});

test("an address typed without the # is forwarded to that page of the app", () => {
  assert.equal(plan("someone.github.io", "/open-packets/chapter/ospfv2").forward, "/open-packets/#/chapter/ospfv2");
  assert.equal(plan("someone.github.io", "/open-packets/chapter/ospfv2/lab/").forward, "/open-packets/#/chapter/ospfv2/lab");
  assert.equal(plan("someone.github.io", "/open-packets/practice").forward, "/open-packets/#/practice");
  assert.equal(plan("study.example", "/glossary").forward, "/#/glossary");
});

test("anything else stays on the not-found page", () => {
  assert.equal(plan("someone.github.io", "/open-packets/wp-admin").forward, null);
  assert.equal(plan("someone.github.io", "/open-packets/chapter/%3Cscript%3E").forward, null);
  assert.equal(plan("someone.github.io", "/open-packets/assets/gone-123.js").forward, null);
  assert.equal(plan("study.example", "/").forward, null);
});
