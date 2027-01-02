import { Module } from "@nestjs/common";
import { AiModule } from "../ai/ai.module";
import { AuthModule } from "../auth/auth.module";
import { DocumentWriterService } from "../curriculum-registry/document-writer.service";
import { ProvisionalTestingController, ProvisionalTestingService } from "../curriculum-registry/provisional.service";
import { LearningCoachModule } from "../learning-coach/learning-coach.module";
import { TeacherModule } from "../teacher/teacher.module";
import { PlatformLibraryController, WorkspaceLibraryController } from "./library.controller";
import { AcademicCalendarService, PlatformCalendarController, SchoolCalendarController, WorkspaceCalendarController } from "./calendar.service";
import { CoverageController, CoverageService } from "./coverage.service";
import { TraineeCoachController, TraineeCoachService } from "./trainee-coach.service";
import { CurriculumExplorerController, CurriculumExplorerService } from "./explorer.service";
import { LearningProgressController, LearningProgressService } from "./learning.service";
import { LibraryDocumentService } from "./library.service";
import { TraineeController, WorkspaceController } from "./workspace.controller";
import { TraineeExamAdminController, TraineeExamController, TraineeExamService } from "./trainee-exam.service";
import { TraineeTopicAdminController, TraineeTopicController, TraineeTopicService } from "./trainee-topic.service";
import { WorkspaceService } from "./workspace.service";

@Module({
  imports: [AuthModule, AiModule, LearningCoachModule, TeacherModule],
  controllers: [CoverageController, TraineeCoachController, TraineeExamController, TraineeExamAdminController, TraineeTopicController, TraineeTopicAdminController, ProvisionalTestingController, WorkspaceLibraryController, PlatformLibraryController, PlatformCalendarController, SchoolCalendarController, WorkspaceCalendarController, LearningProgressController, CurriculumExplorerController, WorkspaceController, TraineeController],
  providers: [CoverageService, TraineeCoachService, TraineeExamService, TraineeTopicService, ProvisionalTestingService, WorkspaceService, CurriculumExplorerService, AcademicCalendarService, LearningProgressService, LibraryDocumentService, DocumentWriterService],
  exports: [LearningProgressService],
})
export class WorkspaceModule {}
