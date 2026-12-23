-- Structured content of curriculum designs. Additive: every new column is nullable and
-- existing rows (including the earlier extraction cues) are untouched.
ALTER TABLE "curriculum_import_course" ADD COLUMN "pathway" TEXT, ADD COLUMN "track" TEXT;
ALTER TABLE "curriculum_import_edition"
  ADD COLUMN "version" TEXT, ADD COLUMN "publication" TEXT, ADD COLUMN "usage_note" TEXT,
  ADD CONSTRAINT "curriculum_import_edition_publication_check"
    CHECK ("publication" IN ('PUBLISHED', 'DRAFT', 'SUPERSEDED', 'UNCONFIRMED'));

-- What a design prints for one sub-strand. Its outcomes are the candidates that point to it,
-- so the experiences, competencies, values and rubric stay related to the right outcomes.
CREATE TABLE "curriculum_import_sub_strand" (
  "fingerprint" TEXT NOT NULL, "id" TEXT NOT NULL, "course" TEXT NOT NULL, "edition" TEXT NOT NULL,
  "ordinal" INTEGER NOT NULL, "number" TEXT, "strand" TEXT NOT NULL, "name" TEXT NOT NULL,
  "guidance" JSONB NOT NULL DEFAULT '{}', "first_page" INTEGER, "last_page" INTEGER,
  "problems" TEXT[] NOT NULL DEFAULT '{}',
  CONSTRAINT "curriculum_import_sub_strand_pkey" PRIMARY KEY ("fingerprint", "id"),
  CONSTRAINT "curriculum_import_sub_strand_pages_check" CHECK ("first_page" > 0 AND "last_page" >= "first_page"),
  CONSTRAINT "curriculum_import_sub_strand_guidance_check" CHECK (jsonb_typeof("guidance") = 'object'),
  CONSTRAINT "curriculum_import_sub_strand_fingerprint_course_edition_fkey" FOREIGN KEY ("fingerprint", "course", "edition")
    REFERENCES "curriculum_import_source_range"("fingerprint", "course", "edition") ON DELETE NO ACTION ON UPDATE NO ACTION
);
CREATE INDEX "curriculum_import_sub_strand_fingerprint_course_edition_idx" ON "curriculum_import_sub_strand"("fingerprint", "course", "edition");

-- NULL: an extraction cue. Set: a complete outcome sentence read from the design.
ALTER TABLE "curriculum_import_candidate" ADD COLUMN "sub_strand" TEXT,
  ADD CONSTRAINT "curriculum_import_candidate_fingerprint_sub_strand_fkey" FOREIGN KEY ("fingerprint", "sub_strand")
    REFERENCES "curriculum_import_sub_strand"("fingerprint", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;
CREATE INDEX "curriculum_import_candidate_fingerprint_sub_strand_idx" ON "curriculum_import_candidate"("fingerprint", "sub_strand");
