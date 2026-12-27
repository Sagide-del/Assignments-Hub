-- Additive only. The KICD sub-strand an activity belongs to, and one community project per learner per grade.
ALTER TABLE "CSL_Logbook" ADD COLUMN "sub_strand" TEXT;

CREATE TABLE "CSL_Project" (
  "id" TEXT NOT NULL,
  "student_id" INTEGER NOT NULL,
  "school_id" INTEGER NOT NULL,
  "grade" INTEGER NOT NULL,
  "title" TEXT NOT NULL DEFAULT '',
  "answers" JSONB NOT NULL DEFAULT '{}',
  "status" TEXT NOT NULL DEFAULT 'PLANNING',
  "feedback" TEXT,
  "sent_at" TIMESTAMP(3),
  "reviewed_by" INTEGER,
  "reviewed_at" TIMESTAMP(3),
  "revision" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CSL_Project_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CSL_Project_status_check" CHECK ("status" IN ('PLANNING', 'PLAN_SENT', 'ACTIVE', 'REPORT_SENT', 'COMPLETE')),
  CONSTRAINT "CSL_Project_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CSL_Project_student_id_grade_key" ON "CSL_Project"("student_id", "grade");
CREATE INDEX "CSL_Project_school_id_status_sent_at_idx" ON "CSL_Project"("school_id", "status", "sent_at");
