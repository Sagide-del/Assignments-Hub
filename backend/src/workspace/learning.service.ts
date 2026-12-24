import { Controller, Get, Header, Injectable, Query } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { IsOptional, IsString, MaxLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { COMPONENTS } from "../curriculum-registry/destinations";
import { CurriculumGroundingService, levelCode } from "../curriculum-registry/grounding.service";
import { RecoveryService } from "../learning-coach/recovery.service";
import { PrismaService } from "../prisma/prisma.service";
import { labConfigFor } from "../student/lab-config.policy";
import { subjectKey } from "../student/student-scope.policy";
import { StudentScopeService } from "../student/student-scope.service";
import { submissionScope } from "../teacher-scope/scope";
import { LibraryDocumentService } from "./library.service";
import { masteryState, MasteryState, rankResources } from "./learning.policy";

export interface SubStrandProgress {
  level: string; subject: string; strand: string; sub_strand: string; answers: number; percent: number; learners: number; state: MasteryState;
  outcomes: { text: string; answers: number; percent: number }[];
}
class ClassOutcomesDto {
  @IsOptional() @IsString() @MaxLength(20) grade?: string;
  @IsOptional() @IsString() @MaxLength(120) subject?: string;
}

class WeakLearnersDto {
  @IsString() @MaxLength(20) grade!: string;
  @IsString() @MaxLength(120) subject!: string;
  @IsString() @MaxLength(300) sub_strand!: string;
}
const percent = (s: number[]) => Math.round((s.reduce((n, x) => n + x, 0) / s.length) * 100);

/** Progress on learning outcomes, read from marked work whose questions name the outcome they assess. Marks are never changed. */
@Injectable()
export class LearningProgressService {
  constructor(
    private readonly db: PrismaService,
    private readonly curriculum: CurriculumGroundingService,
    private readonly library: LibraryDocumentService,
    private readonly recovery: RecoveryService,
    private readonly students: StudentScopeService,
  ) {}

  /** Marked answers whose question assesses one sub-strand, each as a share of its marks. */
  private async scored(where: Prisma.SubmissionWhereInput) {
    const answers = await this.db.answer.findMany({
      where: { submission: where, OR: [{ pointsAwarded: { not: null } }, { isCorrect: { not: null } }] },
      select: { questionId: true, isCorrect: true, pointsAwarded: true, question: { select: { points: true } }, submission: { select: { studentId: true } } },
      orderBy: { id: "desc" }, take: 20_000,
    });
    const traces = answers.length ? await this.curriculum.traces("assignment_question", [...new Set(answers.map((a) => String(a.questionId)))]) : new Map();
    return answers.flatMap((a) => {
      const t = traces.get(String(a.questionId));
      // A question about several sub-strands says nothing certain about one of them.
      if (!t || new Set(t.outcomes.map((o: { sub_strand: string }) => o.sub_strand)).size !== 1) return [];
      return [{
        level: t.level as string, subject: t.subject as string, strand: t.outcomes[0].strand as string, sub_strand: t.outcomes[0].sub_strand as string, learner: a.submission.studentId,
        outcome: (t.outcomes.length === 1 ? t.outcomes[0] : null) as { id: string; text: string | null } | null,
        score: a.pointsAwarded !== null ? Math.min(1, Math.max(0, a.pointsAwarded / Math.max(1, a.question.points))) : a.isCorrect ? 1 : 0,
      }];
    });
  }

  async progress(where: Prisma.SubmissionWhereInput): Promise<SubStrandProgress[]> {
    type Group = Pick<SubStrandProgress, "level" | "subject" | "strand" | "sub_strand"> & { scores: number[]; learners: Set<number>; outcomes: Map<string, { text: string; scores: number[] }> };
    const groups = new Map<string, Group>();
    for (const { level, subject, strand, sub_strand, learner, outcome, score } of await this.scored(where)) {
      const key = [level, subject, strand, sub_strand].join("|");
      const g = groups.get(key) ?? { level, subject, strand, sub_strand, scores: [], learners: new Set<number>(), outcomes: new Map<string, { text: string; scores: number[] }>() };
      groups.set(key, g);
      g.scores.push(score);
      g.learners.add(learner);
      if (outcome?.text) {
        const o = g.outcomes.get(outcome.id) ?? { text: outcome.text, scores: [] as number[] };
        g.outcomes.set(outcome.id, o);
        o.scores.push(score);
      }
    }
    return [...groups.values()].map(({ scores, learners, outcomes, ...g }) => ({
      ...g, answers: scores.length, percent: percent(scores), learners: learners.size, state: masteryState(scores.length, percent(scores)),
      outcomes: [...outcomes.values()].map((o) => ({ text: o.text, answers: o.scores.length, percent: percent(o.scores) })).sort((a, b) => a.percent - b.percent),
    })).sort((a, b) => a.subject.localeCompare(b.subject) || a.percent - b.percent);
  }

  /** Which of a teacher's own learners need more work on one sub-strand, weakest first, to set extra support for them. */
  async learners(actor: AuthenticatedUser, q: WeakLearnersDto) {
    const scope = await submissionScope(this.db, actor), level = levelCode(q.grade);
    const by = new Map<number, number[]>();
    for (const r of await this.scored({ AND: [scope, { assignment: { schoolId: actor.schoolId } }] }))
      if (r.level === level && r.sub_strand === q.sub_strand && subjectKey(r.subject) === subjectKey(q.subject)) by.set(r.learner, [...(by.get(r.learner) ?? []), r.score]);
    const people = await this.db.user.findMany({ where: { id: { in: [...by.keys()] }, schoolId: actor.schoolId, isActive: true }, select: { id: true, name: true, studentProfile: { select: { stream: true } } } });
    return people.map((p) => { const s = by.get(p.id)!; return { id: p.id, name: p.name, stream: p.studentProfile?.stream ?? null, answers: s.length, percent: percent(s), state: masteryState(s.length, percent(s)) }; })
      .sort((a, b) => a.percent - b.percent || a.name.localeCompare(b.name));
  }

  /** A learner's own progress, from results already released to them. */
  mine(actor: AuthenticatedUser) {
    return this.progress({ studentId: actor.id, resultsReleasedAt: { not: null } });
  }

  /** A school teacher's assigned classes only. A teacher with no school class is refused. */
  async taught(actor: AuthenticatedUser, q: ClassOutcomesDto) {
    const scope = await submissionScope(this.db, actor), level = q.grade && levelCode(q.grade);
    const rows = await this.progress({ AND: [scope, { assignment: { schoolId: actor.schoolId } }] });
    return rows.filter((r) => (!level || r.level === level) && (!q.subject || subjectKey(r.subject) === subjectKey(q.subject)));
  }

  /** A few published resources worth opening next, with the reason. It takes nothing away from the learner's own choices. */
  async recommendations(actor: AuthenticatedUser) {
    const published = (await this.library.list(actor)).filter((d) => d.places.some((p) => p.component?.startsWith("learner.")));
    const done = published.filter((d) => d.progress?.status === "COMPLETED").length;
    const open = published.filter((d) => d.progress?.status !== "COMPLETED");
    if (!open.length) return { items: [], progress: { done, total: published.length } };
    const [weak, queue, traces, scope] = await Promise.all([
      this.mine(actor), this.recovery.load(actor).then((r) => r.queue, () => []),
      this.curriculum.traces("document", open.map((d) => d.id)), this.students.getStudentScope(actor.id, actor.schoolId),
    ]);
    const ranked = rankResources(
      open.map((d) => ({ id: d.id, subject: d.subject!, since: d.since, started: d.progress?.status === "STARTED", sub_strands: [...new Set(traces.get(d.id)?.outcomes.map((o) => o.sub_strand) ?? [])] })),
      weak, queue.map((s) => ({ subject: s.subject, priority: s.priority })),
    );
    const by = new Map(open.map((d) => [d.id, d]));
    return {
      items: ranked.slice(0, 5).map(({ id, reason }) => {
        const d = by.get(id)!, place = d.places.find((p) => p.component?.startsWith("learner."))!;
        const component = COMPONENTS.find((c) => c.key === place.component);
        return { id, title: d.title, subject: d.subject, type: d.type.label, reason, place: component?.label ?? "", href: place.lab ? labConfigFor(scope).route : component?.route ?? "/student" };
      }),
      progress: { done, total: published.length },
    };
  }
}

@Controller()
export class LearningProgressController {
  constructor(private readonly learning: LearningProgressService) {}
  @Get("workspace/recommendations") @Roles(Role.STUDENT) recommendations(@CurrentUser() actor: AuthenticatedUser) { return this.learning.recommendations(actor); }
  @Get("workspace/outcomes") @Roles(Role.STUDENT) mine(@CurrentUser() actor: AuthenticatedUser) { return this.learning.mine(actor); }
  @Get("teacher/outcomes/learners") @Roles(Role.TEACHER) @Header("Cache-Control", "private, no-store") learners(@Query() q: WeakLearnersDto, @CurrentUser() actor: AuthenticatedUser) { return this.learning.learners(actor, q); }
  @Get("teacher/outcomes") @Roles(Role.TEACHER) taught(@Query() q: ClassOutcomesDto, @CurrentUser() actor: AuthenticatedUser) { return this.learning.taught(actor, q); }
}
