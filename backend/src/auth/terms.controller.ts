import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { IsString, Matches } from "class-validator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { AuthenticatedUser } from "./interfaces/authenticated-user.interface";

export class AcceptTermsDto {
  @IsString() @Matches(/^20\d{2}-\d{2}-\d{2}$/) version!: string;
}

/** Keeps a record of which terms a new account agreed to, once for each version. */
@Controller("auth/terms")
export class TermsController {
  constructor(private readonly db: PrismaService) {}

  @Post() @HttpCode(204)
  async accept(@Body() { version }: AcceptTermsDto, @CurrentUser() actor: AuthenticatedUser) {
    const record = { action: "account.terms_accepted", userId: actor.id, resource: `terms:${version}` };
    if (!(await this.db.auditLog.findFirst({ where: record, select: { id: true } }))) await this.db.auditLog.create({ data: { ...record, schoolId: actor.schoolId } });
  }
}
