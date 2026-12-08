import assert from "node:assert/strict";
import test from "node:test";
import { runtime } from "./runtime.mjs";

const { nextTicketId, ticketForToday, ticketShown } = runtime().load("src/lib/ticket-list.ts");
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

test("today's ticket comes from a chapter already studied", () => {
  const chapters = [
    { id: "one", tickets: [{ id: "one-t01", title: "A" }, { id: "one-t02", title: "B" }] },
    { id: "two", tickets: [{ id: "two-t01", title: "C" }] },
    { id: "three", tickets: [] },
  ];
  const studiedIn = (...done) => (id) => done.includes(id);
  // Nothing studied yet: no ticket is offered.
  assert.equal(ticketForToday(chapters, studiedIn(), solvedIn()), undefined);
  // A chapter not yet studied is passed over, however early it comes in the course.
  assert.equal(ticketForToday(chapters, studiedIn("two"), solvedIn()).id, "two-t01");
  // Course order, and the first one still open in that chapter.
  assert.equal(ticketForToday(chapters, studiedIn("one", "two"), solvedIn()).id, "one-t01");
  assert.equal(ticketForToday(chapters, studiedIn("one", "two"), solvedIn("one-t01")).title, "B");
  assert.equal(ticketForToday(chapters, studiedIn("one", "two"), solvedIn("one-t01", "one-t02")).chapter.id, "two");
  // Everything studied is solved, and a chapter without tickets offers none.
  assert.equal(ticketForToday(chapters, studiedIn("one", "two", "three"), solvedIn("one-t01", "one-t02", "two-t01")), undefined);
});
