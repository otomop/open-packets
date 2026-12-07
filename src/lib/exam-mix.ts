/**
 * The difficulty mix of an exam simulation.
 *
 * About one bank question in eleven is at the hardest level and more than a third are recall, so a
 * draw that ignores difficulty serves a simulation that is mostly easy and standard questions.
 * Within each domain's quota the simulation aims instead for one easy question in five, one hard
 * in five and the rest standard.
 *
 * Freshness comes first: the readiness test asks for questions the learner has not seen, so the mix
 * is applied inside a tier (unseen, then last missed, then last correct) and never pulls a seen
 * question in while an unseen one of another level is left.
 */
export const EXAM_HARD_SHARE = 0.2;
export const EXAM_EASY_SHARE = 0.2;

export interface Rankable { id: string; difficulty: number }

/** Targets per difficulty level for a quota: `[easy, standard, hard]`. */
export function examTargets(quota: number): [number, number, number] {
  const size = Math.max(0, Math.floor(quota));
  const hard = Math.round(size * EXAM_HARD_SHARE);
  const easy = Math.min(size - hard, Math.round(size * EXAM_EASY_SHARE));
  return [easy, size - hard - easy, hard];
}

const levelOf = (q: Rankable) => (q.difficulty <= 1 ? 0 : q.difficulty >= 3 ? 2 : 1);

/**
 * Pick up to `quota` questions from `ranked`, which is already in serving order (soonest first).
 * `tierOf` gives a question's freshness tier; lower tiers are used up before higher ones.
 */
export function pickExamMix<T extends Rankable>(ranked: T[], quota: number, tierOf: (q: T) => number): T[] {
  const need = examTargets(quota);
  const size = need[0] + need[1] + need[2];
  const picked: T[] = [];
  const tiers = [...new Set(ranked.map(tierOf))].sort((a, b) => a - b);
  for (const tier of tiers) {
    const room = size - picked.length;
    if (room <= 0) break;
    const candidates = ranked.filter((q) => tierOf(q) === tier);
    if (candidates.length <= room) {
      for (const q of candidates) { picked.push(q); need[levelOf(q)] = Math.max(0, need[levelOf(q)] - 1); }
      // An earlier tier that overfilled one level leaves fewer places than the other targets ask for.
      for (let over = need[0] + need[1] + need[2] - (size - picked.length); over > 0; over--) need[need.indexOf(Math.max(...need))] -= 1;
      continue;
    }
    const taken = new Set<string>();
    for (const q of candidates) {
      const level = levelOf(q);
      if (need[level] > 0) { need[level] -= 1; taken.add(q.id); }
    }
    // A level this tier cannot fill is made up from the tier's other questions, in serving order.
    for (const q of candidates) {
      if (taken.size >= room) break;
      taken.add(q.id);
    }
    picked.push(...candidates.filter((q) => taken.has(q.id)));
  }
  return picked;
}
