-- Work for chosen learners is always stored as unpublished and under a class no learner is in. "released" says whether those
-- learners may open it. A version of the application that does not know about chosen learners therefore shows it to nobody and
-- texts no parents, so going back to one needs no manual step. The triggers hold this even when such a version saves the assignment.
ALTER TABLE "assignment_setting" ADD COLUMN "released" BOOLEAN NOT NULL DEFAULT false;
UPDATE "assignment_setting" s SET "released" = a."is_published" FROM "assignments" a WHERE a."id" = s."assignment_id" AND s."individual";

CREATE FUNCTION keep_chosen_work_closed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW."is_published" OR NEW."target_class" IS DISTINCT FROM 'Chosen learners only')
     AND EXISTS (SELECT 1 FROM "assignment_setting" WHERE "assignment_id" = NEW."id" AND "individual") THEN
    NEW."is_published" := false;
    NEW."target_class" := 'Chosen learners only';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "assignments_chosen_work_closed" BEFORE INSERT OR UPDATE ON "assignments"
  FOR EACH ROW EXECUTE FUNCTION keep_chosen_work_closed();

CREATE FUNCTION close_chosen_work() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "assignments" SET "is_published" = false, "target_class" = 'Chosen learners only' WHERE "id" = NEW."assignment_id";
  RETURN NULL;
END $$;
CREATE TRIGGER "assignment_setting_close_chosen_work" AFTER INSERT OR UPDATE OF "individual" ON "assignment_setting"
  FOR EACH ROW WHEN (NEW."individual") EXECUTE FUNCTION close_chosen_work();

UPDATE "assignments" SET "is_published" = false, "target_class" = 'Chosen learners only'
  WHERE "id" IN (SELECT "assignment_id" FROM "assignment_setting" WHERE "individual");
