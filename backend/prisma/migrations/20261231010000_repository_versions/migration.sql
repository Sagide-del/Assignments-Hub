-- Additive only. Keeps what a repository document said before each change, records withdrawal, and allows extension work.
ALTER TABLE "personal_resource" ADD COLUMN "withdrawn_at" TIMESTAMP(3);

CREATE TABLE "personal_resource_version" (
  "id" SERIAL PRIMARY KEY,
  "resource_id" TEXT NOT NULL REFERENCES "personal_resource"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "review_status" TEXT,
  "replaced_by" INTEGER,
  "replaced_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "personal_resource_version_resource_id_idx" ON "personal_resource_version"("resource_id");

ALTER TABLE "assignment_setting" DROP CONSTRAINT "assignment_setting_purpose_check";
ALTER TABLE "assignment_setting" ADD CONSTRAINT "assignment_setting_purpose_check"
  CHECK ("purpose" IN ('HOMEWORK', 'TOPICAL', 'PRACTICAL', 'HOLIDAY', 'REVISION', 'REMEDIAL', 'EXTENSION'));
