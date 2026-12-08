import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { planCache, workerSource } from "../offline-worker.mjs";

const html = `<link rel="icon" href="./favicon.svg" /><link rel="manifest" href="./manifest.webmanifest" />
<meta property="og:image" content="https://example.test/social-card.jpg" />
<link rel="stylesheet" href="./fonts/fonts.css" /><script type="module" src="./assets/index-abc.js"></script>
<link rel="stylesheet" href="./assets/index-def.css">`;
const files = ["index.html", "sw.js", "favicon.svg", "manifest.webmanifest", "social-card.jpg", "THIRD_PARTY_NOTICES.txt",
  "licenses/OFL.txt", ".vite/manifest.json", "fonts/fonts.css", "fonts/a.woff2", "assets/index-abc.js", "assets/index-def.css", "assets/ospfv2-123.js"];

test("the shell is what the page names, and the rest is every other file the app uses", () => {
  const { shell, rest } = planCache(html, files);
  assert.deepEqual(shell, ["favicon.svg", "manifest.webmanifest", "fonts/fonts.css", "assets/index-abc.js", "assets/index-def.css"]);
  assert.deepEqual(rest, ["assets/ospfv2-123.js", "fonts/a.woff2"]);
});

test("files that are not part of using the app are never saved", () => {
  const { shell, rest } = planCache(html, files);
  for (const file of ["index.html", "sw.js", "social-card.jpg", "THIRD_PARTY_NOTICES.txt", "licenses/OFL.txt", ".vite/manifest.json"]) assert.ok(![...shell, ...rest].includes(file), file);
});

test("a file the page names but the build lacks is left out", () => {
  assert.deepEqual(planCache('<script src="./assets/gone.js"></script>', ["index.html"]).shell, []);
});

test("the worker source parses and carries its version and file lists", () => {
  const source = workerSource({ version: "abc123", ...planCache(html, files) });
  new vm.Script(source);
  assert.match(source, /const CACHE = "openpackets-abc123";/);
  assert.match(source, /"assets\/ospfv2-123\.js"/);
});

test("the worker registers its three handlers and saves the shell on install", async () => {
  const handlers = {};
  const saved = new Map();
  const cache = {
    put: async (key, value) => { saved.set(String(key), value); },
    addAll: async (list) => { for (const r of list) saved.set(r.url, true); },
    add: async (url) => { saved.set(url, true); },
  };
  const page = { ok: true, clone: () => ({ text: async () => html }) };
  const context = vm.createContext({
    self: { registration: { scope: "https://example.test/app/" }, addEventListener: (name, fn) => { handlers[name] = fn; }, clients: { claim: async () => {} } },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async () => page,
    Request: class { constructor(url) { this.url = url; } },
    setTimeout, URL, Promise,
  });
  vm.runInContext(workerSource({ version: "v1", ...planCache(html, files) }), context);
  assert.deepEqual(Object.keys(handlers).sort(), ["activate", "fetch", "install"]);
  let done;
  handlers.install({ waitUntil: (p) => { done = p; } });
  await done;
  assert.ok(saved.has("https://example.test/app/"));
  assert.ok(saved.has("assets/index-abc.js"));
  assert.ok(saved.has("assets/ospfv2-123.js"));
});

test("install fails when the page is from a different build than the file list", async () => {
  const handlers = {};
  const context = vm.createContext({
    self: { registration: { scope: "https://example.test/app/" }, addEventListener: (name, fn) => { handlers[name] = fn; }, clients: { claim: async () => {} } },
    caches: { open: async () => ({ put: async () => {}, addAll: async () => {}, add: async () => {} }) },
    fetch: async () => ({ ok: true, clone: () => ({ text: async () => "<script src=\"./assets/index-OLD.js\"></script>" }) }),
    Request: class { constructor(url) { this.url = url; } },
    setTimeout, URL, Promise,
  });
  vm.runInContext(workerSource({ version: "v1", ...planCache(html, files) }), context);
  let done;
  handlers.install({ waitUntil: (p) => { done = p; } });
  await assert.rejects(done, /different builds/);
});
