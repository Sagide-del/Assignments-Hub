-- Information added to, or settled about, a sub-strand after its import. Additive: imported rows
-- stay as they were read, and this table is append-only, so the original text is never lost.
CREATE TABLE "curriculum_supplement" (
  "id" SERIAL NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "sub_strand" TEXT NOT NULL,
  "fields" JSONB NOT NULL DEFAULT '{}',
  "resolved" TEXT[] NOT NULL DEFAULT '{}',
  "source_title" TEXT NOT NULL,
  "source_url" TEXT,
  "pages" TEXT NOT NULL,
  "origin" TEXT NOT NULL,
  "note" TEXT,
  "content_hash" TEXT NOT NULL,
  "actor_id" INTEGER NOT NULL,
  "actor_name" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "curriculum_supplement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "curriculum_supplement_fields_check" CHECK (jsonb_typeof("fields") = 'object'),
  -- A volunteer's copy needs its own permission, so it is not an origin here.
  CONSTRAINT "curriculum_supplement_origin_check" CHECK ("origin" IN ('KICD', 'ORGANISATION')),
  CONSTRAINT "curriculum_supplement_fingerprint_sub_strand_fkey" FOREIGN KEY ("fingerprint", "sub_strand")
    REFERENCES "curriculum_import_sub_strand"("fingerprint", "id") ON DELETE NO ACTION ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX "curriculum_supplement_fingerprint_sub_strand_content_hash_key" ON "curriculum_supplement"("fingerprint", "sub_strand", "content_hash");

CREATE FUNCTION curriculum_supplement_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'curriculum_supplement is append-only';
END $$;
CREATE TRIGGER curriculum_supplement_no_change BEFORE UPDATE OR DELETE ON "curriculum_supplement"
  FOR EACH ROW EXECUTE FUNCTION curriculum_supplement_append_only();
CREATE TRIGGER curriculum_supplement_no_truncate BEFORE TRUNCATE ON "curriculum_supplement"
  FOR EACH STATEMENT EXECUTE FUNCTION curriculum_supplement_append_only();
