import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Language_Activity, Language_Work, Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { allowedAssignmentSubject } from "./assignment-subjects";
import { Body, cleanAnswers, forLearner, isLanguageSubject, LANGUAGE_SUBJECTS, mark, unanswered } from "./language-lab.engine";
import { StudentScope, subjectKey } from "./student-scope.policy";
import { StudentScopeService } from "./student-scope.service";

export const ACTIVITY_KIND = "language_activity" as const;
const json = (v: unknown) => v as Prisma.InputJsonObject;
const bodyOf = (v: Prisma.JsonValue) => v as unknown as Body;
type Source = { outcome: string; strand: string; subStrand: string; version: string; title: string | null; pages: string | null };

@Injectable()
export class LanguageLabService {
  constructor(private readonly db: PrismaService, private readonly scopes: StudentScopeService, private readonly curriculum: CurriculumGroundingService) {}

  /**
   * Language subjects of this learner, by enrolment and never by pathway. English and Kiswahili are
   * compulsory at every grade. A junior learner's record does not say which optional language they
   * take, so those the grade offers are listed as optional.
   */
  subjects(scope: StudentScope) {
    const everyone = Object.entries(LANGUAGE_SUBJECTS).filter(([, l]) => l.everyone).map(([k]) => k);
    const list = [...scope.subjects, ...(scope.assignment_subjects ?? [])].filter((s) => isLanguageSubject(s) && (everyone.includes(subjectKey(s)) || allowedAssignmentSubject(scope, s)));
    return [...new Map(list.map((s) => [subjectKey(s), s])).values()]
      .map((subject) => ({ subject, compulsory: everyone.includes(subjectKey(subject)), optional: scope.grade < 10 && !everyone.includes(subjectKey(subject)) }))
      .sort((a, b) => Number(b.compulsory) - Number(a.compulsory) || a.subject.localeCompare(b.subject));
  }

  private async enter(actor: AuthenticatedUser) {
    const scope = await this.scopes.getStudentScope(actor.id, actor.schoolId);
    const user = await this.db.user.findUnique({ where: { id: actor.id }, select: { isIndependentTrial: true, subscriptionExpiresAt: true, school: { select: { subscriptionStatus: true } } } });
    // The same rule as published modules, plus the learner's own expiry date when they have one.
    const active = user?.school?.subscriptionStatus === "ACTIVE" && !user.isIndependentTrial && !(user.subscriptionExpiresAt && user.subscriptionExpiresAt < new Date());
    return { scope, active, subjects: this.subjects(scope) };
  }

  /** Approved activities whose learning outcome is still approved and unchanged. */
  async live(where: Prisma.Language_ActivityWhereInput) {
    const rows = await this.db.language_Activity.findMany({ where: { ...where, status: "APPROVED" }, orderBy: [{ created_at: "asc" }, { id: "asc" }] });
    if (!rows.length) return [];
    const [stale, sources] = await Promise.all([this.curriculum.outdated(ACTIVITY_KIND, rows.map((r) => r.id)), this.sources(rows.map((r) => r.id))]);
    return rows.flatMap((r) => { const source = sources.get(r.id); return source && !stale.has(r.id) ? [{ row: r, source }] : []; })
      .sort((a, b) => a.source.strand.localeCompare(b.source.strand, "en", { numeric: true }) || a.source.subStrand.localeCompare(b.source.subStrand, "en", { numeric: true }));
  }
  /** The reviewed outcome behind each activity. One without a usable outcome is absent, so it is never shown. */
  async sources(ids: string[]): Promise<Map<string, Source>> {
    const [rows, traces] = await Promise.all([
      this.db.curriculumResourceProvenance.findMany({ where: { kind: ACTIVITY_KIND, resource_id: { in: ids } }, select: { resource_id: true, provenance: true } }),
      this.curriculum.traces(ACTIVITY_KIND, ids),
    ]);
    return new Map(rows.flatMap((r) => {
      const o = traces.get(r.resource_id)?.outcomes[0], p = r.provenance as unknown as { curriculum_version: string; sources: { title: string | null; pages: string }[] };
      return o?.text ? [[r.resource_id, { outcome: o.text, strand: o.strand, subStrand: o.sub_strand, version: p.curriculum_version, title: p.sources[0]?.title ?? null, pages: p.sources[0]?.pages || null }] as const] : [];
    }));
  }

  /** True when the learner has something to open, so a menu never leads to an empty lab. */
  async hasActivities(actor: AuthenticatedUser) {
    const { scope, active, subjects } = await this.enter(actor);
    return active && (await this.live({ grade: scope.grade, subject: { in: await this.names(scope.grade, subjects.map((s) => s.subject)) } })).length > 0;
  }
  /** Stored spellings of these subjects at this grade. */
  private async names(grade: number, subjects: string[]) {
    const wanted = new Set(subjects.map(subjectKey));
    const stored = await this.db.language_Activity.findMany({ where: { grade }, select: { subject: true }, distinct: ["subject"] });
    return stored.map((s) => s.subject).filter((s) => wanted.has(subjectKey(s)));
  }

