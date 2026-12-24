import { Controller, Get, Injectable, Query } from "@nestjs/common";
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

  private async progress(where: Prisma.SubmissionWhereInput): Promise<SubStrandProgress[]> {
    const answers = await this.db.answer.findMany({
      where: { submission: where, OR: [{ pointsAwarded: { not: null } }, { isCorrect: { not: null } }] },
      select: { questionId: true, isCorrect: true, pointsAwarded: true, question: { select: { points: true } }, submission: { select: { studentId: true } } },
      orderBy: { id: "desc" }, take: 20_000,
    });
    if (!answers.length) return [];
    const traces = await this.curriculum.traces("assignment_question", [...new Set(answers.map((a) => String(a.questionId)))]);
    type Group = Omit<SubStrandProgress, "percent" | "learners" | "state" | "outcomes" | "answers"> & { scores: number[]; learners: Set<number>; outcomes: Map<string, { text: string; scores: number[] }> };
    const groups = new Map<string, Group>();
    for (const a of answers) {
      const t = traces.get(String(a.questionId));
      // A question about several sub-strands says nothing certain about one of them.
      if (!t || new Set(t.outcomes.map((o) => o.sub_strand)).size !== 1) continue;
      const { strand, sub_strand } = t.outcomes[0], key = [t.level, t.subject, strand, sub_strand].join("|");
      const score = a.pointsAwarded !== null ? Math.min(1, Math.max(0, a.pointsAwarded / Math.max(1, a.question.points))) : a.isCorrect ? 1 : 0;
      const g = groups.get(key) ?? { level: t.level, subject: t.subject, strand, sub_strand, scores: [], learners: new Set<number>(), outcomes: new Map<string, { text: string; scores: number[] }>() };
      groups.set(key, g);
      g.scores.push(score);
      g.learners.add(a.submission.studentId);
      const only = t.outcomes.length === 1 ? t.outcomes[0] : null;
      if (only?.text) {
        const o = g.outcomes.get(only.id) ?? { text: only.text, scores: [] as number[] };
        g.outcomes.set(only.id, o);
        o.scores.push(score);
      }
    }
    const percent = (s: number[]) => Math.round((s.reduce((n, x) => n + x, 0) / s.length) * 100);
    return [...groups.values()].map(({ scores, learners, outcomes, ...g }) => ({
      ...g, answers: scores.length, percent: percent(scores), learners: learners.size, state: masteryState(scores.length, percent(scores)),
      outcomes: [...outcomes.values()].map((o) => ({ text: o.text, answers: o.scores.length, percent: percent(o.scores) })).sort((a, b) => a.percent - b.percent),
    })).sort((a, b) => a.subject.localeCompare(b.subject) || a.percent - b.percent);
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
  @Get("teacher/outcomes") @Roles(Role.TEACHER) taught(@Query() q: ClassOutcomesDto, @CurrentUser() actor: AuthenticatedUser) { return this.learning.taught(actor, q); }
}
