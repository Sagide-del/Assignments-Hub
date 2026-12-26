import { Controller, Get, Logger, Optional } from "@nestjs/common";
import { LanguageLabService } from "./language-lab.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Role } from "../common/enums/role.enum";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { StudentLabsService } from "./labs.service";
import { LANGUAGE_LAB } from "./lab-config.policy";
import { PrismaService } from "../prisma/prisma.service";
@Controller("student")
export class StudentLabsController {
  constructor(
    private readonly labs: StudentLabsService,
    private readonly db: PrismaService,
    @Optional() private readonly languages?: LanguageLabService,
  ) {}
  @Get("lab-router-capabilities")
  @Public()
  async capabilities() {
    await this.db.masterModule.findFirst({ select: { lab_category: true } });
    return { version: 1, ready: true };
  }
  @Get("lab-config")
  @Roles(Role.STUDENT)
  async config(@CurrentUser() actor: AuthenticatedUser) {
    const lab = await this.labs.getLabConfig(actor.id, actor.schoolId);
    // A learner keeps their own lab. The Language Lab is added when it has something for them.
    const languages =
      lab.category !== "SOCIAL_LANGUAGES" &&
      (await this.languages?.hasActivities(actor).catch((e) => {
        new Logger("LabConfig").warn(`Language Lab check failed: ${e instanceof Error ? e.message : "unknown error"}`);
        return false;
      }));
    return languages ? { ...lab, more: [LANGUAGE_LAB] } : lab;
  }
  @Get("lab-modules")
  @Roles(Role.STUDENT)
  modules(@CurrentUser() actor: AuthenticatedUser) {
    return this.labs.getLabsForStudent(actor.id, actor.schoolId);
  }
}
