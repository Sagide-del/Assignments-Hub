import { BadRequestException, Controller, Get, Header, Query, UseGuards } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";

function pageNumber(value: string | undefined): number {
  if (value === undefined) return 1;
  if (!/^[1-9]\d{0,4}$/.test(value)) throw new BadRequestException("Page must be between 1 and 10000.");
  const page = Number(value);
  if (page > 10000) throw new BadRequestException("Page must be between 1 and 10000.");
  return page;
}

@Controller("platform/curriculum")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PLATFORM_ADMIN)
export class CurriculumRegistryController {
  constructor(private readonly db: PrismaService) {}

  @Get("overview")
  @Header("Cache-Control", "private, no-store")
  async overview() {
    return this.db.$queryRaw`
      SELECT s.fingerprint, s.imported_at, s.verification_status,
        (SELECT count(*)::integer FROM curriculum_import_course c WHERE c.fingerprint = s.fingerprint) AS courses,
        (SELECT count(*)::integer FROM curriculum_import_candidate c WHERE c.fingerprint = s.fingerprint) AS candidate_outcomes,
        (SELECT count(*)::integer FROM curriculum_import_issue i WHERE i.fingerprint = s.fingerprint) AS issues
      FROM curriculum_import_snapshot s ORDER BY s.imported_at DESC`;
  }

  @Get("coverage")
  @Header("Cache-Control", "private, no-store")
  async coverage() {
    return this.db.$queryRaw`
      SELECT c.fingerprint, c.level, count(*)::integer AS courses
      FROM curriculum_import_course c GROUP BY c.fingerprint, c.level ORDER BY c.fingerprint, c.level`;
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
}