  async overview(actor: AuthenticatedUser) {
    const { scope, active, subjects } = await this.enter(actor);
    if (!active) return { grade: scope.grade, active, earlier: [], subjects: [] };
    const [approved, listed, live, work] = await Promise.all([
      this.curriculum.approvedSubjects(), this.curriculum.courses([`G${scope.grade}`]),
      this.names(scope.grade, subjects.map((s) => s.subject)).then((names) => this.live({ grade: scope.grade, subject: { in: names } })),
      this.db.language_Work.findMany({ where: { student_id: actor.id, school_id: actor.schoolId }, orderBy: { attempt: "asc" }, select: { id: true, activity_id: true, status: true, score: true, max_score: true, teacher_level: true, teacher_comment: true, submitted_at: true, activity: { select: { title: true, subject: true, grade: true } } } }),
    ]);
    const open = new Set(live.map((a) => a.row.id));
    return {
      grade: scope.grade, active,
      // Finished work stays with the learner after an activity is withdrawn or their grade changes.
      earlier: work.filter((w) => w.status !== "IN_PROGRESS" && !open.has(w.activity_id)).map((w) => ({ id: w.id, ...w.activity, score: w.score, maxScore: w.max_score, teacherLevel: w.teacher_level, teacherComment: w.teacher_comment, submittedAt: w.submitted_at })),
      subjects: subjects.map((s) => {
        const key = subjectKey(s.subject), same = (x: { subject: string }) => subjectKey(x.subject) === key;
        const outcomes = approved.filter((a) => a.level === `G${scope.grade}` && same(a)).reduce((n, a) => n + a.outcomes, 0);
        const activities = live.filter((a) => same(a.row)).map(({ row, source }) => ({
          id: row.id, title: row.title, skill: row.skill, strand: source.strand, subStrand: source.subStrand,
          languageName: bodyOf(row.body).languageName ?? LANGUAGE_SUBJECTS[key].name, questions: bodyOf(row.body).items.length, progress: summary(work.filter((w) => w.activity_id === row.id)),
        }));
        return {
          ...s, activities,
          // READY, or exactly what is still missing.
          coverage: activities.length ? "READY" : outcomes ? "NO_ACTIVITIES" : listed.some(same) ? "AWAITING_REVIEW" : "NOT_LISTED",
          outcomes, covered: new Set(live.filter((a) => same(a.row)).map((a) => a.source.outcome)).size,
          completed: activities.filter((a) => a.progress.completed > 0).length, next: nextActivity(activities),
        };
      }),
    };
  }

  private async open(id: string, actor: AuthenticatedUser) {
    const { scope, active, subjects } = await this.enter(actor);
    if (!active) throw new ForbiddenException("An active subscription is needed for the Language Lab.");
    const [found] = await this.live({ id });
    if (!found) throw new NotFoundException("This activity is not available.");
    if (found.row.grade !== scope.grade || !subjects.some((s) => subjectKey(s.subject) === subjectKey(found.row.subject))) throw new ForbiddenException("This activity is not for your grade and subjects.");
    return { ...found, scope };
  }
  /** Writing is sent to a teacher only when this learner's school has one for the subject and stream. */
  private async hasTeacher(scope: StudentScope, subject: string) {
    if (!scope.stream) return false;
    const rows = await this.db.teacherAssignment.findMany({ where: { school_id: scope.school_id, stream: { school_id: scope.school_id, name: scope.stream, grade: `Grade ${scope.grade}` }, teacher: { is: { role: "TEACHER", isActive: true, schoolId: scope.school_id } } }, select: { subject: true } });
    return rows.some((r) => subjectKey(r.subject) === subjectKey(subject));
  }

  async activity(id: string, actor: AuthenticatedUser) {
    const { row, source, scope } = await this.open(id, actor);
    const [work, teacher] = await Promise.all([this.db.language_Work.findMany({ where: { activity_id: id, student_id: actor.id, school_id: actor.schoolId }, orderBy: { attempt: "asc" } }), this.hasTeacher(scope, row.subject)]);
    const current = work.find((w) => w.status === "IN_PROGRESS"), last = work.filter((w) => w.status !== "IN_PROGRESS").pop();
    return {
      ...this.head(row, source), content: forLearner(bodyOf(row.body)), teacherReview: teacher && bodyOf(row.body).items.some((q) => q.type === "WRITE"),
      work: current ? this.view(current) : null, last: last ? this.view(last) : null, progress: summary(work),
    };
  }
  private head(row: Language_Activity, source: Source) {
    const known = LANGUAGE_SUBJECTS[subjectKey(row.subject)], body = bodyOf(row.body);
    return { id: row.id, grade: row.grade, subject: row.subject, skill: row.skill, title: row.title, version: row.version, source, languageName: body.languageName ?? known.name, languageTag: body.languageTag ?? known.tag };
  }
  /** Answers and explanations are added only after the attempt is finished. */
  private view(w: Language_Work) {
    const body = bodyOf(w.snapshot), done = w.status !== "IN_PROGRESS";
    return {
      id: w.id, attempt: w.attempt, status: w.status, revision: w.revision, answers: w.answers, content: forLearner(body), savedAt: w.saved_at, submittedAt: w.submitted_at,
      ...(done ? { score: w.score, maxScore: w.max_score, results: mark(body, w.answers as Record<string, unknown>).items, next: body.next, teacherLevel: w.teacher_level, teacherComment: w.teacher_comment } : {}),
    };
  }

