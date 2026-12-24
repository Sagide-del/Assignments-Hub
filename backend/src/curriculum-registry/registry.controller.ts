import { BadRequestException, Body, Controller, Delete, Get, Header, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { CurriculumAlignmentService } from "./alignment.service";
import { CAPABILITIES } from "./capabilities";
import { COMPLETENESS, COMPLETENESS_TOTALS } from "./completeness";
import { CurriculumEligibilityService, openProblems, supplement } from "./eligibility.service";
import { FeatureLinkService } from "./feature-link.service";
import { TEACHER_EDUCATION_LEVEL } from "./eligibility.service";
import { DesignImportService } from "./design-import.service";
import { validateRun } from "./import-baseline";
import {
  AlignmentQueryDto, AssessLinkDto, ContextQueryDto, DesignImportDto, DesignUploadDto, EligibleQueryDto, FeatureLinkDto, ReadinessDto, RegistryQueryDto,
  ReviewDecisionDto, ReviewTargetDto, RightsRecordDto, SubjectDecisionDto, ReviewBatchesDto, ReviewBriefDto, SubjectScopeDto, SuggestionQueryDto, SupplementImportDto,
} from "./registry.dto";
import { CurriculumReviewService } from "./review.service";
import { SupplementService } from "./supplement.service";

function pageNumber(value: string | undefined): number {
  if (value === undefined) return 1;
  if (!/^[1-9]\d{0,4}$/.test(value)) throw new BadRequestException("Page must be between 1 and 10000.");
  const page = Number(value);
  if (page > 10000) throw new BadRequestException("Page must be between 1 and 10000.");
  return page;
}

// Column names below are literals from this file; values are always bound.
const eq = (column: string, value: string | undefined) =>
  value === undefined || value === "" ? null : Prisma.sql`${Prisma.raw(column)} = ${value}`;
const statusIs = (value: string | undefined) =>
  value ? Prisma.sql`coalesce(r.status::text, 'PENDING') = ${value}` : null;
const area = (column: string, value: RegistryQueryDto["area"]) =>
  value === undefined ? null
    : value === "teacher-education" ? Prisma.sql`${Prisma.raw(column)} = ${TEACHER_EDUCATION_LEVEL}`
      : Prisma.sql`${Prisma.raw(column)} <> ${TEACHER_EDUCATION_LEVEL}`;
/** Plain text search: position() treats % and _ as ordinary characters. */
const has = (value: string | undefined, ...columns: string[]) => {
  const term = value?.trim();
  return term
    ? Prisma.sql`(${Prisma.join(columns.map((c) => Prisma.sql`position(lower(${term}) IN lower(coalesce(${Prisma.raw(c)}, ''))) > 0`), " OR ")})`
    : null;
};
const all = (...parts: (Prisma.Sql | null)[]) =>
  Prisma.join([Prisma.sql`TRUE`, ...parts.filter((p): p is Prisma.Sql => p !== null)], " AND ");
const REVIEW = Prisma.sql`coalesce(r.status::text, 'PENDING') AS status, coalesce(r.version, 0) AS version,
  coalesce(r.details, '{}'::jsonb) AS details, r.reason`;

@Controller("platform/curriculum")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PLATFORM_ADMIN)
export class CurriculumRegistryController {
  constructor(
    private readonly db: PrismaService,
    private readonly reviews: CurriculumReviewService,
    private readonly eligibility: CurriculumEligibilityService,
    private readonly links: FeatureLinkService,
    private readonly alignment: CurriculumAlignmentService,
    private readonly designs: DesignImportService,
    private readonly supplements: SupplementService,
  ) {}

