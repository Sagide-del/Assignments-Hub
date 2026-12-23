import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { randomUUID } from "crypto";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { PrismaService } from "../prisma/prisma.service";
import { subjectKey } from "../student/student-scope.policy";
import { GUIDANCE_FIELDS } from "./alignment.policy";
import { ReviewAction, ReviewDecisionDto, ReviewEntity, ReviewStatus, ReviewTargetDto } from "./registry.dto";

/** Metadata an administrator may correct. Source rows themselves never change. */
export const CORRECTABLE: Record<ReviewEntity, readonly string[]> = {
  COURSE: ["label", "pathway", "track", "notes"],
  EDITION: ["title", "year", "version", "notes"],
  // Guidance is copied from the official design by a reviewer and approved together with its outcome.
  CANDIDATE: ["strand", "subStrand", "outcome", ...GUIDANCE_FIELDS, "guidancePages", "notes"],
};
const FROM: Record<ReviewAction, readonly ReviewStatus[]> = {
  APPROVE: ["PENDING"],
  REJECT: ["PENDING"],
  CORRECT: ["PENDING", "APPROVED"],
  WITHDRAW: ["APPROVED"],
  REOPEN: ["REJECTED", "WITHDRAWN"],
};
const TO: Record<ReviewAction, ReviewStatus> = {
  APPROVE: "APPROVED",
  REJECT: "REJECTED",
  // A correction to approved material must be approved again.
  CORRECT: "PENDING",
  WITHDRAW: "WITHDRAWN",
  REOPEN: "PENDING",
};
const COLUMN = { COURSE: "course_id", EDITION: "edition_id", CANDIDATE: "candidate_id" } as const;
type Details = Record<string, string>;
type Tx = Prisma.TransactionClient;

export const isBlockedSource = (state: string) => /block|unavailable|inaccessible/i.test(state);

@Injectable()
export class CurriculumReviewService {
  constructor(private readonly db: PrismaService) {}

  async history(target: ReviewTargetDto) {
    await this.source(this.db, target);
    const review = await this.db.curriculumReview.findFirst({
      where: { fingerprint: target.fingerprint, [COLUMN[target.type]]: target.id },
      include: { events: { orderBy: { id: "desc" }, take: 200 } },
    });
    return {
      status: review?.status ?? "PENDING",
      version: review?.version ?? 0,
      details: review?.details ?? {},
      reason: review?.reason ?? null,
      rightsConfirmed: review?.rights_confirmed ?? false,
      events: review?.events ?? [],
    };
  }

  async decide(dto: ReviewDecisionDto, actor: AuthenticatedUser) {
    const reason = dto.reason?.trim() || null;
    if (dto.action !== "CORRECT" && dto.corrections)
      throw new BadRequestException("Save corrections separately, then make the decision.");
    if (dto.rightsConfirmed !== undefined && !(dto.type === "EDITION" && dto.action === "APPROVE"))
      throw new BadRequestException("Usage rights are confirmed only when approving a source edition.");
    if (["REJECT", "WITHDRAW", "REOPEN"].includes(dto.action) && !reason)
      throw new BadRequestException("Give a reason for this decision.");

    return this.db.$transaction(async (tx) => {
      const source = await this.source(tx, dto);
      const column = COLUMN[dto.type];
      // The unique key makes concurrent first reviews share one row, then lock it.
      await tx.curriculumReview.createMany({
        data: [{ id: randomUUID(), fingerprint: dto.fingerprint, entity_type: dto.type, [column]: dto.id }],
        skipDuplicates: true,
      });
      const found = await tx.curriculumReview.findFirstOrThrow({
        where: { fingerprint: dto.fingerprint, [column]: dto.id },
        select: { id: true },
      });
      await tx.$queryRaw`SELECT id FROM curriculum_review WHERE id = ${found.id} FOR UPDATE`;
      const review = await tx.curriculumReview.findUniqueOrThrow({ where: { id: found.id } });
      if (review.version !== dto.expectedVersion)
        throw new ConflictException("Another administrator changed this record. Reload it before deciding.");
      if (!FROM[dto.action].includes(review.status))
        throw new ConflictException(`A ${review.status.toLowerCase()} record cannot be changed this way.`);

      const before = review.details as Details;
      let details = before;
      if (dto.action === "CORRECT") details = this.correct(dto, before, source);
      if (dto.action === "APPROVE") await this.assertApprovable(tx, dto, details, source, reason);

      const status = TO[dto.action];
      const rights = dto.type === "EDITION" && status === "APPROVED";
      const updated = await tx.curriculumReview.update({
        where: { id: review.id },
        data: {
          status, details, reason, rights_confirmed: rights, version: { increment: 1 },
          reviewed_by: actor.id, reviewed_at: new Date(),
        },
      });
      const changes = Object.fromEntries(
        [...new Set([...Object.keys(before), ...Object.keys(details)])]
          .filter((k) => before[k] !== details[k])
          .map((k) => [k, { from: before[k] ?? null, to: details[k] ?? null }]),
      );
      // Same transaction as the decision: no decision can exist without its record.
      await tx.curriculumReviewEvent.create({
        data: {
          review_id: review.id, action: dto.action, from_status: review.status, to_status: status, reason,
          changes: { ...changes, ...(rights ? { rightsConfirmed: true } : {}) },
          actor_id: actor.id, actor_name: actor.name,
        },
      });
      await tx.auditLog.create({
        data: {
          action: `curriculum.${dto.action.toLowerCase()}`, userId: actor.id,
          resource: `Curriculum${dto.type}:${dto.id}`, metadata: { fingerprint: dto.fingerprint, reason },
        },
      });
      return { status: updated.status, version: updated.version, details: updated.details };
    });
  }