  /** Resumes the attempt in hand, or starts a new one. Finished attempts are never changed. */
  async start(id: string, actor: AuthenticatedUser) {
    const { row } = await this.open(id, actor);
    for (let round = 0; ; round++) {
      const work = await this.db.language_Work.findMany({ where: { activity_id: id, student_id: actor.id }, orderBy: { attempt: "desc" } });
      const current = work.find((w) => w.status === "IN_PROGRESS" && w.school_id === actor.schoolId);
      if (current) return this.view(current);
      try {
        return this.view(await this.db.language_Work.create({ data: { activity_id: id, student_id: actor.id, school_id: actor.schoolId, attempt: (work[0]?.attempt ?? 0) + 1, activity_version: row.version, snapshot: row.body as Prisma.InputJsonObject } }));
      } catch (e) {
        // Two tabs started together: use the one that won.
        if (round || !(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== "P2002") throw e;
      }
    }
  }
  private async mine(workId: string, actor: AuthenticatedUser) {
    const work = await this.db.language_Work.findFirst({ where: { id: workId, student_id: actor.id, school_id: actor.schoolId } });
    if (!work) throw new NotFoundException("This work was not found.");
    const { row, scope } = await this.open(work.activity_id, actor);
    return { work, row, scope };
  }
  private async write(work: Language_Work, revision: number, data: Prisma.Language_WorkUpdateManyMutationInput) {
    const { count } = await this.db.language_Work.updateMany({ where: { id: work.id, status: "IN_PROGRESS", revision }, data: { ...data, revision: { increment: 1 }, saved_at: new Date() } });
    if (!count) throw new ConflictException("This work was changed in another tab or device. Reload to see the latest copy.");
    return this.view(await this.db.language_Work.findUniqueOrThrow({ where: { id: work.id } }));
  }
  async save(workId: string, revision: number, answers: unknown, actor: AuthenticatedUser) {
    const { work } = await this.mine(workId, actor);
    return this.write(work, revision, { answers: json(cleanAnswers(bodyOf(work.snapshot), answers)) });
  }
  async submit(workId: string, revision: number, answers: unknown, actor: AuthenticatedUser) {
    const { work, row, scope } = await this.mine(workId, actor), body = bodyOf(work.snapshot);
    const clean = cleanAnswers(body, answers), left = unanswered(body, clean);
    if (left.length) throw new BadRequestException(`Finish question ${left.join(", ")} first.`);
    const { score, max } = mark(body, clean), review = body.items.some((q) => q.type === "WRITE") && (await this.hasTeacher(scope, row.subject));
    return this.write(work, revision, { answers: json(clean), status: review ? "AWAITING_REVIEW" : "COMPLETED", submitted_at: new Date(), ...(max ? { score, max_score: max } : {}) });
  }
}

export interface Progress { started: boolean; completed: number; best: { score: number; max: number } | null; awaitingReview: boolean; teacherLevel: string | null }
/** Only finished attempts count. An activity with nothing to mark has no score. */
function summary(work: Pick<Language_Work, "status" | "score" | "max_score" | "teacher_level">[]): Progress {
  const done = work.filter((w) => w.status !== "IN_PROGRESS"), marked = done.filter((w) => w.max_score);
  const best = marked.reduce<(typeof marked)[number] | null>((a, b) => (!a || b.score! / b.max_score! > a.score! / a.max_score! ? b : a), null);
  const reviewed = done.filter((w) => w.teacher_level).pop();
  return { started: work.some((w) => w.status === "IN_PROGRESS"), completed: done.length, best: best && { score: best.score!, max: best.max_score! }, awaitingReview: done.some((w) => w.status === "AWAITING_REVIEW"), teacherLevel: reviewed?.teacher_level ?? null };
}
/** Started work first, then the next new activity in curriculum order, then one worth trying again. */
function nextActivity(list: { id: string; progress: Progress }[]) {
  const pick = (reason: "RESUME" | "START" | "AGAIN", test: (p: Progress) => boolean) => { const a = list.find((x) => test(x.progress)); return a ? { id: a.id, reason } : null; };
  return pick("RESUME", (p) => p.started) ?? pick("START", (p) => !p.completed) ?? pick("AGAIN", (p) => !!p.best && p.best.score / p.best.max < 0.7);
}
