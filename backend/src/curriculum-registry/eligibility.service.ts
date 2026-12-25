import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { key, subjectKey } from "../student/student-scope.policy";
import { outcomeKey } from "./design-pack";
import { DESIGN_SNAPSHOT } from "./design-import.service";
import { EligibleQueryDto } from "./registry.dto";

export const TEACHER_EDUCATION_LEVEL = "DTE";
export interface EligibleOutcome {
  fingerprint: string; id: string; course: string; level: string; subject: string;
  strand: string; subStrand: string; outcome: string; edition: string;
  /** Null when the source does not number its pages. */
  page: number | null;
}
/** An eligible outcome with what its reviewers recorded. Used inside this module. */
export interface ApprovedOutcome extends EligibleOutcome {
  version: number; details: Record<string, string>; course_details: Record<string, string>; edition_details: Record<string, string>;
  edition_title: string | null; preview_url: string; imported_at: Date;
}
/** Everything added to sub-strand n since its import; a later addition wins. */
const SUPPLEMENT = `coalesce((SELECT jsonb_object_agg(f.key, f.value ORDER BY x.id) FROM curriculum_supplement x, jsonb_each(x.fields) f
  WHERE x.fingerprint = n.fingerprint AND x.sub_strand = n.id), '{}'::jsonb)`;
export const supplement = Prisma.raw(SUPPLEMENT);
const SETTLED = (text: string) => `EXISTS (SELECT 1 FROM curriculum_supplement x WHERE x.fingerprint = n.fingerprint AND ${text} = ANY(x.resolved))`;
/** Reading problems and differences between copies of sub-strand n that nobody has settled from the source yet. */
export const openProblems = Prisma.raw(`(ARRAY(SELECT p FROM unnest(n.problems) p WHERE NOT EXISTS (SELECT 1 FROM curriculum_supplement x
  WHERE x.fingerprint = n.fingerprint AND x.sub_strand = n.id AND p = ANY(x.resolved)))
  || ARRAY(SELECT i.concern FROM curriculum_import_issue i WHERE i.fingerprint = n.fingerprint AND starts_with(i.id, n.course || '-') AND i.id ~ '-conflict-\\d+$'
    AND (starts_with(i.concern, n.name || ':') OR starts_with(i.concern, n.number || ' ' || n.name || ':')) AND NOT ${SETTLED("i.id")}))`);
/**
 * What a candidate says: the text read from its design, then supplements, then a reviewer's corrections.
 * Source rows never change and approved sub-strands take no supplement, so a review version still
 * identifies exactly what was approved.
 * Expects the aliases c (candidate), n (its sub-strand, may be null) and the given review alias.
 */
export const effectiveDetails = (review: string, candidate = "c") => Prisma.raw(`(CASE WHEN n.id IS NULL THEN '{}'::jsonb ELSE n.guidance
  || jsonb_strip_nulls(jsonb_build_object('strand', nullif(n.strand, ''), 'subStrand', n.name, 'outcome', ${candidate}.action_hint, 'guidancePages',
    CASE WHEN n.first_page IS NULL THEN 'not numbered in the source' WHEN n.last_page > n.first_page THEN n.first_page || '-' || n.last_page ELSE n.first_page::text END))
  || ${SUPPLEMENT} END
  || coalesce(${review}.details, '{}'::jsonb))`);