  private async source(db: Tx | PrismaService, { type, fingerprint, id }: ReviewTargetDto): Promise<any> {
    const where = { fingerprint_id: { fingerprint, id } };
    const row =
      type === "COURSE"
        ? await db.curriculumImportCourse.findUnique({ where, include: { subject_ref: true, ranges: true } })
        : type === "EDITION"
          ? await db.curriculumImportEdition.findUnique({ where })
          : await db.curriculumImportCandidate.findUnique({ where });
    if (!row) throw new NotFoundException("Curriculum record not found.");
    return row;
  }

  private correct(dto: ReviewDecisionDto, before: Details, source: any): Details {
    const entries = Object.entries(dto.corrections ?? {});
    if (!entries.length) throw new BadRequestException("Provide at least one correction.");
    const next = { ...before };
    for (const [field, value] of entries) {
      if (!CORRECTABLE[dto.type].includes(field))
        throw new BadRequestException(`"${field}" cannot be corrected on this record.`);
      if (typeof value !== "string" || value.length > 4000)
        throw new BadRequestException(`"${field}" must be text of at most 4000 characters.`);
      const text = value.trim();
      if (text) next[field] = text;
      else delete next[field];
    }
    // Renaming one mathematics subject into the other would move its content.
    if (dto.type === "COURSE" && next.label) {
      const from = subjectKey(source.subject_ref.label), to = subjectKey(next.label);
      const maths = ["mathematics", "essentialmathematics"];
      if (from !== to && (maths.includes(from) || maths.includes(to)))
        throw new BadRequestException("Core and Essential Mathematics are different subjects and cannot be renamed into each other.");
    }
    return next;
  }

  private async approved(tx: Tx, fingerprint: string, column: "course_id" | "edition_id", ids: string[]) {
    // Locked so a concurrent withdrawal cannot slip between this check and commit.
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM curriculum_review
      WHERE fingerprint = ${fingerprint} AND status = 'APPROVED'
        AND ${Prisma.raw(`"${column}"`)} IN (${Prisma.join(ids)}) FOR SHARE`;
    return rows.length > 0;
  }

  private async assertApprovable(tx: Tx, dto: ReviewDecisionDto, details: Details, source: any, reason: string | null) {
    if (dto.type === "EDITION") {
      if (isBlockedSource(source.source_state))
        throw new BadRequestException("This source is blocked. Resolve access to the document first.");
      if (!source.preview_hash || !source.pages)
        throw new BadRequestException("This edition has no verified page count or fingerprint.");
      if (dto.rightsConfirmed !== true || !reason)
        throw new BadRequestException("Confirm usage rights and record the basis for them.");
      return;
    }
    if (dto.type === "COURSE") {
      const editions = source.ranges.map((r: { edition: string }) => r.edition);
      if (!editions.length || !(await this.approved(tx, dto.fingerprint, "edition_id", editions)))
        throw new BadRequestException("Approve a source edition for this subject first.");
      return;
    }
    if (!(await this.approved(tx, dto.fingerprint, "edition_id", [source.edition])))
      throw new BadRequestException("Approve this candidate's source edition first.");
    if (!(await this.approved(tx, dto.fingerprint, "course_id", [source.course])))
      throw new BadRequestException("Approve this candidate's subject first.");
    if (!details.strand || !details.subStrand || (details.outcome ?? "").length < 8)
      throw new BadRequestException("An extracted cue is not an outcome. Complete the strand, sub-strand and learning outcome first.");
    if (GUIDANCE_FIELDS.some((f) => details[f]) && !details.guidancePages)
      throw new BadRequestException("Give the source pages the guidance was copied from.");
  }
}
