/**
 * A practice session in progress, kept in the browser so it survives a reload, a closed tab or a
 * visit to another page of the course.
 *
 * Without this a two-hour exam simulation was lost by one stray click on the menu. The exam clock
 * is a fixed end time, so it keeps running while the learner is away, as a real exam's would.
 */
export interface SavedQuestionState { order: number[]; picked: number[]; revealed: boolean }

export interface SavedSession {
  v: 1;
  mode: "quick" | "focus" | "exam" | "mistakes" | "placement";
  scope: string;
  questionIds: string[];
  states: SavedQuestionState[];
  cur: number;
  /** When an exam simulation ends, in epoch milliseconds; 0 for an untimed session. */
  deadline: number;
  startedAt: number;
  attemptId: string;
  seenBefore: number;
  savedAt: number;
}

export const SESSION_KEY = "ccna.practice-session.v1";

/** An untimed session left alone for longer than this is treated as abandoned. */
export const UNTIMED_KEEP_MS = 12 * 60 * 60_000;

const MODES = ["quick", "focus", "exam", "mistakes", "placement"];
const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
const isCountList = (list: unknown, max: number): list is number[] => Array.isArray(list) && list.length <= max && list.every(isCount) && new Set(list).size === list.length;

/**
 * The saved session if it can still be continued, otherwise null.
 *
 * `optionCount` gives the number of options of a question, or undefined when the question no
 * longer exists (the course was updated in between). Anything that does not fit the current
 * question bank is refused whole: half a session is worse than none.
 */
export function parseSavedSession(json: string | null, now: number, optionCount: (id: string) => number | undefined): SavedSession | null {
  if (!json) return null;
  let s: SavedSession;
  try { s = JSON.parse(json) as SavedSession; } catch { return null; }
  if (!s || typeof s !== "object" || s.v !== 1 || !MODES.includes(s.mode) || typeof s.scope !== "string" || typeof s.attemptId !== "string" || !s.attemptId) return null;
  if (!Array.isArray(s.questionIds) || !s.questionIds.length || s.questionIds.length > 200 || !Array.isArray(s.states) || s.states.length !== s.questionIds.length) return null;
  if (!isCount(s.cur) || s.cur >= s.questionIds.length || !isCount(s.deadline) || !isCount(s.startedAt) || !isCount(s.seenBefore) || !isCount(s.savedAt)) return null;
  if (new Set(s.questionIds).size !== s.questionIds.length) return null;
  for (let i = 0; i < s.questionIds.length; i++) {
    const options = typeof s.questionIds[i] === "string" ? optionCount(s.questionIds[i]) : undefined;
    const st = s.states[i];
    if (options === undefined || !st || typeof st !== "object" || typeof st.revealed !== "boolean") return null;
    // The shuffle must list every option exactly once, or an option would be missing or shown twice.
    if (!isCountList(st.order, options) || st.order.length !== options || st.order.some((o) => o >= options)) return null;
    if (!isCountList(st.picked, 64)) return null;
  }
  if (s.deadline ? s.deadline <= now : now - s.savedAt > UNTIMED_KEEP_MS) return null;
  return s;
}

export function readSavedSession(now: number, optionCount: (id: string) => number | undefined): SavedSession | null {
  let json: string | null = null;
  try { json = localStorage.getItem(SESSION_KEY); } catch { return null; }
  const saved = parseSavedSession(json, now, optionCount);
  if (json && !saved) clearSavedSession();
  return saved;
}

export function writeSavedSession(session: SavedSession) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
}

export function clearSavedSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch {}
}
