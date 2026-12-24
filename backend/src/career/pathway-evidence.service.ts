import { Injectable } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { ConfirmedSubject, CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { LearningProgressService, SubStrandProgress } from "../workspace/learning.service";
import { normalized } from "./matcher.engine";

/** The core competencies as designs name them. One counts for a topic only where its confirmed design prints it. */
const COMPETENCIES = ["Communication and collaboration", "Critical thinking and problem solving", "Creativity and imagination", "Citizenship", "Digital literacy", "Learning to learn", "Self-efficacy"];
export const competenciesIn = (text: string | null | undefined) => {
  const t = normalized(text ?? "");
  return COMPETENCIES.filter((c) => t.includes(normalized(c)) || t.includes(normalized(c.replace(" and ", " "))) || t.includes(normalized(c.replace(" and ", " & "))));
};

export interface PathwayEvidence { practice: { percent: number; answers: number } | null; strengths: string[]; to_build: string[]; competencies: string[] }
export interface LearnerEvidence { rows: SubStrandProgress[]; practised: Set<string>; expected: Map<string, string[]> }

/** What the learner's own marked work says about one set of senior subjects. It never decides whether they may choose it. */
export function evidenceFor(subjects: string[], foundations: string[], e: LearnerEvidence): PathwayEvidence | null {
  const areas = new Set(foundations.map(normalized));
  const rows = e.rows.filter((r) => areas.has(normalized(r.subject)) && r.state !== "TOO_FEW"), answers = rows.reduce((n, r) => n + r.answers, 0);
  const expected = [...new Set(subjects.flatMap((s) => e.expected.get(normalized(s)) ?? []))];
  const found = {
    practice: answers ? { percent: Math.round(rows.reduce((n, r) => n + r.percent * r.answers, 0) / answers), answers } : null,
    strengths: rows.filter((r) => r.state === "SECURE").sort((a, b) => b.percent - a.percent).slice(0, 3).map((r) => r.sub_strand),
    to_build: rows.filter((r) => r.state === "NEEDS_WORK").sort((a, b) => a.percent - b.percent).slice(0, 2).map((r) => r.sub_strand),
    competencies: expected.filter((c) => e.practised.has(c)),
  };
  return found.practice || found.competencies.length ? found : null;
}

@Injectable()
export class PathwayEvidenceService {
  constructor(private readonly curriculum: CurriculumGroundingService, private readonly learning: LearningProgressService) {}

  /** Released results and confirmed curriculum only. Null when there is nothing to add, and the guide then works as it always has. */
  async load(actor: AuthenticatedUser, subjects: string[]): Promise<LearnerEvidence | null> {
    const rows = await this.learning.mine(actor);
    if (!rows.length) return null;
    const open = await this.curriculum.approvedSubjects(), wanted = new Set(subjects.map(normalized));
    const read = (list: { level: string; subject: string }[]) => Promise.all(list.map((s) => this.curriculum.browse(s.level, s.subject)));
    const [learned, senior]: [ConfirmedSubject[], ConfirmedSubject[]] = await Promise.all([
      read([...new Map(rows.filter((r) => r.state === "SECURE").map((r) => [`${r.level}|${r.subject}`, { level: r.level, subject: r.subject }])).values()]),
      read(open.filter((s) => s.level === "G10" && wanted.has(normalized(s.subject)))),
    ]);
    const secure = new Set(rows.filter((r) => r.state === "SECURE").map((r) => `${r.level}|${normalized(r.subject)}|${r.strand}|${r.sub_strand}`));
    return {
      rows,
      practised: new Set(learned.flatMap((c) => c.sub_strands.filter((s) => secure.has(`${c.level}|${normalized(c.subject)}|${s.strand}|${s.sub_strand}`)).flatMap((s) => competenciesIn(s.competencies)))),
      expected: new Map(senior.map((c) => [normalized(c.subject), [...new Set(c.sub_strands.flatMap((s) => competenciesIn(s.competencies)))]])),
    };
  }
}
