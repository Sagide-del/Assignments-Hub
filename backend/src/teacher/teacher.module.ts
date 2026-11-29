import { IndependentGenerationGuard } from './independent-generation.guard';
import { TeacherEditableService } from "./editable.service";
import { TeacherEditableController } from "./editable.controller";
import { AiModule } from "../ai/ai.module";
import { SchemeOfWorkService } from "./sow.service";
import { TPADService } from "./tpad.service";
import { TeacherProductivityAccess } from "./productivity-access.service";
import { SowController } from "./sow.controller";
import { TpadController } from "./tpad.controller";
import { PdfService } from "../pdf/pdf.service";
import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { TeacherPaymentsModule } from "../payments/payments.module";
import { TeacherIntasendController } from "../payments/intasend.controller";
import { TeacherSubscriptionController } from "./subscription.controller";
import { TeacherSubscriptionService } from "./subscription.service";
import { PaywallGuard } from "./paywall.guard";
@Module({
  imports: [PrismaModule, TeacherPaymentsModule, AiModule],
  controllers: [
    TeacherSubscriptionController,
    TeacherIntasendController,
    TeacherEditableController,
    SowController,
    TpadController,
  ],
  providers: [
    TeacherSubscriptionService,
    PaywallGuard,
    IndependentGenerationGuard,
    SchemeOfWorkService,
    TPADService,
    TeacherProductivityAccess,
    PdfService,
    TeacherEditableService,
  ],
  exports: [TeacherSubscriptionService, PaywallGuard],
})
export class TeacherModule {}
