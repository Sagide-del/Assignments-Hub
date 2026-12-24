-- Generated resources. Additive: existing rows and responses keep their meaning.

-- Which approved curriculum records a generated resource was written from. Kept apart from both
-- the official curriculum records and the content itself, so no existing API changes shape.
CREATE TABLE "curriculum_resource_provenance" (
  "id" SERIAL NOT NULL, "kind" TEXT NOT NULL, "resource_id" TEXT NOT NULL, "level" TEXT NOT NULL, "subject" TEXT NOT NULL,
  "provenance" JSONB NOT NULL, "created_by" INTEGER, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "curriculum_resource_provenance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_resource_provenance_kind_check" CHECK ("kind" IN
    ('question', 'module', 'scheme', 'lesson_plan', 'lesson', 'ai_artifact', 'early_years_activity', 'document'))
);
CREATE UNIQUE INDEX "curriculum_resource_provenance_kind_resource_id_key" ON "curriculum_resource_provenance"("kind", "resource_id");
CREATE INDEX "curriculum_resource_provenance_level_subject_idx" ON "curriculum_resource_provenance"("level", "subject");

-- The workspace document store also holds platform documents. review_status is NULL for a person's own document.
ALTER TABLE "personal_resource" ADD COLUMN "review_status" TEXT, ADD COLUMN "level" TEXT, ADD COLUMN "subject" TEXT, ADD COLUMN "strand" TEXT,
  ADD COLUMN "difficulty" TEXT, ADD COLUMN "content_hash" TEXT, ADD COLUMN "generation_job_id" TEXT, ADD COLUMN "reviewed_by" INTEGER, ADD COLUMN "reviewed_at" TIMESTAMP(3),
  ADD CONSTRAINT "personal_resource_review_status_check" CHECK ("review_status" IN ('DRAFT', 'APPROVED', 'REJECTED')),
  ADD CONSTRAINT "personal_resource_platform_check" CHECK ("review_status" IS NULL OR ("level" IS NOT NULL AND "subject" IS NOT NULL AND "content_hash" IS NOT NULL));
CREATE UNIQUE INDEX "personal_resource_platform_hash_key" ON "personal_resource"("content_hash") WHERE "review_status" IS NOT NULL;
CREATE INDEX "personal_resource_review_status_level_subject_idx" ON "personal_resource"("review_status", "level", "subject");

-- Who may see an approved platform document, and when.
CREATE TABLE "personal_resource_publication" (
  "id" SERIAL NOT NULL, "resource_id" TEXT NOT NULL, "profile" "WorkspaceProfile" NOT NULL, "school_id" INTEGER,
  "requires_subscription" BOOLEAN NOT NULL DEFAULT false, "publish_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expires_at" TIMESTAMP(3),
  "cycle_weeks" INTEGER, "cycle_week" INTEGER, "created_by" INTEGER NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "personal_resource_publication_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "personal_resource_publication_school_check" CHECK ("school_id" IS NULL OR "profile" IN ('LS', 'TS')),
  CONSTRAINT "personal_resource_publication_dates_check" CHECK ("expires_at" IS NULL OR "expires_at" > "publish_at"),
  CONSTRAINT "personal_resource_publication_cycle_check" CHECK (("cycle_weeks" IS NULL AND "cycle_week" IS NULL)
    OR ("cycle_weeks" BETWEEN 2 AND 52 AND "cycle_week" BETWEEN 1 AND "cycle_weeks"))
);
CREATE INDEX "personal_resource_publication_resource_id_idx" ON "personal_resource_publication"("resource_id");
CREATE INDEX "personal_resource_publication_profile_publish_at_idx" ON "personal_resource_publication"("profile", "publish_at");
ALTER TABLE "personal_resource_publication" ADD CONSTRAINT "personal_resource_publication_resource_id_fkey"
  FOREIGN KEY ("resource_id") REFERENCES "personal_resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "personal_resource_publication" ADD CONSTRAINT "personal_resource_publication_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Two more document types. generation_enabled stays false for every type.
UPDATE "curriculum_resource_type" SET "status" = 'ACTIVE', "category" = 'LEARNER', "curriculum_scope" = 'SCHOOL' WHERE "code" = 'LABORATORY_ACTIVITY';
INSERT INTO "curriculum_resource_type" ("code", "label", "category", "curriculum_scope", "sort_order", "teacher_only", "status")
  VALUES ('PRACTICAL_ACTIVITY', 'Practical activity', 'LEARNER', 'SCHOOL', 44, false, 'ACTIVE') ON CONFLICT DO NOTHING;
INSERT INTO "curriculum_resource_type_profile" ("type_code", "teacher_only", "profile")
  SELECT t, false, p::"WorkspaceProfile" FROM unnest(ARRAY['LABORATORY_ACTIVITY', 'PRACTICAL_ACTIVITY']) t, unnest(ARRAY['LS', 'LI', 'TS', 'TI']) p ON CONFLICT DO NOTHING;
