// Offline support: a service worker written into the build output.
//
// The worker keeps one complete copy of the built site. Online, the page itself always comes from
// the network, so a visitor never sees an old version because of the worker. Offline, or on a
// connection too slow to answer, the saved copy is used, and it is always a whole build: the page
// and the files it names are saved together and replaced together.
import { createHash } from "node:crypto";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/** Files that are published but are not part of using the app. */
const NOT_SAVED = [/^sw\.js$/, /^index\.html$/, /^404\.html$/,/^social-card\.jpg$/, /^THIRD_PARTY_NOTICES\.txt$/, /^licenses\//, /^\.vite\//, /^fonts\/licenses\//, /^fonts\/SOURCES\.json$/];

/**
 * Split the built files into the shell, which must all be saved for the copy to count, and the
 * rest (lessons, question banks, fonts), which are saved one by one.
 *
 * @param {string} html  the built index.html
 * @param {string[]} files  every built file, as a path relative to the output folder
 */
export function planCache(html, files) {
  const built = new Set(files);
  const named = [...html.matchAll(/(?:href|src)="\.\/([^"#?]+)"/g)].map((m) => m[1]);
  const shell = [...new Set(named)].filter((file) => built.has(file) && !NOT_SAVED.some((re) => re.test(file)));
  const rest = files.filter((file) => !shell.includes(file) && !NOT_SAVED.some((re) => re.test(file))).sort();
  return { shell, rest };
}

/** The worker's source for one build. */
export function workerSource({ version, shell, rest }) {
  return `// Written by scripts/offline-worker.mjs when the site is built. Do not edit.
const CACHE = "openpackets-${version}";
const SHELL = ${JSON.stringify(shell)};
const REST = ${JSON.stringify(rest)};
const scope = self.registration.scope;
// Servers add Vary headers (Origin, Accept-Encoding) that would make a saved file miss for a
// request that differs only in those. One URL is one file here, so the header is ignored.
const ANY = { ignoreVary: true };

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // The page must be the one this list was built with, or the copy would not fit together.
    const page = await fetch(scope, { cache: "reload" });
    const html = page.ok ? await page.clone().text() : "";
    if (!SHELL.filter((file) => file.startsWith("assets/")).every((file) => html.includes(file))) throw new Error("page and file list are from different builds");
    await cache.put(scope, page);
    await cache.addAll(SHELL.map((file) => new Request(file, { cache: "reload" })));
    // One lesson that fails to download must not undo the rest; it is saved when first opened.
    await Promise.allSettled(REST.map((file) => cache.add(file)));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith("openpackets-") && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const path = request.url.slice(scope.length).split(/[?#]/)[0];
  if (request.mode === "navigate") {
    if (path === "" || path === "index.html") event.respondWith(page(request));
    return;
  }
  event.respondWith(file(request));
});

/** The page: from the network when it answers in time, otherwise the saved copy. */
async function page(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(scope, ANY);
  if (!saved) return fetch(request);
  const live = fetch(request).then((response) => (response.ok ? response : null), () => null);
  const tooSlow = new Promise((resolve) => setTimeout(() => resolve(null), 4000));
  return (await Promise.race([live, tooSlow])) ?? saved;
}

/** Everything else: the saved copy when there is one, otherwise the network. */
async function file(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, ANY);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") cache.put(request, response.clone());
  return response;
}
`;
}

async function listFiles(dir, prefix = "") {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) out.push(...await listFiles(path.join(dir, entry.name), rel + "/"));
    else out.push(rel);
  }
  return out;
}

/** Vite plugin: write sw.js once the build output is complete. */
export function offlineWorker() {
  let outDir = "";
  return {
    name: "offline-worker",
    apply: "build",
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
    async closeBundle() {
      const files = (await listFiles(outDir)).sort();
      const html = await readFile(path.join(outDir, "index.html"), "utf8");
      const { shell, rest } = planCache(html, files);
      const hash = createHash("sha256").update(html);
      for (const file of [...shell, ...rest]) hash.update(`${file}:${(await stat(path.join(outDir, file))).size}\n`);
      const version = hash.digest("hex").slice(0, 12);
      await writeFile(path.join(outDir, "sw.js"), workerSource({ version, shell, rest }));
      console.log(`offline worker: ${shell.length + rest.length} files, version ${version}`);
    },
  };
}
