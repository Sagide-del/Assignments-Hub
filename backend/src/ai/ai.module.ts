import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiProviderRouterService } from './ai-provider-router.service';
import { AiCostController, AiCostService } from './ai-cost.service';
import { AiService } from './ai.service';
import { AiUsageService } from './ai-usage.service';
import { OpenaiService } from './openai.service';

@Module({
  controllers: [
    AiController,
    AiCostController,
  ],
  providers: [
    AiService,
    OpenaiService,
    AiUsageService,
    AiCostService,
    AiProviderRouterService,
  ],
  exports: [
    AiService,
    AiProviderRouterService,
    AiUsageService,
  ],
})
export class AiModule {}
