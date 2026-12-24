-- What each AI request was for and what it cost. Additive: the existing usage log is unchanged.
CREATE TABLE "ai_generation_cost" (
  "id" SERIAL NOT NULL, "purpose" TEXT NOT NULL, "budget_key" TEXT, "item_key" TEXT, "attempt" INTEGER NOT NULL DEFAULT 1,
  "destination" JSONB, "school_id" INTEGER, "user_id" INTEGER, "provider" TEXT NOT NULL, "model" TEXT, "status" TEXT NOT NULL,
  "input_tokens" INTEGER, "output_tokens" INTEGER, "estimated_usd" DOUBLE PRECISION NOT NULL, "actual_usd" DOUBLE PRECISION,
  "prices" JSONB NOT NULL, "resources" INTEGER NOT NULL DEFAULT 0, "error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "settled_at" TIMESTAMP(3),
  CONSTRAINT "ai_generation_cost_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_generation_cost_status_check" CHECK ("status" IN ('RESERVED', 'SUCCESS', 'FAILED'))
);
CREATE INDEX "ai_generation_cost_budget_key_idx" ON "ai_generation_cost"("budget_key");
CREATE INDEX "ai_generation_cost_item_key_idx" ON "ai_generation_cost"("item_key");
CREATE INDEX "ai_generation_cost_created_at_idx" ON "ai_generation_cost"("created_at");

-- What an assignment is for. Kept beside assignments, so existing rows and responses keep their shape.
CREATE TABLE "assignment_setting" (
  "assignment_id" INTEGER NOT NULL, "purpose" TEXT NOT NULL, "period_id" INTEGER, "resource_id" TEXT,
  CONSTRAINT "assignment_setting_pkey" PRIMARY KEY ("assignment_id"),
  CONSTRAINT "assignment_setting_purpose_check" CHECK ("purpose" IN ('HOMEWORK', 'TOPICAL', 'PRACTICAL', 'HOLIDAY', 'REVISION', 'REMEDIAL'))
);
ALTER TABLE "assignment_setting" ADD CONSTRAINT "assignment_setting_assignment_id_fkey"
  FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignment_setting" ADD CONSTRAINT "assignment_setting_period_id_fkey"
  FOREIGN KEY ("period_id") REFERENCES "academic_period"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "assignment_setting" ADD CONSTRAINT "assignment_setting_resource_id_fkey"
  FOREIGN KEY ("resource_id") REFERENCES "personal_resource"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- What a trainee studies and wants to teach in practice.
ALTER TABLE "teacher_trainee_profile" ADD COLUMN "learning_areas" TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN "practice_levels" TEXT[] NOT NULL DEFAULT '{}', ADD COLUMN "practice_subjects" TEXT[] NOT NULL DEFAULT '{}';

-- More generated resources may say which outcomes they came from.
ALTER TABLE "curriculum_resource_provenance" DROP CONSTRAINT "curriculum_resource_provenance_kind_check";
ALTER TABLE "curriculum_resource_provenance" ADD CONSTRAINT "curriculum_resource_provenance_kind_check" CHECK ("kind" IN
  ('question', 'module', 'scheme', 'lesson_plan', 'lesson', 'ai_artifact', 'early_years_activity', 'document', 'form_question', 'assignment_question',
   'recall_card', 'skill_course', 'csl_log', 'report_remark'));
