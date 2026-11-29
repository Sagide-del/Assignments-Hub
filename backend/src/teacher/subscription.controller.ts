import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { TeacherSubscriptionService } from "./subscription.service";
import { InitiateTeacherPaymentDto } from "./dto/initiate-teacher-payment.dto";
@Controller("teacher/subscription")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TEACHER)
export class TeacherSubscriptionController {
  constructor(private readonly subscriptions: TeacherSubscriptionService) {}
  @Get("status") @Header("Cache-Control", "no-store") status(
    @Req() req: { user: AuthenticatedUser },
    @Query("recover") recover?: string,
  ) {
    return this.subscriptions.getStatus(req.user.id, recover !== "false");
  }
  @Post("initiate")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Header("Cache-Control", "no-store")
  initiate(
    @Req() req: { user: AuthenticatedUser },
    @Body() dto: InitiateTeacherPaymentDto,
  ) {
    return this.subscriptions.initiatePayment(req.user.id, dto.phone);
  }
  @Get("payment/:id") @Header("Cache-Control", "no-store") payment(
    @Req() req: { user: AuthenticatedUser },
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    return this.subscriptions.getPayment(req.user.id, id);
  }
}
