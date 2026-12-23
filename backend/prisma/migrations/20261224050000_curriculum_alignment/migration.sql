-- Additive only. It extends the optional link table from this same release and
-- changes no learner, teacher, school, assessment or payment table.
CREATE TYPE "CurriculumAlignment" AS ENUM ('VERIFIED_ALIGNED', 'PARTIALLY_ALIGNED', 'ENRICHMENT', 'REQUIRES_REVIEW');

ALTER TABLE "curriculum_feature_link"
  ADD COLUMN "capability" TEXT,
  ADD COLUMN "alignment" "CurriculumAlignment" NOT NULL DEFAULT 'REQUIRES_REVIEW',
  ADD COLUMN "note" TEXT,
  ADD COLUMN "outcome_version" INTEGER,
  ADD COLUMN "assessed_by" INTEGER,
  ADD COLUMN "assessed_by_name" TEXT,
  ADD COLUMN "assessed_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_capability_key" ON "curriculum_feature_link"("review_id", "capability");

-- Rules the Prisma schema cannot express. A built-in tool (capability) is one more possible target.
ALTER TABLE "curriculum_feature_link" DROP CONSTRAINT "curriculum_feature_link_one_target";
ALTER TABLE "curriculum_feature_link"
  ADD CONSTRAINT "curriculum_feature_link_one_target" CHECK (num_nonnulls(
    "lab_id", "module_id", "assignment_id", "question_id", "skill_course_id", "csl_activity_id", "music_song_id", "mnemonic_card_id", "lesson_id", "capability") = 1),
  -- Nothing counts as aligned without a named person, a reason and the exact outcome version they judged.
  ADD CONSTRAINT "curriculum_feature_link_assessed" CHECK ("alignment" = 'REQUIRES_REVIEW' OR (
    length(btrim("note")) >= 5 AND num_nonnulls("note", "outcome_version", "assessed_by", "assessed_by_name", "assessed_at") = 5));