  @Get("overview")
  @Header("Cache-Control", "private, no-store")
  async overview() {
    return this.db.$queryRaw`
      SELECT s.fingerprint, s.imported_at, s.verification_status,
        (SELECT count(*)::integer FROM curriculum_import_course c WHERE c.fingerprint = s.fingerprint) AS courses,
        (SELECT count(*)::integer FROM curriculum_import_candidate c WHERE c.fingerprint = s.fingerprint) AS candidate_outcomes,
        (SELECT count(*)::integer FROM curriculum_import_issue i WHERE i.fingerprint = s.fingerprint) AS issues,
        (SELECT coalesce(json_agg(json_build_object('type', r.entity_type, 'status', r.status, 'count', r.n)), '[]'::json)
          FROM (SELECT entity_type, status, count(*)::integer AS n FROM curriculum_review
            WHERE fingerprint = s.fingerprint GROUP BY 1, 2) r) AS reviews
      FROM curriculum_import_snapshot s ORDER BY s.imported_at DESC`;
  }

  @Get("coverage")
  @Header("Cache-Control", "private, no-store")
  async coverage() {
    return this.db.$queryRaw`
      SELECT c.fingerprint, c.level, l.stage, count(*)::integer AS courses,
        count(*) FILTER (WHERE EXISTS (SELECT 1 FROM curriculum_import_source_range x
          WHERE x.fingerprint = c.fingerprint AND x.course = c.id))::integer AS with_source,
        count(*) FILTER (WHERE r.status = 'APPROVED')::integer AS approved
      FROM curriculum_import_course c
      JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.course_id = c.id
      GROUP BY c.fingerprint, c.level, l.stage, l.sort_order ORDER BY c.fingerprint, l.sort_order`;
  }

  @Get("documents")
  @Header("Cache-Control", "private, no-store")
  async documents(@Query("page") page?: string) {
    const limit = 50;
    const offset = (pageNumber(page) - 1) * limit;
    const items = await this.db.$queryRaw`
      SELECT d.fingerprint, d.id, d.preview_url, e.source_state, e.rights_ok, e.pages
      FROM curriculum_import_document d
      LEFT JOIN curriculum_import_edition e ON e.fingerprint = d.fingerprint AND e.document = d.id
      ORDER BY d.fingerprint, d.id, e.id LIMIT ${limit} OFFSET ${offset}`;
    return { page: offset / limit + 1, pageSize: limit, items };
  }

  @Get("issues")
  @Header("Cache-Control", "private, no-store")
  async issues(@Query("page") page?: string) {
    const limit = 50;
    const offset = (pageNumber(page) - 1) * limit;
    const items = await this.db.$queryRaw`
      SELECT i.fingerprint, i.id, i.source_area, i.concern, i.resolution,
        (SELECT coalesce(max(x.note), 'Checked against the source.') FROM curriculum_supplement x WHERE x.fingerprint = i.fingerprint AND i.id = ANY(x.resolved) HAVING count(*) > 0) AS settled
      FROM curriculum_import_issue i ORDER BY i.fingerprint, i.id LIMIT ${limit} OFFSET ${offset}`;
    return { page: offset / limit + 1, pageSize: limit, items };
  }

  @Get("subjects")
  @Header("Cache-Control", "private, no-store")
  subjects(@Query() q: RegistryQueryDto) {
    return this.db.$queryRaw`
      SELECT s.fingerprint, s.id, s.label, s.domain, array_agg(c.level ORDER BY l.sort_order) AS levels
      FROM curriculum_import_subject s
      JOIN curriculum_import_course c ON c.fingerprint = s.fingerprint AND c.subject = s.id
      JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
      WHERE ${all(eq("s.fingerprint", q.fingerprint), eq("c.level", q.level))}
      GROUP BY s.fingerprint, s.id, s.label, s.domain ORDER BY s.label, s.fingerprint`;
  }

