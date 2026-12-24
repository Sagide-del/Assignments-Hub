import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Req } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Request } from "express";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AllowIndependentTrial } from "../common/decorators/allow-independent-trial.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { GoogleTraineeDto, PersonalResourceDto, RegisterTraineeDto, TraineeProfileDto, TransitionDto, UpdatePersonalResourceDto } from "./workspace.dto";
import { WorkspaceService } from "./workspace.service";

@Controller("workspace")
@Roles(Role.STUDENT, Role.TEACHER, Role.TEACHER_TRAINEE, Role.SCHOOL_ADMIN, Role.PLATFORM_ADMIN)
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get("profile") @AllowIndependentTrial() @Header("Cache-Control", "private, no-store")
  profile(@CurrentUser() actor: AuthenticatedUser) { return this.workspace.current(actor); }

  @Get("resource-types") @AllowIndependentTrial() @Header("Cache-Control", "private, no-store")
  resourceTypes(@CurrentUser() actor: AuthenticatedUser) { return this.workspace.resourceTypes(actor); }

  @Get("personal-resources") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  list(@CurrentUser() actor: AuthenticatedUser) { return this.workspace.listPersonal(actor); }

  @Post("personal-resources") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE)
  create(@Body() dto: PersonalResourceDto, @CurrentUser() actor: AuthenticatedUser) { return this.workspace.createPersonal(dto, actor); }

  @Patch("personal-resources/:id") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE)
  update(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdatePersonalResourceDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.workspace.updatePersonal(id, dto, actor);
  }

  @Delete("personal-resources/:id") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE)
  remove(@Param("id", ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) { return this.workspace.deletePersonal(id, actor); }
}

@Controller()
export class TraineeController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Public() @Throttle({ default: { limit: 3, ttl: 900000 } }) @Post("auth/trainee/register")
  register(@Body() dto: RegisterTraineeDto) { return this.workspace.registerTrainee(dto); }

  @Public() @Throttle({ default: { limit: 10, ttl: 60000 } }) @Post("auth/trainee/google")
  google(@Body() dto: GoogleTraineeDto, @Req() req: Request) { return this.workspace.googleTrainee(dto, req.ip); }

  @Put("trainee/profile") @Roles(Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  updateProfile(@Body() dto: TraineeProfileDto, @CurrentUser() actor: AuthenticatedUser) { return this.workspace.updateTrainee(dto, actor); }

  @Get("trainee/profile") @Roles(Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  profile(@CurrentUser() actor: AuthenticatedUser) { return this.workspace.trainee(actor); }

  @Post("trainee/transition") @HttpCode(200) @Roles(Role.TEACHER_TRAINEE) @Header("Cache-Control", "private, no-store")
  transition(@Body() dto: TransitionDto, @CurrentUser() actor: AuthenticatedUser, @Req() req: Request) {
    return this.workspace.transition(dto, actor, req.ip);
  }
}
