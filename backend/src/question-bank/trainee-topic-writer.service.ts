import { Injectable, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AiProviderRouterService } from "../ai/ai-provider-router.service";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { PrismaService } from "../prisma/prisma.service";
import { examBudget, examLimit, tidyTopic, topicKey } from "../workspace/trainee-exam.writer.policy";
import { TOPIC_CHECK_TOKENS, TOPIC_WRITER_TOKENS, Topic, agreedCases, readTopic, topicCheckPrompt, topicWriterPrompt } from "../workspace/trainee-topic.policy";
import { TOPIC_ROWS, topicOf, topicRow } from "../workspace/trainee-topic.service";

/** Writes one five-stage topic once and saves it as a draft. Trainees only read what is saved, so studying uses no AI. */
@Injectable()
export class TraineeTopicWriterService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService, private readonly ai: AiProviderRouterService) {}

  async process(job: { id: string; input: unknown }, actor: Pick<AuthenticatedUser, "id">) {
    if (!this.curriculum.flag("CURRICULUM_GENERATION_ENABLED") || examLimit() <= 0) throw new UnprocessableEntityException("The topic writer is switched off.");
    const { subject, strand, topic, outcomes } = job.input as { subject: string; strand: string; topic: string; outcomes: string[] };
    // Read now: approval may have been withdrawn since this was queued.
    const grounding = await this.curriculum.require({ grade: "DTE", subject, outcomes, resourceType: "STUDY_GUIDES", profile: "DT" });
    const ask = (prompt: string, tokens: number, step: string): Promise<AiGenerationResult> => this.ai.generateAssignment(prompt, { userId: actor.id, cost: { purpose: "TRAINEE_EXAM", item: `${job.id}:${step}`, budget: { key: examBudget(), limit_usd: examLimit() }, resources: 1 } }, { maxOutputTokens: tokens, timeoutMs: 240_000, thinking: false, maxRetries: 0 });
    let why = "", lesson: Topic | undefined, result: AiGenerationResult | undefined, round = 0;
    while (round < 2 && !lesson) {
      round++;
      result = await ask(topicWriterPrompt(subject, tidyTopic(topic), grounding.text, why || undefined), TOPIC_WRITER_TOKENS, `write-${round}`);
      const made = readTopic(result.content);
      if (typeof made === "string") { why = made; continue; }
      const cases = agreedCases(made, (await ask(topicCheckPrompt(subject, made), TOPIC_CHECK_TOKENS, `check-${round}`)).content);
      if (cases.length) lesson = { ...made, cases }; else why = "A second reader did not agree with the effect of the choices in the cases.";
    }
    if (!lesson) throw new UnprocessableEntityException(`No usable topic after two attempts, so nothing was saved. ${why}`.slice(0, 1500));
    const saved = lesson, id = await this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`trainee-topic-rows:${subject}`}))`;
      if ((await tx.questionBank.findMany({ where: { ...TOPIC_ROWS, subject }, select: { config: true } })).some((r) => topicKey(topicOf(r).covers) === topicKey(topic))) return null;
      const row = await tx.questionBank.create({ data: { ...topicRow(subject, strand, topic, saved), status: "GENERATED", generationBatchId: job.id, createdById: actor.id } });
      await this.curriculum.record("question", [row.id], grounding, actor.id, tx, { result });
      await tx.auditLog.create({ data: { action: "trainee_topic.written", userId: actor.id, resource: `TraineeTopic:${row.id}`, metadata: { job: job.id, subject, cases: saved.cases.length } as Prisma.InputJsonObject } });
      return row.id;
    }, { timeout: 30_000 });
    return { saved: id ? 1 : 0, attempts: round };
  }
}
