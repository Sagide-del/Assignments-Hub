import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { FeatureLinkDto, LINK_TARGETS, LinkTarget } from "./registry.dto";

/** Table behind each target and whether its key is a number. Labels come from the column named here. */
const TARGETS: Record<LinkTarget, { model: string; label: string; numeric: boolean }> = {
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
  constructor(private readonly db: PrismaService) {}

  async list(page: number) {
    const pageSize = 50;
    const select = Object.fromEntries(LINK_TARGETS.map((t) => [t, { select: { id: true, [TARGETS[t].label]: true } }]));
    const [total, rows] = await Promise.all([
      this.db.curriculumFeatureLink.count(),
      this.db.curriculumFeatureLink.findMany({
        include: { ...select, review: { select: { fingerprint: true, candidate_id: true, status: true, details: true } } } as any,
        orderBy: { id: "desc" }, skip: (page - 1) * pageSize, take: pageSize,
      }) as Promise<any[]>,
    ]);
    return {
      page, pageSize, total,
      items: rows.map((r) => {
        const target = LINK_TARGETS.find((t) => r[t])!;
        return {
          id: r.id, target, target_id: String(r[target].id), title: r[target][TARGETS[target].label],
          candidate: r.review.candidate_id, fingerprint: r.review.fingerprint,
          outcome: r.review.details?.outcome ?? null, active: r.review.status === "APPROVED",
          created_by: r.created_by_name, created_at: r.created_at,
        };
      }),
    };
  }

  async add(dto: FeatureLinkDto, actor: AuthenticatedUser) {
    const target = TARGETS[dto.target];
    if (target.numeric && !/^[1-9]\d{0,8}$/.test(dto.target_id)) throw new BadRequestException("Give the numeric ID of the content.");
    const id = target.numeric ? Number(dto.target_id) : dto.target_id;
    try {
      return await this.db.$transaction(async (tx) => {
        // Shared lock: the outcome cannot be withdrawn while it is being linked.
        const [review] = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM curriculum_review WHERE fingerprint = ${dto.fingerprint} AND candidate_id = ${dto.candidate}
            AND status = 'APPROVED' FOR SHARE`;
        if (!review) throw new BadRequestException("Only approved learning outcomes can be linked.");
        if (!(await (tx as any)[target.model].findUnique({ where: { id }, select: { id: true } })))
          throw new NotFoundException("That content does not exist.");
        const link = await tx.curriculumFeatureLink.create({
          data: { review_id: review.id, [`${dto.target}_id`]: id, created_by: actor.id, created_by_name: actor.name },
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

  async remove(id: number, actor: AuthenticatedUser) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.curriculumFeatureLink.deleteMany({ where: { id } });
      if (!count) throw new NotFoundException("Link not found.");
      await tx.auditLog.create({ data: { action: "curriculum.link_removed", userId: actor.id, resource: `CurriculumFeatureLink:${id}` } });
      return { deleted: true };
    });
  }
}
