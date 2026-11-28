import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { IntasendStkProvider } from "../independent-students/intasend-stk.provider";
import { IntaSendService } from "./intasend.service";
@Module({
  imports: [ConfigModule],
  providers: [IntasendStkProvider, IntaSendService],
  exports: [IntaSendService],
})
export class TeacherPaymentsModule {}
