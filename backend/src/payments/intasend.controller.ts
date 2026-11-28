import {
  Body,
  Controller,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
} from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { Public } from "../common/decorators/public.decorator";
import { TeacherSubscriptionService } from "../teacher/subscription.service";
@Controller("payments")
export class TeacherIntasendController {
  constructor(private readonly subscriptions: TeacherSubscriptionService) {}
  @Post("teacher-callback")
  @Public()
  @SkipThrottle()
  @HttpCode(200)
  callback(@Body() body: unknown, @Req() request: RawBodyRequest<Request>) {
    return this.subscriptions.acceptCallback(
      body,
      request.rawBody?.toString("utf8") ?? JSON.stringify(body),
    );
  }
}
