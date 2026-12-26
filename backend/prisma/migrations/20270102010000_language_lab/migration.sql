-- Additive only. Language Lab activities written for an approved outcome, and each learner's own attempts.
CREATE TABLE "language_activity" (
  "id" TEXT PRIMARY KEY,
  "grade" INTEGER NOT NULL,
  "subject" TEXT NOT NULL,
  "skill" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_by" INTEGER,
  "reviewed_by" INTEGER,
  "reviewed_by_name" TEXT,
  "reviewed_at" TIMESTAMP(3),
  "review_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "language_activity_status_check" CHECK ("status" IN ('DRAFT', 'APPROVED', 'WITHDRAWN'))
);
CREATE INDEX "language_activity_grade_status_idx" ON "language_activity"("grade", "status");

CREATE TABLE "language_work" (
  "id" TEXT PRIMARY KEY,
  "activity_id" TEXT NOT NULL REFERENCES "language_activity"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "student_id" INTEGER NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "school_id" INTEGER NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "attempt" INTEGER NOT NULL,
  "activity_version" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "answers" JSONB NOT NULL DEFAULT '{}',
  "revision" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  "score" INTEGER,
  "max_score" INTEGER,
  "teacher_level" TEXT,
  "teacher_comment" TEXT,
  "reviewed_by" INTEGER,
  "reviewed_at" TIMESTAMP(3),
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "saved_at" TIMESTAMP(3),
  "submitted_at" TIMESTAMP(3),
  CONSTRAINT "language_work_status_check" CHECK ("status" IN ('IN_PROGRESS', 'COMPLETED', 'AWAITING_REVIEW', 'REVIEWED'))
);
CREATE UNIQUE INDEX "language_work_activity_id_student_id_attempt_key" ON "language_work"("activity_id", "student_id", "attempt");
CREATE INDEX "language_work_student_id_idx" ON "language_work"("student_id");
CREATE INDEX "language_work_school_id_status_idx" ON "language_work"("school_id", "status");

-- The curriculum link accepts the new kind. Existing kinds and rows are unchanged.
ALTER TABLE "curriculum_resource_provenance" DROP CONSTRAINT "curriculum_resource_provenance_kind_check";
ALTER TABLE "curriculum_resource_provenance" ADD CONSTRAINT "curriculum_resource_provenance_kind_check" CHECK ("kind" IN
  ('question', 'module', 'scheme', 'lesson_plan', 'lesson', 'ai_artifact', 'early_years_activity', 'document', 'form_question', 'assignment_question',
   'recall_card', 'skill_course', 'csl_log', 'report_remark', 'language_activity'));
