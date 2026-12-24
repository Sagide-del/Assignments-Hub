import { Controller, Get, Header, Query } from "@nestjs/common";
import { Public } from "../common/decorators/public.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { PlatformOperationsService } from "./platform-operations.service";

@Controller("platform/operations")
@Roles(Role.PLATFORM_ADMIN)
export class PlatformOperationsController {
  constructor(private readonly service: PlatformOperationsService) {}
  @Get("capabilities")
  @Public()
  @Roles()
  capabilities() {
    return this.service.capabilities();
  }
  @Get("accounts")
  @Header("Cache-Control", "private, no-store")
  accounts(@Query("page") page?: string, @Query("search") search?: string, @Query("type") type?: string) {
    return this.service.accounts(page, search, type);
  }
  @Get("overview")
  @Header("Cache-Control", "private, no-store")
  overview() {
    return this.service.overview();
  }
  @Get("ai-status")
  @Header("Cache-Control", "private, no-store")
  aiStatus() {
    return this.service.aiStatus();
  }
  @Get("payments")
  @Header("Cache-Control", "private, no-store")
  payments(@Query("page") page?: string, @Query("kind") kind?: string) {
    return this.service.payments(page, kind);
  }
}
