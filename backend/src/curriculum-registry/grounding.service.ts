import { Injectable, Logger, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma, WorkspaceProfile } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { CurriculumProvenance, guidanceGaps, unsuitable } from "./alignment.policy";
import { CurriculumAlignmentService, CurriculumCoverageError } from "./alignment.service";
import { TEACHER_EDUCATION_LEVEL } from "./eligibility.service";
import { bySubStrand, curriculumBlock, selectOutcomes } from "./grounding.policy";

export type GeneratedKind = "question" | "module" | "scheme" | "lesson_plan" | "lesson" | "ai_artifact" | "early_years_activity" | "document";
export interface GroundingRequest {
  /** A number, "Grade 10", "G10", "PP1" or "DTE". */
  grade: string | number;
  subject: string;
  strand?: string; subStrand?: string; topic?: string; outcomes?: string[];
  resourceType: string;
  profile: WorkspaceProfile;
  detail?: "FULL" | "OUTLINE";
}
export interface Grounding { text: string; provenance: CurriculumProvenance; subStrands: { strand: string; subStrand: string; outcomes: string[] }[] }

export function levelCode(grade: string | number): string | null {
  const s = String(grade).trim().toUpperCase();
  if (/^PP ?[12]$/.test(s)) return s.replace(" ", "");
  if (s === TEACHER_EDUCATION_LEVEL) return s;
  const n = Number(/^(?:GRADE|G)?\s*(\d{1,2})$/.exec(s)?.[1]);
  return n >= 1 && n <= 12 ? `G${n}` : null;
}

/**
 * The shared curriculum context for every generation pipeline. Only approved records are used,
 * through CurriculumAlignmentService. With CURRICULUM_CONTEXT_ENABLED off, or where a subject
 * has no approved records yet, a pipeline gets null and works exactly as it did before.
 */
@Injectable()
export class CurriculumGroundingService {
  private readonly log = new Logger(CurriculumGroundingService.name);
  constructor(
    private readonly db: PrismaService,
    private readonly alignment: CurriculumAlignmentService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  flag(name: "CURRICULUM_CONTEXT_ENABLED" | "CURRICULUM_GENERATION_ENABLED" | "CURRICULUM_PUBLISHING_ENABLED") {
    return (this.config?.get<string>(name) ?? process.env[name]) === "true";
  }

  /** For existing pipelines: context when there is some, otherwise null. It never stops a feature that works today. */
  async find(q: GroundingRequest): Promise<Grounding | null> {
    if (!this.flag("CURRICULUM_CONTEXT_ENABLED")) return null;
    try {
      return await this.require(q);
    } catch (e) {
      const reason = e instanceof CurriculumCoverageError ? `${e.code}` : e instanceof Error ? e.message : "unknown error";
      this.log.debug(`No curriculum context for ${q.grade} ${q.subject} (${q.resourceType}): ${reason}`);
      return null;
    }
  }

  /** For generation that must follow the curriculum: context, or a CurriculumCoverageError saying what is missing. */
  async require(q: GroundingRequest): Promise<Grounding> {
    const { base, picked } = await this.select(q);
    const { context, provenance } = await this.alignment.generationContext({ ...base, resourceType: q.resourceType, profile: q.profile, outcomes: picked.map((o) => o.id) }, "curriculum-context-1");
    const groups = bySubStrand(context.outcomes);
    return {
      text: curriculumBlock(context, groups, q.detail), provenance,
      subStrands: groups.map(({ strand, subStrand, outcomes }) => ({ strand, subStrand, outcomes })),
    };
  }

  /** The approved sub-strands a batch request covers, each with what still prevents generation. */
  async plan(q: GroundingRequest) {
    const { base, picked } = await this.select(q), instead = unsuitable(q.resourceType, base.level);
    if (instead) throw new CurriculumCoverageError("RESOURCE_TYPE_NOT_AVAILABLE", [q.resourceType, instead]);
    return {
      level: base.level,
      subStrands: bySubStrand(picked).map((g) => ({
        strand: g.strand, subStrand: g.subStrand, outcomes: g.ids, missing: guidanceGaps(q.resourceType, g.guidance).required,
      })),
    };
  }

  private async select(q: Omit<GroundingRequest, "resourceType" | "profile">) {
    const level = levelCode(q.grade);
    if (!level) throw new CurriculumCoverageError("SUBJECT_NOT_IN_REGISTRY");
    const audience = level === TEACHER_EDUCATION_LEVEL ? ("TEACHER_EDUCATION" as const) : ("SCHOOL" as const);
    const base = { audience, level, subject: q.subject };
    const all = (await this.alignment.context(base)).outcomes;
    const picked = q.outcomes?.length ? all.filter((o) => q.outcomes!.includes(o.id)) : selectOutcomes(all, q);
    if (!picked.length || (q.outcomes?.length && picked.length !== new Set(q.outcomes).size))
      throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", q.outcomes?.length ? q.outcomes : [q.subStrand ?? q.strand ?? q.topic ?? q.subject]);
    return { base, picked };
  }

  /** Records what a saved resource was written from. Call it only after the resource is stored. */
  async record(kind: GeneratedKind, ids: (string | number)[], grounding: Grounding | null | undefined, actorId?: number, tx: Prisma.TransactionClient = this.db) {
    if (!grounding || !ids.length) return;
    const { provenance } = grounding;
    await tx.curriculumResourceProvenance.deleteMany({ where: { kind, resource_id: { in: ids.map(String) } } });
    await tx.curriculumResourceProvenance.createMany({
      data: ids.map((id) => ({
        kind, resource_id: String(id), level: provenance.level, subject: provenance.subject,
        provenance: provenance as unknown as Prisma.InputJsonObject, created_by: actorId ?? null,
      })),
    });
  }

  async provenanceOf(kind: GeneratedKind, id: string | number) {
    const row = await this.db.curriculumResourceProvenance.findUnique({ where: { kind_resource_id: { kind, resource_id: String(id) } } });
    return row ? (row.provenance as unknown as CurriculumProvenance) : null;
  }

  /** A generated resource may be published only while the outcomes it was written from are still approved and unchanged. */
  async assertCurrent(kind: GeneratedKind, id: string | number) {
    const provenance = await this.provenanceOf(kind, id);
    if (provenance) await this.alignment.assertPublishable({ ...provenance, academic_review_status: "APPROVED" });
    return provenance;
  }
}
