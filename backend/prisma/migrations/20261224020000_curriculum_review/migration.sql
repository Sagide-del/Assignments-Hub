-- Additive only: review decisions, an append-only audit trail and staging lookup indexes.
-- No existing table is altered and no curriculum record is approved.
CREATE TYPE "CurriculumReviewEntity" AS ENUM ('COURSE', 'EDITION', 'CANDIDATE');

CREATE TYPE "CurriculumReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

CREATE TABLE "curriculum_review" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "entity_type" "CurriculumReviewEntity" NOT NULL,
    "course_id" TEXT,
    "edition_id" TEXT,
    "candidate_id" TEXT,
    "status" "CurriculumReviewStatus" NOT NULL DEFAULT 'PENDING',
    "details" JSONB NOT NULL DEFAULT '{}',
    "rights_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "reviewed_by" INTEGER,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "curriculum_review_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "curriculum_review_event" (
    "id" SERIAL NOT NULL,
    "review_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "from_status" "CurriculumReviewStatus" NOT NULL,
    "to_status" "CurriculumReviewStatus" NOT NULL,
    "reason" TEXT,
    "changes" JSONB NOT NULL DEFAULT '{}',
    "actor_id" INTEGER NOT NULL,
    "actor_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curriculum_review_event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "curriculum_review_entity_type_status_idx" ON "curriculum_review"("entity_type", "status");

CREATE UNIQUE INDEX "curriculum_review_fingerprint_course_id_key" ON "curriculum_review"("fingerprint", "course_id");

CREATE UNIQUE INDEX "curriculum_review_fingerprint_edition_id_key" ON "curriculum_review"("fingerprint", "edition_id");

CREATE UNIQUE INDEX "curriculum_review_fingerprint_candidate_id_key" ON "curriculum_review"("fingerprint", "candidate_id");

CREATE INDEX "curriculum_review_event_review_id_id_idx" ON "curriculum_review_event"("review_id", "id");

CREATE INDEX "curriculum_import_candidate_fingerprint_course_edition_idx" ON "curriculum_import_candidate"("fingerprint", "course", "edition");

CREATE INDEX "curriculum_import_candidate_fingerprint_edition_page_no_idx" ON "curriculum_import_candidate"("fingerprint", "edition", "page_no");

CREATE INDEX "curriculum_import_course_fingerprint_level_idx" ON "curriculum_import_course"("fingerprint", "level");

CREATE INDEX "curriculum_import_course_fingerprint_subject_idx" ON "curriculum_import_course"("fingerprint", "subject");

CREATE INDEX "curriculum_import_edition_fingerprint_document_idx" ON "curriculum_import_edition"("fingerprint", "document");

CREATE INDEX "curriculum_import_listing_fingerprint_document_idx" ON "curriculum_import_listing"("fingerprint", "document");

CREATE INDEX "curriculum_import_source_range_fingerprint_edition_idx" ON "curriculum_import_source_range"("fingerprint", "edition");

ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_fingerprint_fkey" FOREIGN KEY ("fingerprint") REFERENCES "curriculum_import_snapshot"("fingerprint") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_fingerprint_course_id_fkey" FOREIGN KEY ("fingerprint", "course_id") REFERENCES "curriculum_import_course"("fingerprint", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_fingerprint_edition_id_fkey" FOREIGN KEY ("fingerprint", "edition_id") REFERENCES "curriculum_import_edition"("fingerprint", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_fingerprint_candidate_id_fkey" FOREIGN KEY ("fingerprint", "candidate_id") REFERENCES "curriculum_import_candidate"("fingerprint", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_review_event" ADD CONSTRAINT "curriculum_review_event_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "curriculum_review"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- One target per review, and rights/reason rules the API cannot bypass.
ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_target_check" CHECK (
  ("entity_type" = 'COURSE' AND "course_id" IS NOT NULL AND "edition_id" IS NULL AND "candidate_id" IS NULL) OR
  ("entity_type" = 'EDITION' AND "edition_id" IS NOT NULL AND "course_id" IS NULL AND "candidate_id" IS NULL) OR
  ("entity_type" = 'CANDIDATE' AND "candidate_id" IS NOT NULL AND "course_id" IS NULL AND "edition_id" IS NULL)
);
ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_rights_check" CHECK (
  ("rights_confirmed" = FALSE OR "entity_type" = 'EDITION') AND
  NOT ("entity_type" = 'EDITION' AND "status" = 'APPROVED' AND "rights_confirmed" = FALSE)
);
ALTER TABLE "curriculum_review" ADD CONSTRAINT "curriculum_review_reason_check" CHECK (
  "status" NOT IN ('REJECTED', 'WITHDRAWN') OR length(btrim(coalesce("reason", ''))) > 0
);

CREATE FUNCTION curriculum_review_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'curriculum_review_event is append-only';
END $$;
CREATE TRIGGER curriculum_review_event_no_change BEFORE UPDATE OR DELETE ON "curriculum_review_event"
  FOR EACH ROW EXECUTE FUNCTION curriculum_review_event_append_only();
CREATE TRIGGER curriculum_review_event_no_truncate BEFORE TRUNCATE ON "curriculum_review_event"
  FOR EACH STATEMENT EXECUTE FUNCTION curriculum_review_event_append_only();
