import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { contentConflict, effectiveAlignment } from "./alignment.policy";
import { CAPABILITIES, linkableCapability } from "./capabilities";
import { CurriculumEligibilityService } from "./eligibility.service";
import { AssessLinkDto, FeatureLinkDto, LINK_TARGETS, LinkTarget } from "./registry.dto";

/** Table behind each target and whether its key is a number. Labels come from the column named here. */
type StoredTarget = Exclude<LinkTarget, "capability">;
const STORED = LINK_TARGETS.filter((t): t is StoredTarget => t !== "capability");
const TARGETS: Record<StoredTarget, { model: string; label: string; numeric: boolean }> = {
  lab: { model: "lab", label: "title", numeric: true },
  module: { model: "masterModule", label: "topic", numeric: false },
  assignment: { model: "assignment", label: "title", numeric: true },
  question: { model: "questionBank", label: "topic", numeric: true },
  skill_course: { model: "skillCourse", label: "title", numeric: true },
  csl_activity: { model: "cslActivity", label: "title", numeric: true },
  music_song: { model: "music_Song", label: "title", numeric: false },
  mnemonic_card: { model: "mnemonicCard", label: "title", numeric: true },
  lesson: { model: "lessonContent", label: "topic", numeric: false },
};

/**
 * Optional notes that an approved outcome is covered by content that already
 * exists. Nothing in the learner application reads them, so a missing or
 * removed link never hides a lab, assignment or course.
 */
@Injectable()
export class FeatureLinkService {
  constructor(private readonly db: PrismaService, private readonly eligibility: CurriculumEligibilityService) {}

  async list(page: number) {
    const pageSize = 50;
    const select = Object.fromEntries(STORED.map((t) => [t, { select: { id: true, [TARGETS[t].label]: true } }]));
    const [total, rows] = await Promise.all([
      this.db.curriculumFeatureLink.count(),
      this.db.curriculumFeatureLink.findMany({
        include: { ...select, review: { select: { fingerprint: true, candidate_id: true, status: true, details: true } } } as any,
        orderBy: { id: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      }) as Promise<any[]>,
    ]);
    const current = await this.eligibility.currentVersions(rows.map((r) => r.review_id));
    return {
      page, pageSize, total,
      items: rows.map((r) => {
        const target = STORED.find((t) => r[t]);
        return {
          id: r.id, target: target ?? "capability", target_id: target ? String(r[target].id) : r.capability,
          title: target ? r[target][TARGETS[target].label] : (CAPABILITIES.find((c) => c.key === r.capability)?.label ?? r.capability),
          alignment: effectiveAlignment(r, current.get(r.review_id) ?? null), note: r.note, assessed_by: r.assessed_by_name,
          candidate: r.review.candidate_id, fingerprint: r.review.fingerprint,
          outcome: r.review.details?.outcome ?? null, active: r.review.status === "APPROVED",
          created_by: r.created_by_name, created_at: r.created_at,
        };
      }),
    };
  }

  async add(dto: FeatureLinkDto, actor: AuthenticatedUser) {
    const target = dto.target === "capability" ? null : TARGETS[dto.target];
    if (!target && !linkableCapability(dto.target_id)) throw new NotFoundException("That tool does not exist.");
    if (target?.numeric && !/^[1-9]\d{0,8}$/.test(dto.target_id)) throw new BadRequestException("Give the numeric ID of the content.");
    const id = target?.numeric ? Number(dto.target_id) : dto.target_id;
    try {
      return await this.db.$transaction(async (tx) => {
        // Shared lock: the outcome cannot be withdrawn while it is being linked.
        const [review] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM curriculum_review WHERE fingerprint = ${dto.fingerprint} AND candidate_id = ${dto.candidate}
            AND status = 'APPROVED' FOR SHARE`;
        if (!review) throw new BadRequestException("Only approved learning outcomes can be linked.");
        if (target && !(await (tx as any)[target.model].findUnique({ where: { id }, select: { id: true } })))
          throw new NotFoundException("That content does not exist.");
        const link = await tx.curriculumFeatureLink.create({
          data: { review_id: review.id, [target ? `${dto.target}_id` : "capability"]: id, created_by: actor.id, created_by_name: actor.name },
        });
        await tx.auditLog.create({
          data: { action: "curriculum.link_added", userId: actor.id, resource: `CurriculumCANDIDATE:${dto.candidate}`, metadata: { target: dto.target, target_id: dto.target_id } },
        });
        return { id: link.id };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
        throw new ConflictException("This outcome is already linked to that content.");
      throw e;
    }
  }

  /**
   * Records a person's judgement of how well content fits an outcome. It holds only
   * for the approved outcome text they read, and never changes who can open the content.
   */
  async assess(id: number, dto: AssessLinkDto, actor: AuthenticatedUser) {
    const note = dto.note.trim();
    if (note.length < 5) throw new BadRequestException("Say what this judgement is based on.");
    return this.db.$transaction(async (tx) => {
      const found = await tx.curriculumFeatureLink.findUnique({ where: { id }, select: { review_id: true } });
      if (!found) throw new NotFoundException("Link not found.");
      // Shared lock, as when linking: the outcome cannot change while it is being judged.
      await tx.$queryRaw`SELECT id FROM curriculum_review WHERE id = ${found.review_id} FOR SHARE`;
      const select = Object.fromEntries(STORED.map((t) => [t, true]));
      const link: any = await tx.curriculumFeatureLink.findUnique({
        where: { id },
        include: { ...select, review: { include: { candidate: { include: { range: { include: { course_ref: { include: { subject_ref: true } } } } } } } } } as any,
      });
      if (!link) throw new NotFoundException("Link not found.");
      const version = (await this.eligibility.currentVersions([found.review_id])).get(found.review_id);
      if (dto.alignment !== "REQUIRES_REVIEW" && version === undefined)
        throw new BadRequestException("This outcome, its subject or its source is not approved now.");
      if (dto.alignment === "VERIFIED_ALIGNED" || dto.alignment === "PARTIALLY_ALIGNED") {
        const course = link.review.candidate.range.course_ref, stored = STORED.find((t) => link[t]);
        const subjects = stored ? [link[stored].subject] : (CAPABILITIES.find((c) => c.key === link.capability)?.subjects ?? [undefined]);
        const conflicts = subjects.map((subject: unknown) => contentConflict({ subject, grade: stored ? link[stored].grade : undefined }, course.level, course.subject_ref.label));
        if (conflicts.every(Boolean)) throw new BadRequestException(conflicts[0]!);
      }
      await tx.curriculumFeatureLink.update({
        where: { id },
        data: { alignment: dto.alignment, note, outcome_version: version ?? null, assessed_by: actor.id, assessed_by_name: actor.name, assessed_at: new Date() },
      });
      await tx.auditLog.create({ data: { action: "curriculum.link_assessed", userId: actor.id, resource: `CurriculumFeatureLink:${id}`, metadata: { from: link.alignment, to: dto.alignment, note } } });
      return { id, alignment: dto.alignment };
    });
  }

  async remove(id: number, actor: AuthenticatedUser) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.curriculumFeatureLink.deleteMany({ where: { id } });
      if (!count) throw new NotFoundException("Link not found.");
      await tx.auditLog.create({ data: { action: "curriculum.link_removed", userId: actor.id, resource: `CurriculumFeatureLink:${id}` } });
      return { deleted: true };
    });
  }
}
