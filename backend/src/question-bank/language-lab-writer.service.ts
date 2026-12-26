import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { highestCost } from "../ai/ai-cost.service";
import { AiProviderRouterService } from "../ai/ai-provider-router.service";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { isLanguageSubject, LANGUAGE_SUBJECTS, problems } from "../student/language-lab.engine";
import { agreed, fromWriter, LANGUAGE_JOB, languageBudget, languageLimit, refused, solverPrompt, SOLVER_TOKENS, writable, writerPrompt, WRITER_TOKENS } from "../student/language-lab.writer.policy";
import { gradeNumber, subjectKey } from "../student/student-scope.policy";

const KIND = "language_activity" as const, EVERY = 5 * 60_000, ROUND = 12, FIRST = 3;
interface Input { grade: number; subject: string; outcome: string }

/**
 * Keeps the Language Lab filled without anyone approving anything. It chooses outcomes that have no activity,
 * queues them on the content library's worker, and publishes what passes the rules and a second, blind check.
 * It stops at the month's limit. Learners' names, answers and writing are never part of a request.
 */
@Injectable()
export class LanguageLabWriterService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger("LanguageLabWriter");
  private timer?: ReturnType<typeof setInterval>;
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly ai: AiProviderRouterService) {}

  onApplicationBootstrap() {
    const run = (what: () => Promise<unknown>) => void what().catch((e) => this.log.error(e instanceof Error ? e.message : "stopped"));
    run(async () => { await this.release(); await this.plan(); });
    this.timer = setInterval(() => run(() => this.plan()), EVERY);
    this.timer.unref();
  }
  onModuleDestroy() { clearInterval(this.timer); }
  private get on() { return this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") && languageLimit() > 0; }

  /** Nothing waits for a person any more: drafts that pass the rules are published, and finished writing is finished. */
  async release() {
    await this.db.language_Work.updateMany({ where: { status: "AWAITING_REVIEW" }, data: { status: "COMPLETED" } });
    const drafts = (await this.db.language_Activity.findMany({ where: { status: "DRAFT" } })).filter((d) => !problems(d.grade, d.subject, d.skill, d.body).length).map((d) => d.id);
    const stale = await this.curriculum.outdated(KIND, drafts), ready = drafts.filter((id) => !stale.has(id));
    if (ready.length) await this.db.language_Activity.updateMany({ where: { id: { in: ready }, status: "DRAFT" }, data: { status: "APPROVED" } });
    return ready.length;
  }

  /** Queues the next few activities: subjects with fewest first, grades with learners before others, one for each sub-strand. */
  async plan(now = new Date()) {
    if (!this.on) return 0;
    if (await this.db.contentLibraryJob.count({ where: { kind: LANGUAGE_JOB, status: { in: ["QUEUED", "RUNNING"] } } })) return 0;
    const owner = await this.db.user.findFirst({ where: { role: "PLATFORM_ADMIN", isActive: true }, orderBy: { id: "asc" }, select: { id: true } });
    if (!owner) return 0;
    const costs = await this.db.aiGenerationCost.findMany({ where: { budget_key: languageBudget(now) }, select: { actual_usd: true, estimated_usd: true } });
    const left = languageLimit() - costs.reduce((n, c) => n + Number(c.actual_usd ?? c.estimated_usd), 0), one = highestCost(16_000, WRITER_TOKENS) + highestCost(12_000, SOLVER_TOKENS);
    if (left < one) return 0;
    const recent = await this.db.contentLibraryJob.findMany({ where: { kind: LANGUAGE_JOB, status: "FAILED" }, orderBy: { updatedAt: "desc" }, select: { input: true, error: true, updatedAt: true } });
    // Not the outcome's fault, so it may be tried again.
    const outside = (e: string | null) => /^(AI generation failed|This request has used its budget|Worker interrupted)/.test(e ?? "");
    // The provider is down or out of credit: wait an hour rather than fail everything.
    if (recent.slice(0, 3).filter((r) => outside(r.error) && now.getTime() - r.updatedAt.getTime() < 3_600_000).length === 3) return 0;
    const skip = new Set(recent.filter((r) => !outside(r.error)).map((r) => (r.input as unknown as Input).outcome));

    const [approved, rows, traces, students] = await Promise.all([
      this.curriculum.approvedSubjects(), this.db.language_Activity.findMany({ select: { id: true, grade: true, subject: true, status: true } }),
      this.db.curriculumResourceProvenance.findMany({ where: { kind: KIND }, select: { resource_id: true, provenance: true } }), this.db.user.groupBy({ by: ["grade"], where: { role: "STUDENT", isActive: true }, _count: true }),
    ]);
    const key = (grade: number, subject: string) => `${grade}:${subjectKey(subject)}`, learners = new Set(students.map((s) => gradeNumber(s.grade)));
    const live = new Map<string, number>(), covered = new Map(traces.map((t) => [t.resource_id, (t.provenance as { outcomes?: { strand: string; sub_strand: string }[] }).outcomes ?? []]));
    const done = new Map<string, Set<string>>();
    for (const r of rows) {
      const k = key(r.grade, r.subject);
      if (r.status === "APPROVED") live.set(k, (live.get(k) ?? 0) + 1);
      // A withdrawn activity still counts, so the same idea is not written again.
      for (const o of covered.get(r.id) ?? []) done.set(k, (done.get(k) ?? new Set()).add(`${o.strand}|${o.sub_strand}`));
    }
    const wanted = [...new Map(approved.filter((a) => /^G\d+$/.test(a.level) && a.outcomes > 0 && isLanguageSubject(a.subject) && writable(a.subject)).map((a) => [key(Number(a.level.slice(1)), a.subject), { grade: Number(a.level.slice(1)), subject: a.subject }])).values()];
    const rank = (c: { grade: number; subject: string }) => { const n = live.get(key(c.grade, c.subject)) ?? 0; return [n < FIRST ? 0 : 1, learners.has(c.grade) ? 0 : 1, n, LANGUAGE_SUBJECTS[subjectKey(c.subject)].everyone ? 0 : 1, c.grade]; };
    const order = wanted.map((c) => ({ c, r: rank(c) })).sort((a, b) => { const i = a.r.findIndex((x, n) => x !== b.r[n]); return i < 0 ? 0 : a.r[i] - b.r[i]; });
    const jobs: Input[] = [], most = Math.min(ROUND, Math.floor(left / one));
    for (const { c } of order) {
      if (jobs.length >= most) break;
      const { sub_strands } = await this.curriculum.browse(`G${c.grade}`, c.subject), has = done.get(key(c.grade, c.subject));
      // After three outcomes of a sub-strand could not be used, the writer moves on to the next sub-strand.
      const outcome = sub_strands.filter((s) => !has?.has(`${s.strand}|${s.sub_strand}`) && s.ids.filter((id) => skip.has(id)).length < 3).map((s) => s.ids.find((id) => !skip.has(id))).find(Boolean);
      if (outcome) jobs.push({ grade: c.grade, subject: c.subject, outcome });
    }
    if (!jobs.length) return 0;
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('language-lab-writer'))`;
      if (await tx.contentLibraryJob.count({ where: { kind: LANGUAGE_JOB, status: { in: ["QUEUED", "RUNNING"] } } })) return 0;
      await tx.contentLibraryJob.createMany({ data: jobs.map((j) => ({ kind: LANGUAGE_JOB, input: j as unknown as Prisma.InputJsonObject, createdById: owner.id })) });
      return jobs.length;
    });
  }

  /** Writes, checks and publishes one activity. */
  async process(job: { id: string; input: unknown }, actor: Pick<AuthenticatedUser, "id">) {
    if (!this.on) throw new UnprocessableEntityException("The Language Lab writer is switched off.");
    const { grade, subject, outcome } = job.input as Input;
    const existing = (await this.db.language_Activity.findMany({ where: { grade }, select: { title: true, subject: true } })).filter((a) => subjectKey(a.subject) === subjectKey(subject)).map((a) => a.title);
    // Read now: approval may have been withdrawn since this was queued.
    const grounding = await this.curriculum.require({ grade, subject, outcomes: [outcome], resourceType: "PRACTICE_QUESTIONS", profile: "LS" }), wording = grounding.subStrands[0].outcomes[0];
    const ask = (prompt: string, tokens: number, step: string): Promise<AiGenerationResult> => this.ai.generateAssignment(prompt, { userId: actor.id, cost: { purpose: "LANGUAGE_LAB", item: `${job.id}:${step}`, budget: { key: languageBudget(), limit_usd: languageLimit() }, resources: 1 } }, { maxOutputTokens: tokens, timeoutMs: 180_000, thinking: false, maxRetries: 0 });
    let why = "";
    for (let round = 1; round <= 2; round++) {
      const result = await ask(writerPrompt(grade, subject, wording, grounding.text, existing, why || undefined), WRITER_TOKENS, `write-${round}`);
      const made = fromWriter(grade, subject, result.content);
      why = refused(grade, subject, made) || (existing.some((t) => t.toLowerCase() === made.title.toLowerCase()) ? "The title is already used." : "");
      if (why) continue;
      const before = made.body.items.length, body = agreed(made.body, (await ask(solverPrompt(grade, subject, made.body), SOLVER_TOKENS, `check-${round}`)).content);
      why = refused(grade, subject, { ...made, body });
      if (why) { why = `A second reader reached different answers to some questions. ${why}`; continue; }
      const id = await this.db.$transaction(async (tx) => {
        const row = await tx.language_Activity.create({ data: { grade, subject, skill: made.skill, title: made.title, body: body as unknown as Prisma.InputJsonObject, status: "APPROVED", created_by: actor.id } });
        await this.curriculum.record(KIND, [row.id], grounding, actor.id, tx, { result });
        await tx.auditLog.create({ data: { action: "language_lab.written", userId: actor.id, resource: `LanguageActivity:${row.id}`, metadata: { job: job.id, dropped: before - body.items.length } } });
        return row.id;
      });
      return { activityId: id, questions: body.items.length, dropped: before - body.items.length, attempts: round };
    }
    throw new UnprocessableEntityException(`Not usable after two attempts, so nothing was published. ${why}`.slice(0, 1500));
  }
}
