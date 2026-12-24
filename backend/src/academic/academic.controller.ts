import { Body, Controller, Delete, Get, Header, Param, ParseIntPipe, Post, Query } from "@nestjs/common";
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { AcademicService } from "./academic.service";

export const LEVEL = /^(PP[12]|G([1-9]|1[0-2])|DTE)$/;
class LevelDto { @IsString() @Matches(LEVEL) level!: string; }
class OutlineDto extends LevelDto {
  @IsString() @IsNotEmpty() @MaxLength(300) subject!: string;
  @IsOptional() @IsString() @MaxLength(60) version?: string;
}
class PlaceSubjectDto {
  @IsInt() @Min(10) @Max(12) grade!: number;
  @IsString() @IsNotEmpty() @MaxLength(120) subject!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) pathway!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) track!: string;
}

/** Levels and subject names are public, because a person chooses them while registering. */
@Controller("academic")
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}
  @Get("levels") @Public() levels() { return this.academic.levels(); }
  @Get("subjects") @Public() subjects(@Query() q: LevelDto) { return this.academic.subjects(q.level); }
  @Get("outline") @Roles(Role.TEACHER, Role.TEACHER_TRAINEE, Role.PLATFORM_ADMIN) @Header("Cache-Control", "private, no-store")
  outline(@Query() q: OutlineDto, @CurrentUser() actor: AuthenticatedUser) { return this.academic.outline(q, actor); }
}
@Controller("platform/academic/placements")
@Roles(Role.PLATFORM_ADMIN)
export class AcademicPlacementController {
  constructor(private readonly academic: AcademicService) {}
  /** Every pathway and track, including those not shown to learners, and how many subjects each senior grade offers. */
  @Get("structure") structure() { return this.academic.structure(); }
  @Get(":grade") list(@Param("grade", ParseIntPipe) grade: number) { return this.academic.placements(grade); }
  @Post() place(@Body() dto: PlaceSubjectDto, @CurrentUser() actor: AuthenticatedUser) { return this.academic.place(dto, actor); }
  @Delete(":id") unplace(@Param("id") id: string, @CurrentUser() actor: AuthenticatedUser) { return this.academic.unplace(id, actor); }
}
