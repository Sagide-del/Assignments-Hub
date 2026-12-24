import { Global, Module } from "@nestjs/common";
import { AcademicController, AcademicPlacementController } from "./academic.controller";
import { AcademicService } from "./academic.service";

// Global because registration, learner, teacher, trainee and platform modules all choose subjects through it.
@Global()
@Module({ controllers: [AcademicController, AcademicPlacementController], providers: [AcademicService], exports: [AcademicService] })
export class AcademicModule {}
