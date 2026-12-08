import { chapterById } from "./course";
import type { Progress } from "./types";

/**
 * Which chapters' flashcards are in the everyday review deck: chapters on the learner's exam
 * version, and only the ones they have opened when that setting is on.
 *
 * The flashcard page and the home page both use this, so the number of cards the home page
 * promises is the number the deck then serves.
 */
export function studyDeckChapters(p: Pick<Progress, "settings" | "chapters">): (chapterId: string) => boolean {
  const opened = new Set(Object.keys(p.chapters).filter((id) => p.chapters[id]?.opened));
  const track = p.settings.track;
  return (chapterId) => {
    const c = chapterById.get(chapterId);
    if (!c) return false;
    if (p.settings.gateCards && !opened.has(chapterId)) return false;
    return c.objectives[track].length > 0 || c.part === "start" || c.part === "capstone";
  };
}
