import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AuthModule } from "../auth/auth.module";
import { DocumentWriterService } from "../curriculum-registry/document-writer.service";
import { ProvisionalTestingController, ProvisionalTestingService } from "../curriculum-registry/provisional.service";
import { LearningCoachModule } from "../learning-coach/learning-coach.module";
import { TeacherModule } from "../teacher/teacher.module";
import { PlatformLibraryController, WorkspaceLibraryController } from "./library.controller";
import { AcademicCalendarService, PlatformCalendarController, WorkspaceCalendarController } from "./calendar.service";
import { CurriculumExplorerController, CurriculumExplorerService } from "./explorer.service";
import { LearningProgressController, LearningProgressService } from "./learning.service";
import { LibraryDocumentService } from "./library.service";
import { TraineeController, WorkspaceController } from "./workspace.controller";
import { WorkspaceService } from "./workspace.service";

@Module({
  imports: [AuthModule, AiModule, LearningCoachModule, TeacherModule],
  controllers: [ProvisionalTestingController, WorkspaceLibraryController, PlatformLibraryController, PlatformCalendarController, WorkspaceCalendarController, LearningProgressController, CurriculumExplorerController, WorkspaceController, TraineeController],
  providers: [ProvisionalTestingService, WorkspaceService, CurriculumExplorerService, AcademicCalendarService, LearningProgressService, LibraryDocumentService, DocumentWriterService],
})
export class WorkspaceModule {}
