import { Body, Controller, Get, Header, HttpCode, Param, ParseIntPipe, Post, Query } from "@nestjs/common";
import { Type } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from "class-validator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AllowIndependentTrial } from "../common/decorators/allow-independent-trial.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { MathematicsService, RECONCILIATION_ISSUES } from "./mathematics.service";
import { MathematicsSelection } from "./student-scope.policy";

const SELECTIONS = ["CORE_MATHEMATICS", "ESSENTIAL_MATHEMATICS", "PENDING_SELECTION"] as const;
class ChooseMathematicsDto {
  @IsIn(SELECTIONS) selection!: MathematicsSelection;
  @IsInt() @Min(0) expectedVersion!: number;
}
class CorrectMathematicsDto extends ChooseMathematicsDto {
  @IsString() @MinLength(5) @MaxLength(500) reason!: string;
}
class BulkItemDto {
  @IsInt() @Min(1) student_id!: number;
  @IsInt() @Min(0) expectedVersion!: number;
}
class BulkMathematicsDto {
  @IsIn(SELECTIONS) selection!: MathematicsSelection;
  @IsString() @MinLength(5) @MaxLength(500) reason!: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @ValidateNested({ each: true }) @Type(() => BulkItemDto) learners!: BulkItemDto[];
}
class ReconciliationDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) schoolId?: number;
  @IsOptional() @IsIn(RECONCILIATION_ISSUES) issue?: (typeof RECONCILIATION_ISSUES)[number];
  @IsOptional() @IsString() @MaxLength(100) search?: string;
}

@Controller()
export class MathematicsController {
  constructor(private readonly mathematics: MathematicsService) {}

  @Get("student/mathematics") @Roles(Role.STUDENT) @AllowIndependentTrial()
  @Header("Cache-Control", "private, no-store")
  current(@CurrentUser() actor: AuthenticatedUser) {
    return this.mathematics.current(actor);
  }

  @Post("student/mathematics") @HttpCode(200) @Roles(Role.STUDENT) @AllowIndependentTrial()
  @Header("Cache-Control", "private, no-store")
  choose(@CurrentUser() actor: AuthenticatedUser, @Body() dto: ChooseMathematicsDto) {
    return this.mathematics.choose(actor, dto.selection, dto.expectedVersion);
  }

  @Get("mathematics/reconciliation") @Roles(Role.SCHOOL_ADMIN, Role.PLATFORM_ADMIN)
  @Header("Cache-Control", "private, no-store")
  reconciliation(@Query() q: ReconciliationDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.mathematics.reconciliation(q, actor);
  }

  @Get("mathematics/learners/:id/history") @Roles(Role.SCHOOL_ADMIN, Role.PLATFORM_ADMIN)
  @Header("Cache-Control", "private, no-store")
  history(@Param("id", ParseIntPipe) id: number, @CurrentUser() actor: AuthenticatedUser) {
    return this.mathematics.history(id, actor);
  }

  @Post("mathematics/bulk") @HttpCode(200) @Roles(Role.SCHOOL_ADMIN, Role.PLATFORM_ADMIN)
  @Header("Cache-Control", "private, no-store")
  bulk(@Body() dto: BulkMathematicsDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.mathematics.correctMany(dto.learners, actor, dto.selection, dto.reason);
  }

  @Post("mathematics/learners/:id") @HttpCode(200) @Roles(Role.SCHOOL_ADMIN, Role.PLATFORM_ADMIN)
  @Header("Cache-Control", "private, no-store")
  correct(@Param("id", ParseIntPipe) id: number, @Body() dto: CorrectMathematicsDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.mathematics.correct(id, actor, dto.selection, dto.expectedVersion, dto.reason);
  }
}
