import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AuthModule } from "../auth/auth.module";
import { DocumentWriterService } from "../curriculum-registry/document-writer.service";
import { TeacherModule } from "../teacher/teacher.module";
import { PlatformLibraryController, WorkspaceLibraryController } from "./library.controller";
import { AcademicCalendarService, PlatformCalendarController, WorkspaceCalendarController } from "./calendar.service";
import { LibraryDocumentService } from "./library.service";
import { TraineeController, WorkspaceController } from "./workspace.controller";
import { WorkspaceService } from "./workspace.service";

@Module({
  imports: [AuthModule, AiModule, TeacherModule],
  controllers: [WorkspaceLibraryController, PlatformLibraryController, PlatformCalendarController, WorkspaceCalendarController, WorkspaceController, TraineeController],
  providers: [WorkspaceService, AcademicCalendarService, LibraryDocumentService, DocumentWriterService],
})
export class WorkspaceModule {}