  @Get("courses")
  @Header("Cache-Control", "private, no-store")
  courses(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT c.fingerprint, c.id, c.level, s.label AS subject, s.domain, c.pathway, c.track, ${REVIEW},
        (SELECT coalesce(json_agg(json_build_object('edition', x.edition, 'firstPage', x.first_page, 'lastPage', x.last_page)), '[]'::json)
          FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id) AS sources,
        (SELECT count(*)::integer FROM curriculum_import_candidate k WHERE k.fingerprint = c.fingerprint AND k.course = c.id) AS candidates
      FROM curriculum_import_course c
      JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
      JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.course_id = c.id
      WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("c.level", q.level), eq("c.subject", q.subject), statusIs(q.status),
        area("c.level", q.area), has(q.search, "s.label", "c.id"))}
      ORDER BY c.fingerprint, l.sort_order, s.label, c.id`);
  }

  @Get("editions")
  @Header("Cache-Control", "private, no-store")
  editions(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT e.fingerprint, e.id, e.document, e.drive_title AS title, e.pages, e.preview_hash, e.source_state, e.version AS source_version, e.publication, e.usage_note,
        d.preview_url, ${REVIEW}, coalesce(r.rights_confirmed, false) AS rights_confirmed,
        (SELECT coalesce(json_agg(json_build_object('label', x.source_label, 'url', x.source_url, 'category', x.category)), '[]'::json)
          FROM curriculum_import_listing x WHERE x.fingerprint = e.fingerprint AND x.document = e.document) AS listings
      FROM curriculum_import_edition e
      JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
      LEFT JOIN curriculum_review r ON r.fingerprint = e.fingerprint AND r.edition_id = e.id
      WHERE ${all(eq("e.fingerprint", q.fingerprint), eq("e.id", q.edition), statusIs(q.status), has(q.search, "e.drive_title", "e.id"))}
      ORDER BY e.fingerprint, e.id`);
  }

  @Get("candidates")
  @Header("Cache-Control", "private, no-store")
  candidates(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT c.fingerprint, c.id, c.course, k.level, s.label AS subject, c.edition, c.page_no, c.ordinal,
        c.action_hint, d.preview_url, ${REVIEW},
        CASE WHEN n.id IS NULL THEN NULL ELSE json_build_object('number', n.number, 'strand', coalesce(${supplement}->>'strand', n.strand),
          'subStrand', coalesce(${supplement}->>'subStrand', n.name), 'outcome', c.action_hint, 'guidance', n.guidance || ${supplement},
          'firstPage', n.first_page, 'lastPage', n.last_page, 'problems', ${openProblems}) END AS extracted
      FROM curriculum_import_candidate c
      LEFT JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
      JOIN curriculum_import_course k ON k.fingerprint = c.fingerprint AND k.id = c.course
      JOIN curriculum_import_subject s ON s.fingerprint = k.fingerprint AND s.id = k.subject
      JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
      JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.candidate_id = c.id
      WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("k.level", q.level), eq("k.subject", q.subject),
        eq("c.course", q.course), eq("c.edition", q.edition), statusIs(q.status),
        area("k.level", q.area), has(q.search, "s.label", "c.action_hint", "c.id"))}
      ORDER BY c.fingerprint, c.course, c.page_no, c.ordinal, c.id`);
  }

  /** Incomplete records and source discrepancies found in the staged data. */
  @Get("gaps")
  @Header("Cache-Control", "private, no-store")
  gaps(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT * FROM (
        SELECT c.fingerprint, 'COURSE_WITHOUT_SOURCE' AS kind, c.id, c.level || ' ' || s.label AS label
        FROM curriculum_import_course c JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
        WHERE NOT EXISTS (SELECT 1 FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id)
        UNION ALL
        SELECT c.fingerprint, 'COURSE_WITHOUT_CANDIDATES', c.id, c.level || ' ' || s.label
        FROM curriculum_import_course c JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
        WHERE EXISTS (SELECT 1 FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id)
          AND NOT EXISTS (SELECT 1 FROM curriculum_import_candidate x WHERE x.fingerprint = c.fingerprint AND x.course = c.id)
        UNION ALL
        SELECT e.fingerprint, 'EDITION_INCOMPLETE', e.id, coalesce(e.drive_title, e.id) || ' (' || e.source_state || ')'
        FROM curriculum_import_edition e WHERE e.pages IS NULL OR e.preview_hash IS NULL
        UNION ALL
        SELECT e.fingerprint, 'PAGE_COUNT_MISMATCH', e.id,
          coalesce(e.drive_title, e.id) || ': ' || e.pages || ' pages stated, ' || count(p.page_no) || ' indexed'
        FROM curriculum_import_edition e
        LEFT JOIN curriculum_import_page p ON p.fingerprint = e.fingerprint AND p.edition = e.id
        WHERE e.pages IS NOT NULL AND e.version IS NULL GROUP BY e.fingerprint, e.id, e.drive_title, e.pages HAVING count(p.page_no) <> e.pages
        UNION ALL
        SELECT d.fingerprint, 'SHARED_DOCUMENT', d.id, string_agg(x.source_label, ' / ' ORDER BY x.source_label)
        FROM curriculum_import_document d
        JOIN curriculum_import_listing x ON x.fingerprint = d.fingerprint AND x.document = d.id
        GROUP BY d.fingerprint, d.id HAVING count(*) > 1
        UNION ALL
        SELECT d.fingerprint, 'DOCUMENT_NOT_LISTED', d.id, d.preview_url FROM curriculum_import_document d
        WHERE NOT EXISTS (SELECT 1 FROM curriculum_import_listing x WHERE x.fingerprint = d.fingerprint AND x.document = d.id)
      ) g WHERE ${all(eq("g.fingerprint", q.fingerprint), eq("g.kind", q.kind), has(q.search, "g.label", "g.id"))} ORDER BY g.kind, g.fingerprint, g.label, g.id`);
  }

  /** Review progress per grade and subject. Teacher-education areas use area=teacher-education. */
  @Get("coverage/subjects")
  @Header("Cache-Control", "private, no-store")
  subjectCoverage(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT c.fingerprint, c.id, c.level, l.stage, s.label AS subject, coalesce(r.status::text, 'PENDING') AS status,
        (SELECT count(*)::integer FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id) AS sources,
        k.candidates, k.approved, k.rejected, k.candidates - k.approved - k.rejected AS unverified
      FROM curriculum_import_course c
      JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
      JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.course_id = c.id
      CROSS JOIN LATERAL (SELECT count(*)::integer AS candidates,
          count(*) FILTER (WHERE kr.status = 'APPROVED')::integer AS approved,
          count(*) FILTER (WHERE kr.status = 'REJECTED')::integer AS rejected
        FROM curriculum_import_candidate x
        LEFT JOIN curriculum_review kr ON kr.fingerprint = x.fingerprint AND kr.candidate_id = x.id
        WHERE x.fingerprint = c.fingerprint AND x.course = c.id) k
      WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("c.level", q.level), eq("c.subject", q.subject), statusIs(q.status),
        area("c.level", q.area), has(q.search, "s.label"))}
      ORDER BY c.fingerprint, l.sort_order, s.label, c.id`);
  }

  /**
   * Content types, who they are for, and the courses in their part of the
   * curriculum. "ready" counts courses with an approved outcome; it publishes nothing.
   */
  @Get("resource-types")
  @Header("Cache-Control", "private, no-store")
  resourceTypes() {
    return this.db.$queryRaw`
      WITH course AS (
        -- One row per subject and level, whichever import holds it.
        SELECT c.level, lower(s.label) AS subject, c.level = ${TEACHER_EDUCATION_LEVEL} AS training,
          bool_or(EXISTS (SELECT 1 FROM curriculum_import_practice_link p WHERE p.fingerprint = c.fingerprint AND p.school_course = c.id)) AS practised,
          bool_or(EXISTS (SELECT 1 FROM curriculum_import_candidate k JOIN curriculum_review r
            ON r.fingerprint = k.fingerprint AND r.candidate_id = k.id AND r.status = 'APPROVED'
            WHERE k.fingerprint = c.fingerprint AND k.course = c.id)) AS ready
        FROM curriculum_import_course c JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject GROUP BY 1, 2),
      scope AS (
        SELECT 'SCHOOL' AS name, count(*) FILTER (WHERE NOT training)::integer AS courses,
          count(*) FILTER (WHERE NOT training AND ready)::integer AS ready FROM course
        UNION ALL SELECT 'TEACHER_EDUCATION', count(*) FILTER (WHERE training)::integer, count(*) FILTER (WHERE training AND ready)::integer FROM course
        UNION ALL SELECT 'TEACHING_PRACTICE', count(*) FILTER (WHERE practised)::integer, count(*) FILTER (WHERE practised AND ready)::integer FROM course)
      SELECT t.code, t.label, t.category, t.curriculum_scope, t.teacher_only, t.status, t.generation_enabled,
        coalesce(s.courses, 0) AS courses, coalesce(s.ready, 0) AS ready,
        ARRAY(SELECT p.profile::text FROM curriculum_resource_type_profile p WHERE p.type_code = t.code ORDER BY p.profile) AS profiles
      FROM curriculum_resource_type t LEFT JOIN scope s ON s.name = t.curriculum_scope ORDER BY t.sort_order`;
  }

  @Get("import-runs")
  @Header("Cache-Control", "private, no-store")
  async importRuns(@Query() q: RegistryQueryDto) {
    const result = await this.list(q, Prisma.sql`
      SELECT id, fingerprint, package_sha256, counts, ran_at FROM curriculum_import_run
      WHERE ${all(eq("fingerprint", q.fingerprint))} ORDER BY ran_at DESC, id`);
    return { ...result, items: (result.items as Parameters<typeof validateRun>[0][]).map((r) => ({ ...r, validation: validateRun(r) })) };
  }

  @Get("feature-links")
  @Header("Cache-Control", "private, no-store")
  featureLinks(@Query() q: RegistryQueryDto) {
    return this.links.list(q.page);
  }

  @Post("feature-links")
  @Header("Cache-Control", "private, no-store")
  addFeatureLink(@Body() dto: FeatureLinkDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.links.add(dto, actor);
  }

  @Delete("feature-links/:id")
  @Header("Cache-Control", "private, no-store")
  removeFeatureLink(@Param("id", ParseIntPipe) id: number, @CurrentUser() actor: AuthenticatedUser) {
    return this.links.remove(id, actor);
  }

  @Patch("feature-links/:id")
  @Header("Cache-Control", "private, no-store")
  assessFeatureLink(@Param("id", ParseIntPipe) id: number, @Body() dto: AssessLinkDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.links.assess(id, dto, actor);
  }

  /** Curriculum designs that can be imported, and which already are. */
  @Get("designs")
  @Header("Cache-Control", "private, no-store")
  designStatus() {
    return this.designs.status();
  }

  /** Imports the next designs as unreviewed records. Repeat until nothing remains. */
  @Post("designs/import")
  @HttpCode(200)
  importDesigns(@Body() dto: DesignImportDto) {
    return this.designs.importNext(dto);
  }

  /** For a design that is not openly available but that the platform may use. */
  @Post("designs/upload")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 25 * 1024 * 1024, files: 1 } }))
  uploadDesign(@UploadedFile() file: Express.Multer.File | undefined, @Body() dto: DesignUploadDto) {
    if (!file || !/\.(pdf|md)$/i.test(file.originalname)) throw new BadRequestException("Attach the design as a PDF or Markdown file.");
    return this.designs.importSupplied(file, dto);
  }

  /** What each course really has: source index, reviewer entries and approved outcomes, counted apart. */
  @Get("completeness")
  @Header("Cache-Control", "private, no-store")
  async completeness(@Query() q: RegistryQueryDto) {
    const [totals, courses] = await Promise.all([
      this.db.$queryRaw`${COMPLETENESS_TOTALS}`,
      this.list(q, Prisma.sql`SELECT * FROM (${COMPLETENESS}) c
        WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("c.level", q.level), area("c.level", q.area), has(q.search, "c.subject"))}
        ORDER BY c.fingerprint, c.sort_order, c.subject, c.id`),
    ]);
    return { ...courses, totals };
  }

  /** Components that produce or use content, with their links as they stand now. */
  @Get("capabilities")
  @Header("Cache-Control", "private, no-store")
  async capabilities() {
    const status = await this.alignment.alignmentOf("capability", CAPABILITIES.map((c) => c.key));
    return CAPABILITIES.map((c, i) => ({ ...c, alignment: status[i].alignment, outcomes: status[i].links.length }));
  }

  @Get("alignment")
  @Header("Cache-Control", "private, no-store")
  async alignmentOf(@Query() q: AlignmentQueryDto) {
    const numeric = !["module", "music_song", "lesson", "capability"].includes(q.target);
    if (numeric && !/^[1-9]\d{0,8}$/.test(q.id)) throw new BadRequestException("Give the numeric ID of the content.");
    return (await this.alignment.alignmentOf(q.target, [numeric ? Number(q.id) : q.id]))[0];
  }

  @Get("alignment/context")
  @Header("Cache-Control", "private, no-store")
  alignmentContext(@Query() q: ContextQueryDto) {
    return this.alignment.context(q);
  }

  @Get("alignment/gaps")
  @Header("Cache-Control", "private, no-store")
  alignmentGaps(@Query() q: ContextQueryDto) {
    return this.alignment.gaps(q);
  }

  @Get("alignment/suggestions")
  @Header("Cache-Control", "private, no-store")
  alignmentSuggestions(@Query() q: SuggestionQueryDto) {
    return this.alignment.suggestions(q, q.outcome);
  }

  /** Whether a resource could be grounded in approved curriculum. It generates and stores nothing. */
  @Post("alignment/readiness")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  readiness(@Body() dto: ReadinessDto) {
    return this.alignment.generationContext(dto);
  }

  @Get("history")
  @Header("Cache-Control", "private, no-store")
  history(@Query() target: ReviewTargetDto) {
    return this.reviews.history(target);
  }

  /** Preview of what generation would be allowed to read. It starts nothing. */
  @Get("eligible")
  @Header("Cache-Control", "private, no-store")
  eligible(@Query() q: EligibleQueryDto) {
    return this.eligibility.outcomes(q);
  }

  @Post("review")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  review(@Body() dto: ReviewDecisionDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.reviews.decide(dto, actor);
  }

  /** Records a permission on every source edition it covers. Approves nothing. */
  @Post("review/rights")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  recordRights(@Body() dto: RightsRecordDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.reviews.recordRights(dto, actor);
  }

  /** Supplementary information (CSV) for sub-strands already imported. Reports only, unless apply is "yes". */
  @Post("supplements")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  importSupplements(@UploadedFile() file: Express.Multer.File | undefined, @Body() dto: SupplementImportDto, @CurrentUser() actor: AuthenticatedUser) {
    if (!file || !/\.csv$/i.test(file.originalname)) throw new BadRequestException("Attach the information as a CSV file.");
    return this.supplements.import(file.buffer.toString("utf8"), actor, dto.apply === "yes");
  }

  /** One decision for the complete outcomes of a grade, subject, strand or edition that the administrator has read. */
  @Get("review/subject")
  @Header("Cache-Control", "private, no-store")
  subjectCount(@Query() q: SubjectScopeDto) {
    return this.reviews.subjectCount(q);
  }

  /** Subjects as review batches, with what is ready in each and why the rest is left out. */
  @Get("review/batches")
  @Header("Cache-Control", "private, no-store")
  reviewBatches(@Query() q: ReviewBatchesDto) {
    return this.reviews.batches(q.fingerprint, q.level);
  }

  /** One subject's batch in full, for the person who decides it. */
  @Get("review/brief")
  @Header("Cache-Control", "private, no-store")
  reviewBrief(@Query() q: ReviewBriefDto) {
    return this.reviews.brief(q.fingerprint, q.course);
  }

  /** The outcomes of one subject that can be approved, in full, for reading beside the source. */
  @Get("review/sheet")
  @Header("Cache-Control", "private, no-store")
  reviewSheet(@Query() q: ReviewBriefDto) {
    return this.reviews.sheet(q.fingerprint, q.course);
  }

  @Post("review/subject")
  @HttpCode(200)
  @Header("Cache-Control", "private, no-store")
  reviewSubject(@Body() dto: SubjectDecisionDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.reviews.decideSubject(dto, actor);
  }

  private async list(q: RegistryQueryDto, query: Prisma.Sql) {
    const pageSize = 50;
    const [count] = await this.db.$queryRaw<{ total: number }[]>`SELECT count(*)::integer AS total FROM (${query}) q`;
    const items = await this.db.$queryRaw<unknown[]>`${query} LIMIT ${pageSize} OFFSET ${(q.page - 1) * pageSize}`;
    return { page: q.page, pageSize, total: count.total, items };
  }
}
