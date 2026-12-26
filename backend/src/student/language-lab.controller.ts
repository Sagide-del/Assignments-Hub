import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { TeacherScopeGuard } from "../teacher-scope/teacher-scope.guard";
import { ActivityDto, DecisionDto, EditDto, ImportDto, ListDto, TeacherReviewDto, WorkDto } from "./language-lab.dto";
import { LanguageLabStaffService } from "./language-lab-staff.service";
import { LanguageLabService } from "./language-lab.service";

const Private = () => Header("Cache-Control", "private, no-store");
const Id = () => Param("id", new ParseUUIDPipe());

@Controller("student/language-lab")
@Roles(Role.STUDENT)
export class LanguageLabController {
  constructor(private readonly lab: LanguageLabService) {}
  @Get() @Private() overview(@CurrentUser() a: AuthenticatedUser) { return this.lab.overview(a); }
  @Get("activities/:id") @Private() activity(@Id() id: string, @CurrentUser() a: AuthenticatedUser) { return this.lab.activity(id, a); }
  @Post("activities/:id/start") start(@Id() id: string, @CurrentUser() a: AuthenticatedUser) { return this.lab.start(id, a); }
  @Put("work/:id") save(@Id() id: string, @Body() dto: WorkDto, @CurrentUser() a: AuthenticatedUser) { return this.lab.save(id, dto.revision, dto.answers, a); }
  @Post("work/:id/submit") submit(@Id() id: string, @Body() dto: WorkDto, @CurrentUser() a: AuthenticatedUser) { return this.lab.submit(id, dto.revision, dto.answers, a); }
}

@Controller("teacher/language-lab")
@Roles(Role.TEACHER)
@UseGuards(TeacherScopeGuard)
export class TeacherLanguageLabController {
  constructor(private readonly staff: LanguageLabStaffService) {}
  @Get() @Private() activities(@CurrentUser() a: AuthenticatedUser) { return this.staff.forTeacher(a); }
  @Get("submissions") @Private() submissions(@CurrentUser() a: AuthenticatedUser) { return this.staff.submissions(a); }
  @Patch("submissions/:id") review(@Id() id: string, @Body() dto: TeacherReviewDto, @CurrentUser() a: AuthenticatedUser) { return this.staff.review(id, dto, a); }
}

@Controller("platform/language-lab")
@Roles(Role.PLATFORM_ADMIN)
export class PlatformLanguageLabController {
  constructor(private readonly staff: LanguageLabStaffService) {}
  @Get("coverage") @Private() coverage() { return this.staff.coverage(); }
  @Get("outcomes") @Private() outcomes(@Query() q: ListDto) { return this.staff.outcomes(q.grade, q.subject ?? ""); }
  @Get("activities") @Private() list(@Query() q: ListDto) { return this.staff.list(q.grade, q.subject); }
  @Post("preview") preview(@Body() dto: ActivityDto) { return this.staff.preview(dto); }
  @Post("import") importAll(@Body() dto: ImportDto, @CurrentUser() a: AuthenticatedUser) { return this.staff.importAll(dto.activities, a); }
  @Post("activities") create(@Body() dto: ActivityDto, @CurrentUser() a: AuthenticatedUser) { return this.staff.create(dto, a); }
  @Put("activities/:id") update(@Id() id: string, @Body() { version, ...dto }: EditDto, @CurrentUser() a: AuthenticatedUser) { return this.staff.update(id, version, dto as ActivityDto, a); }
  @Post("activities/:id/decision") decide(@Id() id: string, @Body() dto: DecisionDto, @CurrentUser() a: AuthenticatedUser) { return this.staff.decide(id, dto, a); }
}
