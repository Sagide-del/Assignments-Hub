-- Assignments for chosen learners, school calendars and a trainee's own ratings. Additive: existing rows keep their meaning.

-- individual says that only the listed learners get the work. It stays true when a listed account is removed, so nobody else sees it.
ALTER TABLE "assignment_setting" ADD COLUMN "individual" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "assignment_recipient" (
  "assignment_id" INTEGER NOT NULL, "student_id" INTEGER NOT NULL,
  CONSTRAINT "assignment_recipient_pkey" PRIMARY KEY ("assignment_id", "student_id")
);
CREATE INDEX "assignment_recipient_student_id_idx" ON "assignment_recipient"("student_id");
ALTER TABLE "assignment_recipient" ADD CONSTRAINT "assignment_recipient_assignment_id_fkey"
  FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "assignment_recipient" ADD CONSTRAINT "assignment_recipient_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No school: the platform calendar. replaces_id: a school's own dates for one platform period.
ALTER TABLE "academic_period" ADD COLUMN "school_id" INTEGER, ADD COLUMN "replaces_id" INTEGER;
ALTER TABLE "academic_period" DROP CONSTRAINT "academic_period_kind_check";
ALTER TABLE "academic_period" ADD CONSTRAINT "academic_period_kind_check" CHECK ("kind" IN ('TERM', 'HOLIDAY', 'EXAM'));
ALTER TABLE "academic_period" ADD CONSTRAINT "academic_period_school_id_fkey"
  FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "academic_period" ADD CONSTRAINT "academic_period_replaces_id_fkey"
  FOREIGN KEY ("replaces_id") REFERENCES "academic_period"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "academic_period_school_id_replaces_id_key" ON "academic_period"("school_id", "replaces_id");

-- How sure a trainee feels about each sub-strand, as they rate it themselves.
ALTER TABLE "teacher_trainee_profile" ADD COLUMN "self_ratings" JSONB NOT NULL DEFAULT '{}';
