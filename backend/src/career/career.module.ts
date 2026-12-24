import { Module } from "@nestjs/common";
import { MatcherController } from "./matcher.controller";
import { MatcherService } from "./matcher.service";
import { CareerDecisionBriefService } from "./career-decision-brief.service";
import { WorkspaceModule } from "../workspace/workspace.module";
import { PathwayEvidenceService } from "./pathway-evidence.service";
@Module({ imports: [WorkspaceModule], controllers: [MatcherController], providers: [MatcherService, PathwayEvidenceService, CareerDecisionBriefService] })
export class CareerModule {}
