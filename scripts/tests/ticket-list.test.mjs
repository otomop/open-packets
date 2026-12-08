import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const { nextTicketId, ticketShown } = runtime().load("src/lib/ticket-list.ts");
const ids = ["a", "b", "c", "d"];
const solvedIn = (...done) => (id) => done.includes(id);

test("the ticket after this one is the next still to solve", () => {
  assert.equal(nextTicketId(ids, "a", solvedIn()), "b");
  assert.equal(nextTicketId(ids, "a", solvedIn("a", "b")), "c");
  // Nothing open ahead: back to the first one left open.
  assert.equal(nextTicketId(ids, "c", solvedIn("c", "d")), "a");
  // The ticket just answered is never offered again, solved or not.
  assert.equal(nextTicketId(ids, "d", solvedIn("a", "b", "c")), undefined);
  // Everything solved: the next in the list, and nothing after the last.
  assert.equal(nextTicketId(ids, "b", solvedIn(...ids)), "c");
  assert.equal(nextTicketId(ids, "d", solvedIn(...ids)), undefined);
  assert.equal(nextTicketId(ids, "nowhere", solvedIn()), undefined);
});

test("a wrong attempt leaves a ticket to do", () => {
  assert.equal(ticketShown("all", true), true);
  assert.equal(ticketShown("all", false), true);
  assert.equal(ticketShown("todo", false), true);
  assert.equal(ticketShown("todo", true), false);
  assert.equal(ticketShown("solved", true), true);
  assert.equal(ticketShown("solved", false), false);
});
