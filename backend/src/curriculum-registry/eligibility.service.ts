import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { key, subjectKey } from "../student/student-scope.policy";
import { EligibleQueryDto } from "./registry.dto";

export const TEACHER_EDUCATION_LEVEL = "DTE";
export interface EligibleOutcome {
  fingerprint: string; id: string; course: string; level: string; subject: string;
  strand: string; subStrand: string; outcome: string; edition: string; page: number;
}
/** An eligible outcome with what its reviewers recorded. Used inside this module. */
export interface ApprovedOutcome extends EligibleOutcome {
  version: number; details: Record<string, string>; course_details: Record<string, string>; edition_details: Record<string, string>;
  edition_title: string | null; preview_url: string; imported_at: Date;
}
const APPROVED = Prisma.sql`
      FROM curriculum_review cr
      JOIN curriculum_import_candidate c ON c.fingerprint = cr.fingerprint AND c.id = cr.candidate_id
      JOIN curriculum_import_course k ON k.fingerprint = c.fingerprint AND k.id = c.course
      JOIN curriculum_import_subject s ON s.fingerprint = k.fingerprint AND s.id = k.subject
      JOIN curriculum_review kr ON kr.fingerprint = k.fingerprint AND kr.course_id = k.id AND kr.status = 'APPROVED'
      JOIN curriculum_review er ON er.fingerprint = c.fingerprint AND er.edition_id = c.edition
        AND er.status = 'APPROVED' AND er.rights_confirmed
      WHERE cr.status = 'APPROVED'`;

/**
 * The only supported way for generation or publishing to read registry content.
 * Outcome, subject and edition must all be approved now, with rights confirmed,
 * so withdrawing an edition removes its outcomes immediately.
 */
@Injectable()
export class CurriculumEligibilityService {
  constructor(private readonly db: PrismaService) {}

  async outcomes(q: EligibleQueryDto): Promise<EligibleOutcome[]> {
    return (await this.approved(q)).map(({ fingerprint, id, course, level, subject, strand, subStrand, outcome, edition, page }) =>
      ({ fingerprint, id, course, level, subject, strand, subStrand, outcome, edition, page }));
  }

  /** Review version of each listed outcome that is usable now. Anything absent is no longer approved. */
  async currentVersions(reviewIds: string[]): Promise<Map<string, number>> {
    if (!reviewIds.length) return new Map();
    const rows = await this.db.$queryRaw<{ id: string; version: number }[]>`SELECT cr.id, cr.version ${APPROVED} AND cr.id IN (${Prisma.join(reviewIds)})`;
    return new Map(rows.map((r) => [r.id, r.version]));
  }

  async approved({ audience, level, subject }: EligibleQueryDto): Promise<ApprovedOutcome[]> {
    if ((audience === "TEACHER_EDUCATION") !== (level === TEACHER_EDUCATION_LEVEL)) return [];
    const rows = await this.db.$queryRaw<(ApprovedOutcome & { source_subject: string })[]>`
      SELECT c.fingerprint, c.id, c.course, k.level, coalesce(kr.details->>'label', s.label) AS subject,
        s.label AS source_subject, cr.details->>'strand' AS strand, cr.details->>'subStrand' AS "subStrand",
        cr.details->>'outcome' AS outcome, c.edition, c.page_no AS page,
        cr.version, cr.details, kr.details AS course_details, er.details AS edition_details,
        (SELECT e.drive_title FROM curriculum_import_edition e WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) AS edition_title,
        (SELECT d.preview_url FROM curriculum_import_edition e JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
          WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) AS preview_url,
        (SELECT n.imported_at FROM curriculum_import_snapshot n WHERE n.fingerprint = c.fingerprint) AS imported_at
      ${APPROVED} AND k.level = ${level}
      ORDER BY c.fingerprint, c.course, c.page_no, c.ordinal`;
    // Teacher-education areas keep exact names; school subjects use known aliases.
    const match = audience === "TEACHER_EDUCATION" ? key : subjectKey;
    return rows
      .filter((r) => match(r.source_subject) === match(subject))
      .map(({ source_subject: _omit, ...row }) => row);
  }
}
