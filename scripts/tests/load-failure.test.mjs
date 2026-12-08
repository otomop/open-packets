import test from "node:test";
import assert from "node:assert/strict";
import { runtime } from "./runtime.mjs";

const { loadFailureAdvice } = runtime().load("src/lib/load-failure.ts");

test("offline comes first, wherever the app is running", () => {
  assert.match(loadFailureAdvice({ online: false, hostname: "example.github.io" }), /^You are offline/);
  assert.match(loadFailureAdvice({ online: false, hostname: "localhost" }), /^You are offline/);
});

test("a local copy points at the dev server", () => {
  for (const hostname of ["localhost", "127.0.0.1", "[::1]", "course.localhost"]) assert.match(loadFailureAdvice({ online: true, hostname }), /local app is running/);
});

test("the hosted app never mentions a local app", () => {
  const advice = loadFailureAdvice({ online: true, hostname: "example.github.io" });
  assert.doesNotMatch(advice, /local app/);
  assert.match(advice, /Reload to get the current version/);
});
