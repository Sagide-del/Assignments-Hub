import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AuthModule } from "../auth/auth.module";
import { DocumentWriterService } from "../curriculum-registry/document-writer.service";
import { TeacherModule } from "../teacher/teacher.module";
import { PlatformLibraryController, WorkspaceLibraryController } from "./library.controller";
import { LibraryDocumentService } from "./library.service";
import { TraineeController, WorkspaceController } from "./workspace.controller";
import { WorkspaceService } from "./workspace.service";

@Module({
  imports: [AuthModule, AiModule, TeacherModule],
  controllers: [WorkspaceLibraryController, PlatformLibraryController, WorkspaceController, TraineeController],
  providers: [WorkspaceService, LibraryDocumentService, DocumentWriterService],
})
export class WorkspaceModule {}
