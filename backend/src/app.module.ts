import { IndependentTeacherGuard } from './common/guards/independent-teacher.guard';
import { CurriculumRegistryModule } from './curriculum-registry/registry.module';
import { AcademicModule } from './academic/academic.module';
import { TeacherModule } from "./teacher/teacher.module";
import { ReportBookModule } from "./report-book/report-book.module";
import { CareerModule } from './career/career.module';
import { StudentModule } from './student/student.module';
import { StudentCurriculumGuard } from './student/student-curriculum.guard';
import { StudentCurriculumInterceptor } from './student/student-curriculum.interceptor';
import {StudyHubModule} from "./study-hub/study-hub.module";
import { CslModule } from "./csl/csl.module";
import { SbaModule } from "./sba/sba.module";
import { TeacherScopeModule } from "./teacher-scope/teacher-scope.module";
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';

import { CmsModule } from './cms/cms.module';
import { WorkspaceModule } from './workspace/workspace.module';
import { TraineeGuard } from './common/guards/trainee.guard';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { SchoolsModule } from './schools/schools.module';
import { UsersModule } from './users/users.module';
import { AuditModule } from './audit/audit.module';

import { AssignmentsModule } from './assignments/assignments.module';
import { SubmissionsModule } from './submissions/submissions.module';

import { LabSessionsModule } from './lab-sessions/lab-sessions.module';
import { LabsModule } from './labs/labs.module';

import { CslActivitiesModule } from './csl-activities/csl-activities.module';
import { CslSubmissionsModule } from './csl-submissions/csl-submissions.module';

import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { PaymentModule } from './payment/payment.module';

import { ReportsModule } from './reports/reports.module';
import { UploadsModule } from './uploads/uploads.module';

import { SmsModule } from './sms/sms.module';

import { PathwaysModule } from './pathways/pathways.module';
import { SupportNeedsModule } from './support-needs/support-needs.module';
import { StemModule } from './stem/stem.module';
import { TalentsModule } from './talents/talents.module';
import { MentorshipModule } from './mentorship/mentorship.module';
import { MessagesModule } from './messages/messages.module';
import { IndependentStudentsModule } from './independent-students/independent-students.module';

import { AiModule } from './ai/ai.module';
import { AiContentModule } from './ai-content/ai-content.module';
import { QuestionBankModule } from './question-bank/question-bank.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { SkillsModule } from './skills/skills.module';
import { ResourcesModule } from './resources/resources.module';
import { AcademicResultsModule } from './academic-results/academic-results.module';
import { PresenceModule } from './presence/presence.module';
import { KjseaModule } from './kjsea/kjsea.module';
import { LearningCoachModule } from './learning-coach/learning-coach.module';
import { EarlyYearsModule } from './early-years/early-years.module';
import { SbaEvidenceModule } from './sba-evidence/sba-evidence.module';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { TenantGuard } from './common/guards/tenant.guard';
import { IndependentTrialGuard } from './common/guards/independent-trial.guard';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),

    PrismaModule,
    CurriculumRegistryModule,
    AcademicModule,
    WorkspaceModule,
    ReportBookModule,
    CareerModule,
    TeacherScopeModule,
    TeacherModule,
    SbaModule,
    CslModule,

    CmsModule,

    AuditModule,

    AuthModule,

    SchoolsModule,

    UsersModule,

    AssignmentsModule,

    SubmissionsModule,

    LabSessionsModule,

    LabsModule,

    CslActivitiesModule,

    CslSubmissionsModule,

    SubscriptionsModule,

    PaymentModule,

    ReportsModule,

    UploadsModule,

    SmsModule,

    PathwaysModule,

    SupportNeedsModule,

    StemModule,

    TalentsModule,

    MentorshipModule,

    MessagesModule,

    IndependentStudentsModule,

    AiModule,

    AiContentModule,

    QuestionBankModule,
    AnalyticsModule,

    SkillsModule,

    ResourcesModule,

    AcademicResultsModule,

    PresenceModule,

    LearningCoachModule,
    StudyHubModule,
    StudentModule,

    EarlyYearsModule,

    SbaEvidenceModule,

    KjseaModule,
  ],

  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },

    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },

    {
      provide: APP_GUARD,
      useClass: TenantGuard,
    },

    {
      provide: APP_GUARD,
      useClass: IndependentTrialGuard,
    },
    { provide: APP_GUARD, useClass: IndependentTeacherGuard },
    { provide: APP_GUARD, useClass: TraineeGuard },
    { provide: APP_GUARD, useClass: StudentCurriculumGuard },
    { provide: APP_INTERCEPTOR, useClass: StudentCurriculumInterceptor },
  ],
})
export class AppModule {}
