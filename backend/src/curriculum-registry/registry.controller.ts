import { BadRequestException, Body, Controller, Get, Header, HttpCode, Post, Query, UseGuards } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { CurriculumEligibilityService } from "./eligibility.service";
import { EligibleQueryDto, RegistryQueryDto, ReviewDecisionDto, ReviewTargetDto } from "./registry.dto";
import { CurriculumReviewService } from "./review.service";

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
      SELECT fingerprint, id, source_area, concern, resolution FROM curriculum_import_issue
      ORDER BY fingerprint, id LIMIT ${limit} OFFSET ${offset}`;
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
      SELECT c.fingerprint, c.id, c.level, s.label AS subject, s.domain, ${REVIEW},
        (SELECT coalesce(json_agg(json_build_object('edition', x.edition, 'firstPage', x.first_page, 'lastPage', x.last_page)), '[]'::json)
          FROM curriculum_import_source_range x WHERE x.fingerprint = c.fingerprint AND x.course = c.id) AS sources,
        (SELECT count(*)::integer FROM curriculum_import_candidate k WHERE k.fingerprint = c.fingerprint AND k.course = c.id) AS candidates
      FROM curriculum_import_course c
      JOIN curriculum_import_subject s ON s.fingerprint = c.fingerprint AND s.id = c.subject
      JOIN curriculum_import_level l ON l.fingerprint = c.fingerprint AND l.code = c.level
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.course_id = c.id
      WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("c.level", q.level), eq("c.subject", q.subject), statusIs(q.status))}
      ORDER BY c.fingerprint, l.sort_order, s.label, c.id`);
  }

  @Get("editions")
  @Header("Cache-Control", "private, no-store")
  editions(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT e.fingerprint, e.id, e.document, e.drive_title AS title, e.pages, e.preview_hash, e.source_state,
        d.preview_url, ${REVIEW}, coalesce(r.rights_confirmed, false) AS rights_confirmed,
        (SELECT coalesce(json_agg(json_build_object('label', x.source_label, 'url', x.source_url, 'category', x.category)), '[]'::json)
          FROM curriculum_import_listing x WHERE x.fingerprint = e.fingerprint AND x.document = e.document) AS listings
      FROM curriculum_import_edition e
      JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
      LEFT JOIN curriculum_review r ON r.fingerprint = e.fingerprint AND r.edition_id = e.id
      WHERE ${all(eq("e.fingerprint", q.fingerprint), eq("e.id", q.edition), statusIs(q.status))}
      ORDER BY e.fingerprint, e.id`);
  }

  @Get("candidates")
  @Header("Cache-Control", "private, no-store")
  candidates(@Query() q: RegistryQueryDto) {
    return this.list(q, Prisma.sql`
      SELECT c.fingerprint, c.id, c.course, k.level, s.label AS subject, c.edition, c.page_no, c.ordinal,
        c.action_hint, d.preview_url, ${REVIEW}
      FROM curriculum_import_candidate c
      JOIN curriculum_import_course k ON k.fingerprint = c.fingerprint AND k.id = c.course
      JOIN curriculum_import_subject s ON s.fingerprint = k.fingerprint AND s.id = k.subject
      JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
      JOIN curriculum_import_document d ON d.fingerprint = e.fingerprint AND d.id = e.document
      LEFT JOIN curriculum_review r ON r.fingerprint = c.fingerprint AND r.candidate_id = c.id
      WHERE ${all(eq("c.fingerprint", q.fingerprint), eq("k.level", q.level), eq("k.subject", q.subject),
        eq("c.course", q.course), eq("c.edition", q.edition), statusIs(q.status))}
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
        WHERE e.pages IS NOT NULL GROUP BY e.fingerprint, e.id, e.drive_title, e.pages HAVING count(p.page_no) <> e.pages
        UNION ALL
        SELECT d.fingerprint, 'SHARED_DOCUMENT', d.id, string_agg(x.source_label, ' / ' ORDER BY x.source_label)
        FROM curriculum_import_document d
        JOIN curriculum_import_listing x ON x.fingerprint = d.fingerprint AND x.document = d.id
        GROUP BY d.fingerprint, d.id HAVING count(*) > 1
        UNION ALL
        SELECT d.fingerprint, 'DOCUMENT_NOT_LISTED', d.id, d.preview_url FROM curriculum_import_document d
        WHERE NOT EXISTS (SELECT 1 FROM curriculum_import_listing x WHERE x.fingerprint = d.fingerprint AND x.document = d.id)
      ) g WHERE ${all(eq("g.fingerprint", q.fingerprint))} ORDER BY g.kind, g.fingerprint, g.label, g.id`);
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

  private async list(q: RegistryQueryDto, query: Prisma.Sql) {
    const pageSize = 50;
    const [count] = await this.db.$queryRaw<{ total: number }[]>`SELECT count(*)::integer AS total FROM (${query}) q`;
    const items = await this.db.$queryRaw<unknown[]>`${query} LIMIT ${pageSize} OFFSET ${(q.page - 1) * pageSize}`;
    return { page: q.page, pageSize, total: count.total, items };
  }
}
