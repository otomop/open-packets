/* The troubleshooting ticket list: which tickets a filter shows, and which one follows a ticket. */

export type TicketFilter = "all" | "todo" | "solved";

/** A ticket is solved once its root cause was last named correctly; a wrong attempt leaves it to do. */
export function ticketShown(filter: TicketFilter, solved: boolean): boolean {
  return filter === "all" || (filter === "solved") === solved;
}

/**
 * The ticket to offer after this one: the next one not yet solved, looking ahead in list order and
 * then back at the start. With nothing left to solve, simply the next in the list.
 */
export function nextTicketId(ids: readonly string[], current: string, solved: (id: string) => boolean): string | undefined {
  const i = ids.indexOf(current);
  if (i < 0) return undefined;
  const open = (id: string) => !solved(id);
  return ids.slice(i + 1).find(open) ?? ids.slice(0, i).find(open) ?? ids[i + 1];
}

/**
 * The ticket for today's list: the first one still to solve, in course order, from a chapter the
 * learner has already studied. A fault in material not yet read teaches guessing, so those wait.
 */
export function ticketForToday<C extends { id: string; tickets: readonly { id: string; title: string }[] }>(
  chapters: readonly C[], studied: (chapterId: string) => boolean, solved: (id: string) => boolean,
): { id: string; title: string; chapter: C } | undefined {
  for (const chapter of chapters) {
    if (!studied(chapter.id)) continue;
    const open = chapter.tickets.find((t) => !solved(t.id));
    if (open) return { id: open.id, title: open.title, chapter };
  }
  return undefined;
}
