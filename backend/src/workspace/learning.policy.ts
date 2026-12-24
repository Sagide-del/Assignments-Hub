import { subjectKey } from "../student/student-scope.policy";

export type MasteryState = "TOO_FEW" | "NEEDS_WORK" | "DEVELOPING" | "SECURE";
/** Practice bands for revision, not official achievement levels. Under three answers proves nothing. */
export const masteryState = (answers: number, percent: number): MasteryState =>
  answers < 3 ? "TOO_FEW" : percent >= 80 ? "SECURE" : percent >= 50 ? "DEVELOPING" : "NEEDS_WORK";

interface Item { id: string; subject: string; since: Date; started: boolean; sub_strands: string[] }
/** Weak outcomes first, then work already started, then priority subjects, then what is newest. */
export function rankResources(items: Item[], weak: { subject: string; sub_strand: string; state: MasteryState }[], priorities: { subject: string; priority: number }[]) {
  const rank = { NEEDS_WORK: 400, DEVELOPING: 300, SECURE: 0, TOO_FEW: 0 };
  const top = priorities.filter((p) => p.priority > 0).slice(0, 3).map((p) => subjectKey(p.subject));
  return items.map((i) => {
    const missed = weak.filter((w) => rank[w.state] && subjectKey(w.subject) === subjectKey(i.subject) && i.sub_strands.includes(w.sub_strand)).sort((a, b) => rank[b.state] - rank[a.state])[0];
    const place = top.indexOf(subjectKey(i.subject));
    const [score, reason] = missed ? [rank[missed.state], `You lost marks on ${missed.sub_strand}.`]
      : i.started ? [200, "You started this."] : place >= 0 ? [100 - place, `${i.subject} is one of your priorities.`] : [0, "New for you."];
    return { id: i.id, score, reason, since: i.since };
  }).sort((a, b) => b.score - a.score || b.since.getTime() - a.since.getTime() || a.id.localeCompare(b.id));
}