const APPROVED = Prisma.sql`
      FROM curriculum_review cr
      JOIN curriculum_import_candidate c ON c.fingerprint = cr.fingerprint AND c.id = cr.candidate_id
      LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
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

  /** Every level and subject with at least one usable outcome. */
  subjects() {
    return this.db.$queryRaw<{ level: string; subject: string; outcomes: number }[]>`SELECT k.level, coalesce(kr.details->>'label', s.label) AS subject, count(*)::int AS outcomes ${APPROVED} GROUP BY 1, 2 ORDER BY 1, 2`;
  }

  /** Subject names the curriculum lists at these levels, whether or not their outcomes are approved. */
  async courses(levels: string[]) {
    if (!levels.length) return [];
    return this.db.$queryRaw<{ level: string; subject: string }[]>`
      SELECT DISTINCT k.level, s.label AS subject FROM curriculum_import_course k JOIN curriculum_import_subject s ON s.fingerprint = k.fingerprint AND s.id = k.subject
      WHERE k.level IN (${Prisma.join(levels)}) AND k.fingerprint = ${DESIGN_SNAPSHOT} ORDER BY 1, 2`;
  }

  /** Approved wording of each outcome, by "fingerprint:id:version". An outcome that is no longer approved is absent. */
  async texts(refs: { fingerprint: string; id: string; version: number }[]): Promise<Map<string, string>> {
    if (!refs.length) return new Map();
    const rows = await this.db.$queryRaw<{ key: string; text: string }[]>`
      SELECT q.key, q.details->>'outcome' AS text FROM (SELECT c.fingerprint || ':' || c.id || ':' || cr.version AS key, ${effectiveDetails("cr")} AS details ${APPROVED} AND c.id IN (${Prisma.join([...new Set(refs.map((r) => r.id))])})) q`;
    const wanted = new Set(refs.map((r) => `${r.fingerprint}:${r.id}:${r.version}`));
    return new Map(rows.flatMap((r) => (wanted.has(r.key) && r.text ? [[r.key, r.text] as const] : [])));
  }

  async approved({ audience, level, subject }: EligibleQueryDto): Promise<ApprovedOutcome[]> {
    if ((audience === "TEACHER_EDUCATION") !== (level === TEACHER_EDUCATION_LEVEL)) return [];
    // Teacher-education areas keep exact names; school subjects use known aliases.
    const match = audience === "TEACHER_EDUCATION" ? key : subjectKey;
    // Only this subject's courses are read: a whole approved grade is thousands of outcomes.
    const courses = await this.db.curriculumImportCourse.findMany({ where: { level }, select: { id: true, subject_ref: { select: { label: true } } } });
    const mine = [...new Set(courses.filter((c) => match(c.subject_ref.label) === match(subject)).map((c) => c.id))];
    if (!mine.length) return [];
    const rows = await this.db.$queryRaw<(ApprovedOutcome & { source_subject: string; source_state: string | null; page_no: number; ordinal: number })[]>`
      SELECT q.*, q.details->>'strand' AS strand, q.details->>'subStrand' AS "subStrand", q.details->>'outcome' AS outcome FROM (
      SELECT c.fingerprint, c.id, c.course, k.level, coalesce(kr.details->>'label', s.label) AS subject,
        s.label AS source_subject, c.edition, CASE WHEN n.id IS NULL THEN c.page_no ELSE n.first_page END AS page, c.page_no, c.ordinal,
        cr.version, ${effectiveDetails("cr")} AS details,
        jsonb_strip_nulls(jsonb_build_object('pathway', k.pathway, 'track', k.track)) || kr.details AS course_details,
        (SELECT jsonb_strip_nulls(jsonb_build_object('version', e.version, 'publication', e.publication)) FROM curriculum_import_edition e
          WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) || er.details AS edition_details,
        (SELECT e.source_state FROM curriculum_import_edition e WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) AS source_state,
        (SELECT e.drive_title FROM curriculum_import_edition e WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) AS edition_title,
        (SELECT d.preview_url FROM curriculum_import_edition e JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
          WHERE e.fingerprint = c.fingerprint AND e.id = c.edition) AS preview_url,
        (SELECT n.imported_at FROM curriculum_import_snapshot n WHERE n.fingerprint = c.fingerprint) AS imported_at
      ${APPROVED} AND k.level = ${level} AND k.id IN (${Prisma.join(mine)})) q
      ORDER BY q.fingerprint, q.course, q.page_no, q.ordinal`;
    // An outcome approved in KICD's own copy is not repeated from a transcription of the same version.
    const same = (r: (typeof rows)[number]) => JSON.stringify([r.fingerprint, r.course, r.edition_details.version ?? null, /^\d+(\.\d+)*/.exec(r.subStrand ?? "")?.[0].replace(/\.0$/, "") ?? outcomeKey(r.subStrand ?? ""), outcomeKey(r.outcome ?? "")]);
    const official = new Set(rows.filter((r) => r.source_state !== "TRANSCRIPTION").map(same));
    return rows
      .filter((r) => (r.source_state !== "TRANSCRIPTION" || !official.has(same(r))))
      .map(({ source_subject: _omit, source_state: _state, page_no: _page, ordinal: _ordinal, ...row }) => row);
  }
}
