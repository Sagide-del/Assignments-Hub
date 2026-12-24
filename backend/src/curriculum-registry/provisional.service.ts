import { Body, Controller, ForbiddenException, Get, Injectable, NotFoundException, Post, Query, ServiceUnavailableException } from "@nestjs/common";
import { Prisma, Role } from "@prisma/client";
import { IsIn, IsOptional, IsString, IsNotEmpty, MaxLength } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { GUIDANCE_FIELDS, Guidance } from "./alignment.policy";
import { DOCUMENTS, DocumentWriterService } from "./document-writer.service";
import { effectiveDetails } from "./eligibility.service";
import { DESIGN_SNAPSHOT } from "./design-import.service";
import { bySubStrand, curriculumBlock, selectOutcomes } from "./grounding.policy";
import { CurriculumGroundingService } from "./grounding.service";

export type CurriculumStatus = "CONFIRMED" | "PROVISIONAL" | "UNVERIFIED" | "WITHDRAWN";
/** Confirmed needs the outcome, its subject and its source approved. Everything else says why it is not. */
const STATUS = Prisma.sql`CASE
  WHEN 'WITHDRAWN' IN (cr.status::text, kr.status::text, er.status::text) OR 'REJECTED' IN (cr.status::text, kr.status::text, er.status::text)
    OR coalesce(er.details->>'publication', e.publication, '') = 'SUPERSEDED' THEN 'WITHDRAWN'
  WHEN coalesce(er.details->>'publication', e.publication, '') = 'DRAFT' THEN 'PROVISIONAL'
  WHEN cr.status = 'APPROVED' AND kr.status = 'APPROVED' AND er.status = 'APPROVED' AND er.rights_confirmed THEN 'CONFIRMED'
  ELSE 'UNVERIFIED' END`;
const RECORDS = Prisma.sql`
  FROM curriculum_import_candidate c
  JOIN curriculum_import_course k ON k.fingerprint = c.fingerprint AND k.id = c.course
  JOIN curriculum_import_subject s ON s.fingerprint = k.fingerprint AND s.id = k.subject
  JOIN curriculum_import_edition e ON e.fingerprint = c.fingerprint AND e.id = c.edition
  JOIN curriculum_import_sub_strand n ON n.fingerprint = c.fingerprint AND n.id = c.sub_strand
  LEFT JOIN curriculum_review cr ON cr.fingerprint = c.fingerprint AND cr.candidate_id = c.id
  LEFT JOIN curriculum_review kr ON kr.fingerprint = k.fingerprint AND kr.course_id = k.id
  LEFT JOIN curriculum_review er ON er.fingerprint = e.fingerprint AND er.edition_id = e.id
  WHERE c.fingerprint = ${DESIGN_SNAPSHOT}`;

export class ProvisionalTestDto {
  @IsString() @IsNotEmpty() @MaxLength(50) level!: string;
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
  @IsOptional() @IsString() @MaxLength(300) subStrand?: string;
  @IsIn(Object.keys(DOCUMENTS)) resourceType!: string;
}

/**
 * Lets the platform team try prompts on curriculum nobody has confirmed yet. The answer is shown once and
 * never stored, so nothing written this way can be reviewed, approved, scheduled or opened by a customer.
 */
@Injectable()
export class ProvisionalTestingService {
  constructor(private readonly db: PrismaService, private readonly grounding: CurriculumGroundingService, private readonly writer: DocumentWriterService) {}

  /** How much of each subject is confirmed, provisional, unverified or withdrawn. */
  status() {
    return this.db.$queryRaw<{ level: string; subject: string; status: CurriculumStatus; outcomes: number }[]>`
      SELECT level, subject, status, count(*)::int AS outcomes FROM (SELECT k.level, s.label AS subject, ${STATUS} AS status ${RECORDS}) q GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`;
  }

  private async context(q: ProvisionalTestDto) {
    if (process.env.NODE_ENV === "production" || process.env.CURRICULUM_PROVISIONAL_TESTING_ENABLED !== "true")
      throw new ForbiddenException("Testing with unconfirmed curriculum is off. It never runs in production.");
    const rows = await this.db.$queryRaw<{ id: string; status: CurriculumStatus; details: Record<string, string> }[]>`
      SELECT * FROM (SELECT c.id, ${STATUS} AS status, ${effectiveDetails("cr")} AS details, c.page_no, c.ordinal ${RECORDS}
        AND k.level = ${q.level} AND s.label = ${q.subject} AND e.source_state <> 'TRANSCRIPTION' AND e.source_state !~* 'block|unavailable|inaccessible') q
      WHERE status <> 'WITHDRAWN' ORDER BY page_no, ordinal`;
    const outcomes = rows.map((r) => ({ id: r.id, strand: r.details.strand ?? "", subStrand: r.details.subStrand ?? "", outcome: r.details.outcome ?? "", guidance: Object.fromEntries(GUIDANCE_FIELDS.filter((f) => r.details[f]).map((f) => [f, r.details[f]])) as Guidance }));
    const groups = bySubStrand(q.subStrand ? selectOutcomes(outcomes, { subStrand: q.subStrand }) : outcomes).slice(0, 1);
    if (!groups.length) throw new NotFoundException("No curriculum records match.");
    const status = Object.fromEntries((["CONFIRMED", "PROVISIONAL", "UNVERIFIED"] as const).map((s) => [s, rows.filter((r) => r.status === s && groups[0].ids.includes(r.id)).length]).filter(([, n]) => n));
    return { status, strand: groups[0].strand, sub_strand: groups[0].subStrand, outcomes: groups[0].outcomes, text: curriculumBlock({ level: q.level, subject: q.subject, version: "UNCONFIRMED COPY FOR INTERNAL TESTING" }, groups) };
  }

  preview(q: ProvisionalTestDto) { return this.context(q); }

  async generate(q: ProvisionalTestDto, actor: AuthenticatedUser) {
    const { text, ...context } = await this.context(q);
    if (!this.grounding.flag("CURRICULUM_GENERATION_ENABLED")) throw new ServiceUnavailableException("AI generation is switched off.");
    const doc = await this.writer.write(q.resourceType, { text, subStrands: [], provenance: { level: q.level, subject: q.subject } as never }, { profile: q.level === "DTE" ? "DT" : "TS", difficulty: "MIXED" },
      { userId: actor.id, schoolId: actor.schoolId, cost: { purpose: "INTERNAL_TEST" } });
    return { ...context, stored: false, notice: "Internal test on unconfirmed curriculum. Do not share or publish.", title: doc.title, body: doc.body };
  }
}

@Controller("platform/curriculum-testing")
@Roles(Role.PLATFORM_ADMIN)
export class ProvisionalTestingController {
  constructor(private readonly testing: ProvisionalTestingService) {}
  @Get("status") status() { return this.testing.status(); }
  @Get("preview") preview(@Query() q: ProvisionalTestDto) { return this.testing.preview(q); }
  @Post("generate") generate(@Body() q: ProvisionalTestDto, @CurrentUser() actor: AuthenticatedUser) { return this.testing.generate(q, actor); }
}
