import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import { extname } from "path";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AuditAction } from "../common/decorators/audit.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { Role } from "../common/enums/role.enum";
import { StartLearningSessionDto } from "./dto/start-learning-session.dto";
import { SubmitLearningAnswerDto } from "./dto/submit-learning-answer.dto";
import { LearningCoachService } from "./learning-coach.service";
import { ReportCardService } from "./report-card.service";
import { ConfirmReportCardDto } from "./dto/confirm-report-card.dto";
import { CompleteLessonDto } from "./dto/complete-lesson.dto";
import { LessonService } from "./lesson.service";

@ApiTags("Learning Coach")
@ApiBearerAuth()
@Controller("learning-coach")
@Roles(Role.STUDENT)
export class LearningCoachController {
  constructor(
    private readonly learningCoach: LearningCoachService,
    private readonly reports: ReportCardService,
    private readonly lessons: LessonService,
  ) {}

  @Get("catalog")
  @ApiOperation({
    summary:
      "List approved, grade-appropriate topics available for adaptive practice",
  })
  catalog(@CurrentUser() actor: AuthenticatedUser) {
    return this.learningCoach.catalog(actor);
  }

  @Get("plans")
  @ApiOperation({ summary: "List the learner’s saved topic mastery plans" })
  plans(@CurrentUser() actor: AuthenticatedUser) {
    return this.learningCoach.plans(actor);
  }

  @Get("mistakes")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List Coach questions this learner has not yet corrected" })
  mistakes(@CurrentUser() actor: AuthenticatedUser) {
    return this.learningCoach.mistakes(actor);
  }

  @Post("mistakes/answers")
  @AuditAction("learning_coach.mistake_retried")
  @ApiOperation({ summary: "Retry one earlier mistake" })
  retryMistake(
    @Body() dto: SubmitLearningAnswerDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.learningCoach.retryMistake(dto, actor);
  }

  @Get("lessons/topics")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "List curriculum topics available for guided Socratic lessons" })
  lessonTopics(@CurrentUser() actor: AuthenticatedUser, @Query("subject") subject?: string) {
    return this.lessons.topics(actor, subject);
  }

  @Get("lessons/:subject/:topic")
  @Header("Cache-Control", "private, no-store")
  @ApiOperation({ summary: "Open a guided topic lesson, generating a safe cached script if required" })
  lesson(
    @Param("subject") subject: string,
    @Param("topic") topic: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lessons.open(subject, topic, actor);
  }

  @Post("lessons/:id/complete")
  @ApiOperation({ summary: "Mark a guided lesson complete for the current learner" })
  completeLesson(
    @Param("id") id: string,
    @Body() dto: CompleteLessonDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.lessons.complete(id, dto.answers, actor);
  }

  @Get("report-cards")
  @ApiOperation({
    summary: "List this learner’s private report-card references",
  })
  reportCards(@CurrentUser() actor: AuthenticatedUser) {
    return this.reports.list(actor);
  }

  @Get("report-cards/:id/preview")
  @ApiOperation({
    summary: "Create a short-lived private preview URL for a learner report card",
  })
  reportCardPreview(
    @Param("id", ParseIntPipe) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.reports.previewUrl(id, actor);
  }

  @Post("report-cards")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (_req, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        const allowed =
          (file.mimetype === "application/pdf" && extension === ".pdf") ||
          (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype) &&
            [".jpg", ".jpeg", ".png", ".webp"].includes(extension));
        callback(
          allowed
            ? null
            : new BadRequestException(
                "Upload a PDF, JPG, PNG, or WEBP report card.",
              ),
          allowed,
        );
      },
    }),
  )
  @AuditAction("learning_coach.report_card_uploaded")
  @ApiOperation({
    summary:
      "Upload a private CBC end-term report card for future coaching linkage",
  })
  uploadReportCard(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    if (!file)
      throw new BadRequestException(
        "Choose a report-card PDF or image to upload.",
      );
    return this.reports.upload(file, actor);
  }

  @Post("report-cards/:id/confirm")
  @ApiOperation({
    summary:
      "Confirm report-card scores and generate a private learning profile",
  })
  confirmReportCard(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ConfirmReportCardDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.reports.confirm(id, dto, actor);
  }

  @Post("sessions")
  @AuditAction("learning_coach.session_started")
  @ApiOperation({
    summary: "Start a private diagnostic or adaptive practice session",
  })
  start(
    @Body() dto: StartLearningSessionDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.learningCoach.start(dto, actor);
  }

  @Post("sessions/:id/answers")
  @AuditAction("learning_coach.answer_submitted")
  @ApiOperation({
    summary:
      "Submit one practice answer and receive immediate learning feedback",
  })
  answer(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: SubmitLearningAnswerDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.learningCoach.answer(id, dto, actor);
  }
}
