import { Global, MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { CurriculumAlignmentService } from "./alignment.service";
import { DesignImportService } from "./design-import.service";
import { CurriculumEligibilityService } from "./eligibility.service";
import { FeatureLinkService } from "./feature-link.service";
import { CurriculumGroundingService } from "./grounding.service";
import { CurriculumRegistryController } from "./registry.controller";
import { CurriculumReviewService } from "./review.service";
import { CurriculumAutoApproveService } from "./auto-approve.service";
import { SupplementService } from "./supplement.service";

// Global because generation pipelines in many modules read curriculum context.
@Global()
@Module({
  controllers: [CurriculumRegistryController],
  providers: [CurriculumReviewService, CurriculumEligibilityService, FeatureLinkService, CurriculumAlignmentService, DesignImportService, SupplementService, CurriculumGroundingService, CurriculumAutoApproveService],
  exports: [CurriculumEligibilityService, CurriculumAlignmentService, CurriculumGroundingService, CurriculumAutoApproveService],
})
export class CurriculumRegistryModule implements NestModule {
  // Runs before the guards, so refused (401/403) responses are not cached either.
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply((_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => {
        res.setHeader("Cache-Control", "private, no-store");
        next();
      })
      .forRoutes(CurriculumRegistryController);
  }
}
