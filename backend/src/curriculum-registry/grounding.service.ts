import { BadRequestException, Injectable, Logger, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Prisma, WorkspaceProfile } from "@prisma/client";
import { spendOf } from "../ai/ai-cost";
import { AiGenerationResult } from "../ai/interfaces/ai-provider.interface";
import { PrismaService } from "../prisma/prisma.service";
import { CurriculumProvenance, GENERATION_CONTRACT, guidanceGaps, unsuitable } from "./alignment.policy";
import { CurriculumAlignmentService, CurriculumCoverageError } from "./alignment.service";
import { TEACHER_EDUCATION_LEVEL } from "./eligibility.service";
import { Destination } from "./destinations";
import { bySubStrand, curriculumBlock, selectOutcomes } from "./grounding.policy";

export type GeneratedKind = "question" | "module" | "scheme" | "lesson_plan" | "lesson" | "ai_artifact" | "early_years_activity" | "document" | "form_question" | "assignment_question"
  | "language_activity" | "recall_card" | "skill_course" | "csl_log" | "report_remark";
export interface GroundingRequest {
  /** A number, "Grade 10", "G10", "PP1" or "DTE". */
  grade: string | number;
  subject: string;
  strand?: string; subStrand?: string; topic?: string; outcomes?: string[];
  /** One curriculum edition. The newest approved one when not given. */
  version?: string;
  resourceType: string;
  profile: WorkspaceProfile;
  detail?: "FULL" | "OUTLINE";
}
export interface Grounding { text: string; provenance: CurriculumProvenance; subStrands: { strand: string; subStrand: string; outcomes: string[]; ids: string[] }[] }

export interface ConfirmedSubject {
  level: string; subject: string; version: string | null; source: string | null;
  sub_strands: { strand: string; sub_strand: string; ids: string[]; outcomes: string[]; competencies: string | null; lessons: string | null; inquiry: string | null; experiences: string | null }[];
}

