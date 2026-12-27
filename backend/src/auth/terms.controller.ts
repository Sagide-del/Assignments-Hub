import { Body, Controller, Get, HttpCode, Post, Query } from "@nestjs/common";
import { IsString, Matches } from "class-validator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedUser } from "./interfaces/authenticated-user.interface";

export class AcceptTermsDto {
  @IsString() @Matches(/^20\d{2}-\d{2}-\d{2}$/) version!: string;
}

const record = (version: string, actor: AuthenticatedUser) => ({ action: "account.terms_accepted", userId: actor.id, resource: `terms:${version}` });

/** Keeps a record of which terms an account agreed to, once for each version. */
@Controller("auth/terms")
export class TermsController {
  constructor(private readonly db: PrismaService) {}

  /** Accounts made before the terms existed, or before they changed, answer false and are asked at the next visit. */
  @Get()
  async status(@Query() { version }: AcceptTermsDto, @CurrentUser() actor: AuthenticatedUser) {
    return { accepted: !!(await this.db.auditLog.findFirst({ where: record(version, actor), select: { id: true } })) };
  }

  @Post() @HttpCode(204)
  async accept(@Body() { version }: AcceptTermsDto, @CurrentUser() actor: AuthenticatedUser) {
    if (!(await this.status({ version }, actor)).accepted) await this.db.auditLog.create({ data: { ...record(version, actor), schoolId: actor.schoolId } });
  }
}
