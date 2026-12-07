import type { Question } from "./types";

/**
 * Grading for the three question types.
 *
 * single and multi: `answer` lists the correct option indexes and a pick is an option index.
 *
 * match: `items` is the list to be matched, `answer[i]` is the option that belongs to `items[i]`,
 * and an option may belong to several items. A pick is stored as `item * MATCH_BASE + option`, so
 * a saved answer is still a list of distinct small integers, which is what saved progress allows.
 */
export const MATCH_BASE = 8;

export const matchCode = (item: number, option: number): number => item * MATCH_BASE + option;

/** The option chosen for an item of a matching question, or -1 when none is chosen yet. */
export function matchChoice(picked: number[], item: number): number {
  const code = picked.find((c) => Math.floor(c / MATCH_BASE) === item);
  return code === undefined ? -1 : code % MATCH_BASE;
}

/** The picks after choosing `option` for `item`; a negative option clears the item. */
export function withMatchChoice(picked: number[], item: number, option: number): number[] {
  const rest = picked.filter((c) => Math.floor(c / MATCH_BASE) !== item);
  return option < 0 ? rest : [...rest, matchCode(item, option)].sort((a, b) => a - b);
}

/** True when enough has been picked for the answer to be checked. */
export function isComplete(q: Question, picked: number[]): boolean {
  if (q.type === "match") return picked.length === (q.items?.length ?? 0) && picked.length > 0;
  if (q.type === "multi") return picked.length === q.answer.length;
  return picked.length > 0;
}

/** True when the question counts as answered in a progress display. A half-filled matching question does not. */
export function hasAnswer(q: Question, picked: number[]): boolean {
  return q.type === "match" ? isComplete(q, picked) : picked.length > 0;
}

export function isCorrect(q: Question, picked: number[]): boolean {
  if (q.type === "match") return q.answer.length > 0 && picked.length === q.answer.length && q.answer.every((option, item) => picked.includes(matchCode(item, option)));
  return picked.length === q.answer.length && q.answer.every((a) => picked.includes(a));
}
