import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Put, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { BrowseLibraryDto, GenerateOwnDto, ListLibraryDto, ProgressDto, PublishLibraryDto, ReviewLibraryDto, ReviewManyDto, ScheduleLibraryDto, UpdateLibraryDto } from "./library.dto";
import { COMPONENTS, LABS, toolsOf } from "../curriculum-registry/destinations";
import { LibraryDocumentService } from "./library.service";

@Controller("workspace")
export class WorkspaceLibraryController {
  constructor(private readonly library: LibraryDocumentService) {}
  @Get("library") @Roles(Role.STUDENT, Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  list(@Query() q: BrowseLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.list(actor, q); }
  @Get("library/:id") @Roles(Role.STUDENT, Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  get(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) { return this.library.get(id, actor); }
  @Put("library/:id/progress") @Roles(Role.STUDENT, Role.TEACHER_TRAINEE)
  progress(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ProgressDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.progress(id, dto, actor); }
  @Get("writing") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  writing(@CurrentUser() actor: AuthenticatedUser) { return this.library.writing(actor); }
  @Post("personal-resources/generate") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE) @Throttle({ default: { limit: 10, ttl: 3600000 } })
  generate(@Body() dto: GenerateOwnDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.generateOwn(dto, actor); }
}

@Controller("platform/library-documents")
@Roles(Role.PLATFORM_ADMIN)
export class PlatformLibraryController {
  constructor(private readonly library: LibraryDocumentService) {}
  @Get() list(@Query() q: ListLibraryDto) { return this.library.adminList(q); }
  /** The places, labs and tools a resource can be sent to. */
  @Get("places") places() { return { components: COMPONENTS, labs: LABS.map((l) => ({ ...l, tools: toolsOf(l.key) })) }; }
  @Post("schedule/preview") @HttpCode(200) preview(@Body() dto: ScheduleLibraryDto) { return this.library.schedule(dto); }
  @Post("schedule") start(@Body() dto: ScheduleLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.schedule(dto, actor); }
  @Delete("schedule/:series") cancel(@Param("series", ParseUUIDPipe) series: string, @CurrentUser() actor: AuthenticatedUser) { return this.library.cancelSeries(series, actor); }
  @Post("review") @HttpCode(200) reviewMany(@Body() dto: ReviewManyDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.reviewMany(dto, actor); }
  @Get(":id") get(@Param("id", ParseUUIDPipe) id: string) { return this.library.adminGet(id); }
  @Patch(":id") edit(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.edit(id, dto, actor); }
  @Post(":id/review") @HttpCode(200) review(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ReviewLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.review(id, dto, actor); }
  @Post(":id/publications") publish(@Param("id", ParseUUIDPipe) id: string, @Body() dto: PublishLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.publish(id, dto, actor); }
  @Delete(":id/publications/:publication") unpublish(@Param("id", ParseUUIDPipe) id: string, @Param("publication", ParseIntPipe) publication: number, @CurrentUser() actor: AuthenticatedUser) { return this.library.unpublish(id, publication, actor); }
}
