-- Where a reviewed resource appears, what a person did with it, and the academic calendar.
-- Additive: publications without a component stay where they were, in the document list.

CREATE TABLE "academic_period" (
  "id" SERIAL NOT NULL, "name" TEXT NOT NULL, "kind" TEXT NOT NULL, "starts_on" DATE NOT NULL, "ends_on" DATE NOT NULL,
  "created_by" INTEGER NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "academic_period_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "academic_period_kind_check" CHECK ("kind" IN ('TERM', 'HOLIDAY')),
  CONSTRAINT "academic_period_dates_check" CHECK ("ends_on" >= "starts_on")
);
CREATE INDEX "academic_period_starts_on_idx" ON "academic_period"("starts_on");

-- component and lab hold keys from curriculum-registry/destinations.ts. series_id groups one scheduled rotation.
ALTER TABLE "personal_resource_publication" ADD COLUMN "component" TEXT, ADD COLUMN "lab" TEXT, ADD COLUMN "tool" TEXT,
  ADD COLUMN "period_id" INTEGER, ADD COLUMN "series_id" TEXT;
ALTER TABLE "personal_resource_publication" ADD CONSTRAINT "personal_resource_publication_lab_check" CHECK ("tool" IS NULL OR "lab" IS NOT NULL);
ALTER TABLE "personal_resource_publication" ADD CONSTRAINT "personal_resource_publication_period_id_fkey"
  FOREIGN KEY ("period_id") REFERENCES "academic_period"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "personal_resource_publication_series_id_idx" ON "personal_resource_publication"("series_id");

-- A reader's own record. It stays when a publication ends.
CREATE TABLE "personal_resource_progress" (
  "resource_id" TEXT NOT NULL, "user_id" INTEGER NOT NULL, "status" TEXT NOT NULL, "evidence" TEXT, "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "personal_resource_progress_pkey" PRIMARY KEY ("resource_id", "user_id"),
  CONSTRAINT "personal_resource_progress_status_check" CHECK ("status" IN ('STARTED', 'COMPLETED'))
);
CREATE INDEX "personal_resource_progress_user_id_idx" ON "personal_resource_progress"("user_id");
ALTER TABLE "personal_resource_progress" ADD CONSTRAINT "personal_resource_progress_resource_id_fkey"
  FOREIGN KEY ("resource_id") REFERENCES "personal_resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "personal_resource_progress" ADD CONSTRAINT "personal_resource_progress_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
