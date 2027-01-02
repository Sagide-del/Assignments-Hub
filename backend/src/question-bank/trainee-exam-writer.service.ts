import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AiProviderRouterService } from "../ai/ai-provider-router.service";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { ExamQuestion } from "../workspace/trainee-exam.policy";
import { PRIVATE, questionOf, rowOf } from "../workspace/trainee-exam.rows";
import { ENOUGH, EXAM_SOLVER_TOKENS, EXAM_WRITER_TOKENS, agreedQuestions, codePrefix, examBudget, examLimit, examSolverPrompt, examWriterPrompt, fromExamWriter, marked, shuffledAll, textOf, tidyTopic } from "../workspace/trainee-exam.writer.policy";

export interface ExamJobInput { subject: string; strand: string; topic: string; outcomes: string[] }

/** Writes one topic's examination questions once and saves them as drafts. Trainees only ever read what is saved, so an exam uses no AI. */
@Injectable()
export class TraineeExamWriterService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly ai: AiProviderRouterService) {}

  async process(job: { id: string; input: unknown }, actor: Pick<AuthenticatedUser, "id">) {
    if (!this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") || examLimit() <= 0) throw new UnprocessableEntityException("The exam writer is switched off.");
    const { subject, strand, topic, outcomes } = job.input as ExamJobInput, name = tidyTopic(topic);
    // Read now: approval may have been withdrawn since this was queued.
    const grounding = await this.curriculum.require({ grade: "DTE", subject, outcomes, resourceType: "SELF_ASSESSMENTS", profile: "DT" });
    const taken = (await this.db.questionBank.findMany({ where: { ...PRIVATE, subject, topic: name }, select: { config: true }, orderBy: { id: "desc" } })).map((r) => textOf(questionOf(r)));
    const ask = (prompt: string, tokens: number, step: string): Promise<AiGenerationResult> => this.ai.generateAssignment(prompt, { userId: actor.id, cost: { purpose: "TRAINEE_EXAM", item: `${job.id}:${step}`, budget: { key: examBudget(), limit_usd: examLimit() }, resources: 1 } }, { maxOutputTokens: tokens, timeoutMs: 180_000, thinking: false, maxRetries: 0 });
    let why = "", kept: ExamQuestion[] = [], result: AiGenerationResult | undefined, dropped = 0, round = 0;
    // A second attempt adds to what the first one gave, so nothing paid for is lost.
    while (round < 2 && marked(kept).length < ENOUGH) {
      round++;
      result = await ask(examWriterPrompt(subject, name, grounding.text, [...kept.map(textOf), ...taken], why || undefined), EXAM_WRITER_TOKENS, `write-${round}`);
      const made = fromExamWriter(result.content, tidyTopic(strand), name, [...kept.map(textOf), ...taken]), mixed = shuffledAll(made.questions, Math.random);
      const good = marked(mixed).length ? agreedQuestions(mixed, (await ask(examSolverPrompt(subject, mixed), EXAM_SOLVER_TOKENS, `check-${round}`)).content) : mixed;
      dropped += made.problems.length + mixed.length - good.length;
      why = [...made.problems, ...(good.length < mixed.length ? [`A second reader did not reach your answer on ${mixed.length - good.length} questions.`] : [])].join(" ").slice(0, 900);
      kept = [...kept, ...good.filter((q) => q.kind !== "WRITTEN" || !kept.some((k) => k.kind === "WRITTEN"))];
    }
    if (marked(kept).length < ENOUGH) throw new UnprocessableEntityException(`Not enough usable questions after two attempts, so nothing was saved. ${why}`.slice(0, 1500));
    const ids = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-exam-codes:${subject}`}))`;
      const last = Math.max(100, ...(await tx.questionBank.findMany({ where: { ...PRIVATE, subject }, select: { config: true } })).map((r) => Number(questionOf(r).code.split("-")[1]) || 0)), prefix = codePrefix(subject), out: number[] = [];
      for (const [i, q] of kept.entries()) out.push((await tx.questionBank.create({ data: { ...rowOf({ ...q, code: `${prefix}-${last + 1 + i}` }, topic), ...PRIVATE, subject, status: "GENERATED", generationBatchId: job.id, createdById: actor.id } })).id);
      await this.curriculum.record("question", out, grounding, actor.id, tx, { result });
      await tx.auditLog.create({ data: { action: "trainee_exam.written", userId: actor.id, resource: `TraineeExam:${subject}`.slice(0, 190), metadata: { job: job.id, topic: name, saved: out.length, dropped } as Prisma.InputJsonObject } });
      return out;
    }, { timeout: 30_000 });
    return { saved: ids.length, dropped, attempts: round };
  }
}
