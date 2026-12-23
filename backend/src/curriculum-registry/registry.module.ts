import { Module } from "@nestjs/common";
import { CurriculumRegistryController } from "./registry.controller";

@Module({ controllers: [CurriculumRegistryController] })
export class CurriculumRegistryModule {}
