import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
} from "@nestjs/common";
import type { Response } from "express";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { guideView } from "./guide.engine";
import { MatcherService } from "./matcher.service";
import { CareerDecisionBriefService } from "./career-decision-brief.service";
import {
  ImportCombinationsDto,
  MatchCombinationsDto,
  SaveCombinationDto,
  SaveKjseaResultsDto,
  SaveDecisionProfileDto,
  SaveGuideDto,
} from "./matcher.dto";
@Controller("career")
export class MatcherController {
  constructor(private readonly matcher: MatcherService, private readonly decisionBrief: CareerDecisionBriefService) {}
  @Get("capabilities") @Public() capabilities() {
    return this.matcher.capabilities();
  }
  @Get("kjsea-results")
  @Roles(Role.STUDENT)
  results(@CurrentUser() actor: AuthenticatedUser) {
    return this.matcher.results(actor);
  }
  @Put("kjsea-results")
  @Roles(Role.STUDENT)
  saveResults(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: SaveKjseaResultsDto,
  ) {
    return this.matcher.saveResults(actor, dto);
  }
  @Get("decision-profile")
  @Roles(Role.STUDENT)
  profile(@CurrentUser() actor: AuthenticatedUser) {
    return this.matcher.profile(actor);
  }
  @Put("decision-profile")
  @Roles(Role.STUDENT)
  saveProfile(@CurrentUser() actor: AuthenticatedUser, @Body() dto: SaveDecisionProfileDto) {
    return this.matcher.saveProfile(actor, dto);
  }
  @Get("guide")
  @Roles(Role.STUDENT)
  async guide(@CurrentUser() actor: AuthenticatedUser) {
    return guideView(await this.matcher.guide(actor));
  }
  @Put("guide")
  @Roles(Role.STUDENT)
  async saveGuide(@CurrentUser() actor: AuthenticatedUser, @Body() dto: SaveGuideDto) {
    return guideView(await this.matcher.saveGuide(actor, dto));
  }
  @Post("recommend-combinations")
  @Roles(Role.STUDENT)
  recommend(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: MatchCombinationsDto,
  ) {
    return this.matcher.recommend(actor, dto);
  }
  @Get("decision-brief.pdf")
  @Roles(Role.STUDENT)
  async downloadDecisionBrief(@CurrentUser() actor: AuthenticatedUser, @Res() response: Response) {
    const pdf = await this.decisionBrief.render(await this.matcher.guide(actor));
    response.set({ "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=grade-10-selection-report.pdf" });
    response.send(pdf);
  }
  @Post("selection")
  @Roles(Role.STUDENT)
  save(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: SaveCombinationDto,
  ) {
    return this.matcher.save(actor, dto);
  }
  @Delete("combinations/:id")
  @Roles(Role.PLATFORM_ADMIN)
  archive(@Param("id", new ParseUUIDPipe({ version: "4" })) id: string) {
    return this.matcher.archive(id);
  }
  @Get("combinations") @Roles(Role.PLATFORM_ADMIN) catalog() {
    return this.matcher.catalog();
  }
  @Post("combinations/import")
  @Roles(Role.PLATFORM_ADMIN)
  import(@Body() dto: ImportCombinationsDto) {
    return this.matcher.importCatalog(dto);
  }
}
