/* A lab that was rewritten opens with "Practice revised <Month> <Year>. If you completed an earlier
   version, …". That sentence is for a learner whose checkmarks are older than the rewrite. Anyone
   else, and above all someone doing the lab for the first time, has nothing to redo. */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NOTICE = /<p>(Practice revised ([A-Z][a-z]+) (\d{4})\. If you completed an earlier version,[^.]*\.)\s*(<\/p>\s*)?/;

export interface RevisionNotice {
  /** The notice sentences, as HTML text. */
  notice: string;
  /** The month of the revision, "2026-12". */
  month: string;
  /** The introduction without the notice. A paragraph that was only the notice is gone; one that went on keeps the rest. */
  rest: string;
}

/** Take the revision notice out of a lab introduction. It opens a paragraph, not always the first one. */
export function splitRevisionNotice(html: string): RevisionNotice | null {
  const m = html.match(NOTICE);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1;
  if (!m || month < 0) return null;
  return { notice: m[1], month: `${m[3]}-${String(month + 1).padStart(2, "0")}`, rest: html.replace(m[0], () => (m[4] ? "" : "<p>")).trim() };
}

/**
 * Whether the notice is for this learner: they have checkmarks in the lab, and the last time those
 * changed was before the month of the revision. Checkmarks saved before the date was recorded count
 * as older. Ticking or unticking anything records the date, which is what the notice asks for.
 */
export function revisionApplies(lab: { stepsDone?: readonly string[]; labDone?: boolean; labAt?: string } | undefined, month: string): boolean {
  if (!lab || !(lab.stepsDone?.length || lab.labDone)) return false;
  return !lab.labAt || lab.labAt.slice(0, 7) < month;
}
