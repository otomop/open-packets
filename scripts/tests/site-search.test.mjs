import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const rt = runtime();
const textSearch = rt.load("src/lib/text-search.ts");
const { searchSite, commandHasWords } = runtime({ "./text-search": textSearch }).load("src/lib/site-search.ts");

const source = {
  terms: [
    { term: "STP port states", def: "Blocking, listening, learning, forwarding." },
    { term: "Spanning Tree Protocol (STP)", def: "Loop prevention." },
    { term: "Native VLAN", def: "The VLAN whose frames cross a trunk untagged." },
    { term: "Trunk", def: "Carries several VLANs; the native VLAN is untagged." },
  ],
  chapters: [
    { id: "vlan-trunks", number: 10, title: "802.1Q trunks", subtitle: "Carry many VLANs on one link.", sections: [{ id: "intro", title: "Native VLAN intro" }, { id: "native", title: "Native VLAN and untagged traffic" }], commands: [{ answer: "switchport trunk native vlan 99", mode: "SW1(config-if)#" }, { answer: "switchport mode trunk", mode: "SW1(config-if)#" }] },
    { id: "routing-table", number: 17, title: "The routing table", subtitle: "Read every field of a route.", sections: [], commands: [{ answer: "show ip route", mode: "R1#" }, { answer: "show ip route ospf", mode: "R1#" }] },
  ],
  objectiveText: new Map([["v2:2.2", "Configure and verify interswitch connectivity"], ["v2:2.2.a", "Trunk ports"], ["v1:2.2", "A v1.1 topic about trunks and native VLAN"]]),
  href: (...parts) => "#/" + parts.join("/"),
};
const labels = (query, track = "v2") => Array.from(searchSite(query, track, source), (h) => h.label);

test("search takes the words of a query in any order", () => {
  const forward = labels("native vlan");
  assert.deepEqual(forward, ["Native VLAN", "Native VLAN and untagged traffic", "switchport trunk native vlan 99"]);
  assert.deepEqual(labels("vlan native"), forward);
  assert.deepEqual(labels("trunks many"), ["10 · 802.1Q trunks"]);
  assert.deepEqual(labels("zzzqq"), []);
  assert.deepEqual(labels("   "), []);
});

test("an abbreviation leads with the term it stands for", () => {
  assert.deepEqual(labels("stp").slice(0, 2), ["Spanning Tree Protocol (STP)", "STP port states"]);
});

test("a command is found by the abbreviation an IOS user types", () => {
  assert.deepEqual(labels("sh ip ro"), ["show ip route", "show ip route ospf"]);
  assert.deepEqual(labels("sw mo tr"), ["switchport mode trunk"]);
  assert.equal(commandHasWords(["sh", "ip", "ro"], "show ip route"), true);
  assert.equal(commandHasWords(["route", "ip"], "show ip route"), true);
  // A word has to start a word of the command: "mo" is not in "switchport trunk allowed vlan remove 20".
  assert.equal(commandHasWords(["sw", "mo", "tr"], "switchport trunk allowed vlan remove 20"), false);
  assert.equal(commandHasWords(["config"], "copy running-config startup-config"), true);
  assert.equal(commandHasWords(["sh", "ip", "ro", "x"], "show ip route ospf"), false);
});

test("exam topics come from the learner's own version, and a topic number leads", () => {
  assert.deepEqual(labels("2.2").slice(0, 2), ["2.2 — Configure and verify interswitch connectivity", "2.2.a — Trunk ports"]);
  assert.ok(labels("trunk ports").includes("2.2.a — Trunk ports"));
  assert.ok(!labels("native vlan").some((l) => l.includes("v1.1 topic")));
  assert.ok(labels("native vlan", "v1").some((l) => l.includes("v1.1 topic")));
});
