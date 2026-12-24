import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { GenerateOwnDto, ListLibraryDto, PublishLibraryDto, ReviewLibraryDto, UpdateLibraryDto } from "./library.dto";
import { LibraryDocumentService } from "./library.service";

@Controller("workspace")
export class WorkspaceLibraryController {
  constructor(private readonly library: LibraryDocumentService) {}
  @Get("library") @Roles(Role.STUDENT, Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  list(@CurrentUser() actor: AuthenticatedUser) { return this.library.list(actor); }
  @Get("library/:id") @Roles(Role.STUDENT, Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  get(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) { return this.library.get(id, actor); }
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
  @Get(":id") get(@Param("id", ParseUUIDPipe) id: string) { return this.library.adminGet(id); }
  @Patch(":id") edit(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.edit(id, dto, actor); }
  @Post(":id/review") @HttpCode(200) review(@Param("id", ParseUUIDPipe) id: string, @Body() dto: ReviewLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.review(id, dto, actor); }
  @Post(":id/publications") publish(@Param("id", ParseUUIDPipe) id: string, @Body() dto: PublishLibraryDto, @CurrentUser() actor: AuthenticatedUser) { return this.library.publish(id, dto, actor); }
  @Delete(":id/publications/:publication") unpublish(@Param("id", ParseUUIDPipe) id: string, @Param("publication", ParseIntPipe) publication: number, @CurrentUser() actor: AuthenticatedUser) { return this.library.unpublish(id, publication, actor); }
}
