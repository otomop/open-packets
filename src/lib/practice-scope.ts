import { chapterById, domainsFor, isRequired, objectiveText } from "./course";
import type { Track } from "./types";

/* What a focused practice session can be limited to: "domain:<id>", "obj:<exam topic>" or
   "chapter:<id>". A link can carry one (#/practice?scope=obj:1.4), so a page that names a weak
   topic can open practice on that topic instead of on the general start page. */

type Scoped = { chapterId: string; objectives: string[]; domainV1: string; domainV2: string };

/** The questions a learner on this track is asked: required chapters, and optional ones that carry the track's topics. */
export function trackPool<T extends Scoped>(bank: readonly T[], track: Track): T[] {
  return bank.filter((q) => { const c = chapterById.get(q.chapterId); return !!c && (isRequired(c, track) || c.objectives[track].length > 0); });
}

/** Exam topics are offered at two levels ("1.4"); a sub-topic ("1.4.b") is practised through its topic. */
export function topicOf(id: string): string {
  return id.split(".").slice(0, 2).join(".");
}

export function validScope(track: Track, scope: string): boolean {
  if (scope.startsWith("domain:")) return domainsFor(track).some((d) => d.id === scope.slice(7));
  if (scope.startsWith("obj:")) return scope.slice(4) === topicOf(scope.slice(4)) && objectiveText.has(`${track}:${scope.slice(4)}`);
  if (scope.startsWith("chapter:")) return chapterById.has(scope.slice(8));
  return false;
}

/** The part of a pool inside a scope. No scope leaves the pool whole. */
export function inScope<T extends Scoped>(pool: T[], track: Track, scope: string): T[] {
  if (scope.startsWith("chapter:")) return pool.filter((q) => q.chapterId === scope.slice(8));
  if (scope.startsWith("domain:")) return pool.filter((q) => (track === "v1" ? q.domainV1 : q.domainV2) === scope.slice(7));
  if (scope.startsWith("obj:")) { const key = `${track}:${scope.slice(4)}`; return pool.filter((q) => q.objectives.some((o) => o === key || o.startsWith(key + "."))); }
  return pool;
}

/** The practice page with a focused session on this scope already chosen. */
export function practiceHref(scope: string): string {
  return "#/practice?scope=" + encodeURIComponent(scope);
}
