import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { TeacherPaymentsModule } from "../payments/payments.module";
import { TeacherIntasendController } from "../payments/intasend.controller";
import { TeacherSubscriptionController } from "./subscription.controller";
import { TeacherSubscriptionService } from "./subscription.service";
import { PaywallGuard } from "./paywall.guard";
@Module({
  imports: [PrismaModule, TeacherPaymentsModule],
  controllers: [TeacherSubscriptionController, TeacherIntasendController],
  providers: [TeacherSubscriptionService, PaywallGuard],
  exports: [TeacherSubscriptionService, PaywallGuard],
})
export class TeacherModule {}
