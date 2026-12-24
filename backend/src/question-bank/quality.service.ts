import { BadRequestException, Body, Controller, HttpCode, Injectable, Post } from "@nestjs/common";
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsInt, IsOptional, IsUUID } from "class-validator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { CurriculumGroundingService } from "../curriculum-registry/grounding.service";
import { checkQuestion, checkSet } from "../curriculum-registry/quality";
import { PrismaService } from "../prisma/prisma.service";

export class QualityDto {
  @IsOptional() @IsArray() @ArrayNotEmpty() @ArrayMaxSize(500) @IsInt({ each: true }) ids?: number[];
  /** Every question one batch job wrote. */
  @IsOptional() @IsUUID() job?: string;
}

/** Checks bank questions before review. It changes nothing and uses no AI. */
@Injectable()
export class QuestionQualityService {
  constructor(private readonly db: PrismaService, private readonly curriculum: CurriculumGroundingService) {}

  async check(dto: QualityDto) {
    const job = dto.job ? await this.db.contentLibraryJob.findUnique({ where: { id: dto.job }, select: { result: true } }) : null;
    const ids = dto.ids ?? ((job?.result as { questionIds?: number[] } | null)?.questionIds ?? []).slice(0, 500);
    if (!ids.length) throw new BadRequestException("Choose questions, or a finished question batch.");
    const rows = await this.db.questionBank.findMany({ where: { id: { in: ids }, isGlobal: true }, orderBy: { id: "asc" } });
    const traces = await this.curriculum.traces("question", rows.map((r) => String(r.id)));
    const { set, repeats } = checkSet(rows.map((r) => ({ ...r, trace: traces.get(String(r.id)) })));
    // The rest of the bank for the same class and subject, so a repeat of an older question is found too.
    const key = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), other = new Map<string, number>();
    for (const [grade, subject] of new Map(rows.map((r) => [`${r.grade}|${r.subject}`, [r.grade, r.subject]])).values())
      for (const q of await this.db.questionBank.findMany({ where: { grade, subject, isGlobal: true, status: { not: "REJECTED" }, id: { notIn: ids } }, select: { id: true, questionText: true }, orderBy: { id: "asc" }, take: 20_000 })) other.set(key(q.questionText), q.id);
    const items = rows.map((r) => {
      const older = other.get(key(r.questionText)), repeat = repeats.get(r.id);
      const findings = [...checkQuestion(r, traces.get(String(r.id))), ...(repeat ? [repeat] : []), ...(older ? [{ area: "DUPLICATE" as const, severity: "PROBLEM" as const, message: `It repeats question ${older} in the bank.` }] : [])];
      return { id: r.id, outcomes: (traces.get(String(r.id))?.outcomes ?? []).map((o) => ({ sub_strand: o.sub_strand, text: o.text })), findings };
    });
    return { checked: items.length, clear: items.filter((i) => !i.findings.length).length, problems: items.filter((i) => i.findings.some((f) => f.severity === "PROBLEM")).length, set, items };
  }
}

@Controller("platform/question-quality")
@Roles(Role.PLATFORM_ADMIN)
export class QuestionQualityController {
  constructor(private readonly quality: QuestionQualityService) {}
  @Post() @HttpCode(200) check(@Body() dto: QualityDto) { return this.quality.check(dto); }
}