export const OUTDATED = "A learning outcome behind this content was withdrawn or changed. Review it against the current curriculum first.";
/** Asks for the one outcome each question assesses, so every question can be traced. */
export const outcomeRequest = (g: Grounding) => `\nAdd "outcome" to every question: the number of the one learning outcome it assesses.\n${g.subStrands.flatMap((s) => s.outcomes).map((o, i) => `${i + 1}. ${o}`).join("\n")}`;
export const outcomeAt = (g: Grounding, n: unknown) => (typeof n === "number" ? g.subStrands.flatMap((s) => s.ids)[n - 1] : undefined);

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
      subStrands: groups.map(({ strand, subStrand, outcomes, ids }) => ({ strand, subStrand, outcomes, ids })),
    };
  }

  approvedSubjects() { return this.alignment.subjects(); }
  courses(levels: string[]) { return this.alignment.courses(levels); }

  /** Confirmed outcomes of one subject, in order, for a teacher or trainee to read. Nothing confirmed gives an empty list. */
  async browse(level: string, subject: string): Promise<ConfirmedSubject> {
    try {
      const c = await this.alignment.context({ audience: level === TEACHER_EDUCATION_LEVEL ? "TEACHER_EDUCATION" : "SCHOOL", level, subject });
      const [source] = c.outcomes.map((o) => o.source);
      return { level, subject: c.subject, version: c.version, source: source.title, sub_strands: bySubStrand(c.outcomes).map((g) => ({ strand: g.strand, sub_strand: g.subStrand, ids: g.ids, outcomes: g.outcomes, competencies: g.guidance.coreCompetencies ?? null, lessons: g.guidance.lessonAllocation ?? null, inquiry: g.guidance.inquiryQuestions ?? null, experiences: g.guidance.learningExperiences ?? null })) };
    } catch (e) {
      if (e instanceof CurriculumCoverageError) return { level, subject, version: null, source: null, sub_strands: [] };
      throw e;
    }
  }

  /** One approved outcome as the source of a person's own activity. No guidance is needed, because nothing is generated. */
  async source(level: string, subject: string, outcomeId: string, resourceType: string, profile: WorkspaceProfile) {
    const c = await this.alignment.context({ audience: "SCHOOL", level, subject }), o = c.outcomes.find((x) => x.id === outcomeId);
    if (!o) throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", [outcomeId]);
    const provenance: CurriculumProvenance = {
      contract: GENERATION_CONTRACT, audience: c.audience, level: c.level, subject: c.subject, pathway: c.pathway, track: c.track, curriculum_version: c.version,
      outcomes: [{ fingerprint: o.fingerprint, id: o.id, version: o.version, strand: o.strand, sub_strand: o.subStrand }],
      sources: [{ edition: o.source.edition, title: o.source.title, url: o.source.url, pages: o.source.page ? String(o.source.page) : "" }],
      resource_type: resourceType, intended_profile: profile, generation_version: "written-by-a-person", academic_review_status: "DRAFT", publication_status: "UNPUBLISHED",
    };
    return { provenance };
  }

  /** The approved sub-strands a batch request covers, each with what still prevents generation. */
  async plan(q: GroundingRequest) {
    const { base, picked, context } = await this.select(q), instead = unsuitable(q.resourceType, base.level);
    if (instead) throw new CurriculumCoverageError("RESOURCE_TYPE_NOT_AVAILABLE", [q.resourceType, instead]);
    const groups = bySubStrand(picked), version = new Map(picked.map((o) => [o.id, o.version]));
    return {
      level: base.level, subject: context.subject, outline: curriculumBlock(context, groups, "OUTLINE").length,
      subStrands: groups.map((g) => ({
        strand: g.strand, subStrand: g.subStrand, outcomes: g.ids, missing: guidanceGaps(q.resourceType, g.guidance).required,
        characters: curriculumBlock(context, [g]).length, versions: g.ids.map((id) => `${id}:${version.get(id)}`),
      })),
    };
  }

  private async select(q: Omit<GroundingRequest, "resourceType" | "profile">) {
    const level = levelCode(q.grade);
    if (!level) throw new CurriculumCoverageError("SUBJECT_NOT_IN_REGISTRY");
    const audience = level === TEACHER_EDUCATION_LEVEL ? ("TEACHER_EDUCATION" as const) : ("SCHOOL" as const);
    const base = { audience, level, subject: q.subject, ...(q.version ? { version: q.version } : {}) };
    const context = await this.alignment.context(base), all = context.outcomes;
    const picked = q.outcomes?.length ? all.filter((o) => q.outcomes!.includes(o.id)) : selectOutcomes(all, q);
    // Chosen outcomes must belong to the strand and sub-strand sent with them.
    if (q.outcomes?.length && (q.strand || q.subStrand) && picked.some((o) => !selectOutcomes([o], { strand: q.strand, subStrand: q.subStrand }).length))
      throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", q.outcomes);
    if (!picked.length || (q.outcomes?.length && picked.length !== new Set(q.outcomes).size))
      throw new CurriculumCoverageError("OUTCOME_NOT_AVAILABLE", q.outcomes?.length ? q.outcomes : [q.subStrand ?? q.strand ?? q.topic ?? q.subject]);
    return { base, picked, context };
  }

  /**
   * Records what a saved resource was written from, and the model and cost when the AI's answer is given.
   * `outcome` names the one outcome a question assesses; without it the question keeps every outcome it was written from.
   * Call it only after the resource is stored.
   */
  async record(kind: GeneratedKind, ids: (string | number)[], grounding: Pick<Grounding, "provenance"> | null | undefined, actorId?: number, tx: Prisma.TransactionClient = this.db, made?: { result?: AiGenerationResult; destination?: Destination; outcome?: (index: number) => string | undefined }) {
    if (!grounding || !ids.length) return;
    const spend = made?.result && spendOf(made.result);
    const provenance: CurriculumProvenance = {
      ...grounding.provenance,
      ...(made?.destination ? { destination: made.destination } : {}),
      ...(spend ? { generation: { model: made!.result!.model, input_tokens: spend.input_tokens, output_tokens: spend.output_tokens, cost_usd: spend.cost_usd, resources: ids.length } } : {}),
    };
    const only = (i: number) => {
      const outcomes = provenance.outcomes.filter((o) => o.id === made?.outcome?.(i));
      return outcomes.length ? { ...provenance, outcomes } : provenance;
    };
    await tx.curriculumResourceProvenance.deleteMany({ where: { kind, resource_id: { in: ids.map(String) } } });
    await tx.curriculumResourceProvenance.createMany({
      data: ids.map((id, i) => ({
        kind, resource_id: String(id), level: provenance.level, subject: provenance.subject,
        provenance: only(i) as unknown as Prisma.InputJsonObject, created_by: actorId ?? null,
      })),
    });
  }

  async provenanceOf(kind: GeneratedKind, id: string | number) {
    const row = await this.db.curriculumResourceProvenance.findUnique({ where: { kind_resource_id: { kind, resource_id: String(id) } } });
    return row ? (row.provenance as unknown as CurriculumProvenance) : null;
  }

  /** Where each document was meant to appear, for those that say so. */
  async destinations(ids: string[]) {
    const rows = await this.db.curriculumResourceProvenance.findMany({ where: { kind: "document", resource_id: { in: ids } }, select: { resource_id: true, provenance: true } });
    return new Map(rows.flatMap((r) => { const d = (r.provenance as unknown as CurriculumProvenance).destination; return d ? [[r.resource_id, d] as const] : []; }));
  }

  /** The outcomes behind each resource that has a trace, with their approved text while they stay approved. */
  async traces(kind: GeneratedKind, ids: string[]) {
    const rows = ids.length ? await this.db.curriculumResourceProvenance.findMany({ where: { kind, resource_id: { in: ids } }, select: { resource_id: true, provenance: true } }) : [];
    const traces = rows.map((r) => [r.resource_id, r.provenance as unknown as CurriculumProvenance] as const);
    const wanted = traces.flatMap(([, p]) => p.outcomes);
    const text = await this.alignment.outcomeTexts(wanted);
    return new Map(traces.map(([id, p]) => [id, { level: p.level, subject: p.subject, outcomes: p.outcomes.map((o) => ({ id: o.id, strand: o.strand, sub_strand: o.sub_strand, text: text.get(`${o.fingerprint}:${o.id}:${o.version}`) ?? null })) }]));
  }

  /** The curriculum behind a resource, in words a reader can use. Outcome texts come from the approved records only. */
  async describe(kind: GeneratedKind, id: string | number) {
    const p = await this.provenanceOf(kind, id);
    if (!p) return null;
    const text = await this.alignment.outcomeTexts(p.outcomes);
    return {
      level: p.level, subject: p.subject, version: p.curriculum_version,
      sub_strands: [...new Map(p.outcomes.map((o) => [`${o.strand}|${o.sub_strand}`, { strand: o.strand, sub_strand: o.sub_strand }])).values()],
      outcomes: p.outcomes.flatMap((o) => text.get(`${o.fingerprint}:${o.id}:${o.version}`) ?? []),
    };
  }

  /** A generated resource may be published only while the outcomes it was written from are still approved and unchanged. */
  async assertCurrent(kind: GeneratedKind, id: string | number) {
    const provenance = await this.provenanceOf(kind, id);
    if (provenance) await this.alignment.assertPublishable({ ...provenance, academic_review_status: "APPROVED" });
    return provenance;
  }

  /** Those of the given resources whose outcomes were withdrawn or changed. Resources without a curriculum record are never listed. */
  async outdated(kind: GeneratedKind, ids: (string | number)[]): Promise<Set<string>> {
    const stale = new Set<string>(), groups = new Map<string, { id: string; p: CurriculumProvenance }[]>();
    const rows = ids.length ? await this.db.curriculumResourceProvenance.findMany({ where: { kind, resource_id: { in: ids.map(String) } }, select: { resource_id: true, provenance: true } }) : [];
    for (const r of rows) {
      const p = r.provenance as unknown as CurriculumProvenance, key = `${p.audience}|${p.level}|${p.subject}`;
      groups.set(key, [...(groups.get(key) ?? []), { id: r.resource_id, p }]);
    }
    for (const group of groups.values()) {
      const { audience, level, subject } = group[0].p, name = (o: { fingerprint: string; id: string; version: number }) => `${o.fingerprint}:${o.id}:${o.version}`;
      const all = [...new Map(group.flatMap((g) => g.p.outcomes).map((o) => [name(o), o])).values()];
      const bad = new Set((await this.alignment.validateReferences({ audience, level, subject }, all)).invalid.map(name));
      for (const g of group) if (!g.p.outcomes.length || g.p.outcomes.some((o) => bad.has(name(o)))) stale.add(g.id);
    }
    return stale;
  }

  /** For anything about to be published: refuses when an outcome behind it was withdrawn or changed. */
  async assertNoneOutdated(kind: GeneratedKind, ids: (string | number)[]) {
    const stale = await this.outdated(kind, ids);
    if (stale.size) throw new BadRequestException(OUTDATED);
  }

  /** Copies the curriculum record of draft or bank questions to the assignment questions made from them. Unknown references are ignored. */
  async carry(from: { kind: "form_question" | "question" | "document" | "assignment_question"; id: string; to: number }[], actorId: number, tx: Prisma.TransactionClient = this.db) {
    if (!from.length) return;
    const rows = await tx.curriculumResourceProvenance.findMany({ where: { OR: [
      { kind: "question", resource_id: { in: from.filter((f) => f.kind === "question").map((f) => f.id) } },
      { kind: "assignment_question", resource_id: { in: from.filter((f) => f.kind === "assignment_question").map((f) => f.id) } },
      { kind: "document", resource_id: { in: from.filter((f) => f.kind === "document").map((f) => f.id) } },
      { kind: "form_question", created_by: actorId, resource_id: { in: from.filter((f) => f.kind === "form_question").map((f) => f.id) } },
    ] } });
    const found = new Map(rows.map((r) => [`${r.kind}:${r.resource_id}`, r]));
    await tx.curriculumResourceProvenance.createMany({
      data: from.flatMap((f) => {
        const r = found.get(`${f.kind}:${f.id}`);
        return r ? [{ kind: "assignment_question", resource_id: String(f.to), level: r.level, subject: r.subject, provenance: r.provenance as Prisma.InputJsonObject, created_by: actorId }] : [];
      }),
    });
  }
}
