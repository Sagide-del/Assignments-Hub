import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from "@nestjs/common";
import { SchoolsService } from "./schools.service";
import { IsString } from "class-validator";
class DeleteSchoolDto {
  @IsString() confirmation: string;
}

import { CreateSchoolDto } from "./dto/create-school.dto";
import { UpdateSchoolDto } from "./dto/update-school.dto";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AuditAction } from "../common/decorators/audit.decorator";
import { AllowIndependentTrial } from "../common/decorators/allow-independent-trial.decorator";

@Controller("schools")
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Post()
  @Roles(Role.PLATFORM_ADMIN)
  @AuditAction("school.create")
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto);
  }

  @Get()
  @Roles(Role.PLATFORM_ADMIN)
  findAll() {
    return this.schoolsService.findAll();
  }

  @Delete(":id")
  @Roles(Role.PLATFORM_ADMIN)
  remove(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: DeleteSchoolDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.schoolsService.permanentlyDelete(id, body.confirmation, user);
  }

  @Get(":id")
  @AllowIndependentTrial()
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.TEACHER, Role.STUDENT)
  findOne(
    @Param("id", ParseIntPipe) id: number,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.schoolsService.findOne(id, user);
  }

  @Patch(":id")
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)
  @AuditAction("school.update")
  update(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateSchoolDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.schoolsService.update(id, dto, user);
  }
}
