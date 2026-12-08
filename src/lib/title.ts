/**
 * The browser-tab title for a route.
 *
 * Every page used to share one title, so tabs, history entries and bookmarks could not be told
 * apart, and a screen reader announced the same name after every navigation. The distinctive
 * part comes first because a narrow tab shows only the start of its title.
 *
 * Kept free of the course data so it can be tested on its own: the caller supplies the lookup.
 */
const SITE = "OpenPackets";

export const HOME_TITLE = "OpenPackets: CCNA 200-301 study hub";

const PAGES: Record<string, string> = {
  chapters: "Chapters",
  practice: "Practice",
  cards: "Flashcards",
  subnetting: "Subnetting",
  drill: "Command drill",
  tickets: "Tickets",
  plan: "Study plan",
  blueprint: "Blueprint map",
  glossary: "Glossary",
  reference: "Key facts",
  settings: "Settings",
};

/** Chapter tabs other than the lesson itself, which needs no suffix. */
const CHAPTER_TABS: Record<string, string> = {
  lab: "Guided lab",
  check: "Checkpoint",
  cards: "Flashcards",
  drill: "Command drill",
};

export function pageTitle(path: string, parts: string[], chapterTitle: (id: string) => string | undefined): string {
  if (path === "") return HOME_TITLE;
  if (path === "chapter") {
    const title = chapterTitle(parts[0] ?? "");
    if (!title) return `Chapter not found · ${SITE}`;
    const tab = CHAPTER_TABS[parts[1] ?? ""];
    return `${tab ? `${title}: ${tab}` : title} · ${SITE}`;
  }
  return `${PAGES[path] ?? "Page not found"} · ${SITE}`;
}
