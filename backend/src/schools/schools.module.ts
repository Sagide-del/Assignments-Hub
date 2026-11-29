import { PlatformOperationsController } from "./platform-operations.controller";
import { PlatformOperationsService } from "./platform-operations.service";
import { Module } from "@nestjs/common";
import { SchoolsService } from "./schools.service";
import { SchoolsController } from "./schools.controller";

@Module({
  controllers: [SchoolsController, PlatformOperationsController],
  providers: [SchoolsService, PlatformOperationsService],
  exports: [SchoolsService],
})
export class SchoolsModule {}
