import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { runtime } from "./runtime.mjs";

const { searchGlossary, hasAllWords, queryWords } = runtime().load("src/lib/text-search.ts");
const glossary = JSON.parse(fs.readFileSync(new URL("../../content/glossary.json", import.meta.url), "utf8"));
const terms = (query, list = glossary) => Array.from(searchGlossary(list, query), (g) => g.term);

test("a glossary search takes its words in any order", () => {
  assert.deepEqual(terms("vlan native").slice(0, 1), ["Native VLAN"]);
  assert.deepEqual(terms("native vlan"), terms("  VLAN   Native "));
  assert.ok(terms("native vlan").length >= 2);
  assert.deepEqual(terms("qqqzz"), []);
  // No query is the whole list, untouched.
  assert.equal(terms("").length, glossary.length);
  assert.equal(terms("")[0], glossary[0].term);
});

test("an abbreviation finds the term it stands for before terms that merely start with it", () => {
  assert.equal(terms("stp")[0], "Spanning Tree Protocol (STP)");
  assert.equal(terms("ospf")[0], "Open Shortest Path First (OSPF)");
  assert.equal(terms("acl")[0], "Access control list (ACL)");
  // Then terms that start with the query, then ones that contain it, then definitions.
  const list = [
    { term: "Root guard", def: "Stops a port becoming an STP root port." },
    { term: "Rapid Spanning Tree Protocol (RSTP)", def: "Faster." },
    { term: "STP timers", def: "Hello, max age, forward delay." },
    { term: "Spanning Tree Protocol (STP)", def: "Loop prevention." },
    { term: "PortFast", def: "Skips listening and learning." },
  ];
  assert.deepEqual(terms("stp", list), ["Spanning Tree Protocol (STP)", "STP timers", "Rapid Spanning Tree Protocol (RSTP)", "Root guard"]);
  // The same rank keeps the list's own order.
  assert.deepEqual(terms("r", list.slice(0, 2)), ["Root guard", "Rapid Spanning Tree Protocol (RSTP)"]);
});

test("a key fact is found by any of its words together", () => {
  const fact = "SSH uses TCP port 22; Telnet uses TCP port 23.";
  assert.equal(hasAllWords(fact, queryWords("ssh 22")), true);
  assert.equal(hasAllWords(fact, queryWords("22 SSH")), true);
  assert.equal(hasAllWords(fact, queryWords("ssh 443")), false);
  assert.deepEqual(Array.from(queryWords("   ")), []);
});
