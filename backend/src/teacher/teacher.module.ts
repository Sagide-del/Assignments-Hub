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
    SchemeOfWorkService,
    TPADService,
    TeacherProductivityAccess,
    PdfService,
    TeacherEditableService,
  ],
  exports: [PdfService, TeacherSubscriptionService, PaywallGuard, TeacherProductivityAccess],
})
export class TeacherModule {}
