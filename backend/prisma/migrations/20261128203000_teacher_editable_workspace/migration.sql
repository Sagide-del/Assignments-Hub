-- AlterTable
ALTER TABLE "Scheme_of_Work" ADD COLUMN     "revision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "Teacher_Timetable" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "timetable_json" JSONB NOT NULL,

    CONSTRAINT "Teacher_Timetable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson_Plan" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subject" TEXT NOT NULL,
    "grade_level" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "week" INTEGER NOT NULL,
    "scheme_id" TEXT NOT NULL,
    "outcomes" TEXT NOT NULL,
    "activities" TEXT NOT NULL,
    "assessment" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "Lesson_Plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Records_Of_Work" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "week" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "entries_json" JSONB NOT NULL,
    "hod_review_reported" BOOLEAN NOT NULL DEFAULT false,
    "hod_review_reported_at" TIMESTAMP(3),

    CONSTRAINT "Records_Of_Work_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson_Note" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subject" TEXT NOT NULL,
    "grade_level" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "content_html" TEXT NOT NULL,

    CONSTRAINT "Lesson_Note_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conduct_Record" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "student_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "incident" TEXT NOT NULL,
    "action_taken" TEXT NOT NULL,

    CONSTRAINT "Conduct_Record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Teacher_Evidence" (
    "id" TEXT NOT NULL,
    "teacher_id" INTEGER NOT NULL,
    "school_id" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "term" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "notes" TEXT NOT NULL,
    "applicable" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Teacher_Evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Teacher_Timetable_school_id_teacher_id_idx" ON "Teacher_Timetable"("school_id", "teacher_id");

-- CreateIndex
CREATE UNIQUE INDEX "Teacher_Timetable_teacher_id_school_id_term_year_key" ON "Teacher_Timetable"("teacher_id", "school_id", "term", "year");

-- CreateIndex
CREATE INDEX "Lesson_Plan_school_id_teacher_id_idx" ON "Lesson_Plan"("school_id", "teacher_id");

-- CreateIndex
CREATE INDEX "Records_Of_Work_school_id_teacher_id_idx" ON "Records_Of_Work"("school_id", "teacher_id");

-- CreateIndex
CREATE UNIQUE INDEX "Records_Of_Work_teacher_id_school_id_term_year_week_key" ON "Records_Of_Work"("teacher_id", "school_id", "term", "year", "week");

-- CreateIndex
CREATE INDEX "Lesson_Note_school_id_teacher_id_idx" ON "Lesson_Note"("school_id", "teacher_id");

-- CreateIndex
CREATE INDEX "Conduct_Record_school_id_teacher_id_idx" ON "Conduct_Record"("school_id", "teacher_id");

-- CreateIndex
CREATE INDEX "Teacher_Evidence_teacher_id_school_id_term_year_idx" ON "Teacher_Evidence"("teacher_id", "school_id", "term", "year");

-- CreateIndex
CREATE INDEX "Teacher_Evidence_school_id_teacher_id_idx" ON "Teacher_Evidence"("school_id", "teacher_id");

-- AddForeignKey
ALTER TABLE "Teacher_Timetable" ADD CONSTRAINT "Teacher_Timetable_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lesson_Plan" ADD CONSTRAINT "Lesson_Plan_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Records_Of_Work" ADD CONSTRAINT "Records_Of_Work_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Lesson_Note" ADD CONSTRAINT "Lesson_Note_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Conduct_Record" ADD CONSTRAINT "Conduct_Record_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Conduct_Record" ADD CONSTRAINT "Conduct_Record_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "Teacher_Evidence" ADD CONSTRAINT "Teacher_Evidence_teacher_id_school_id_fkey" FOREIGN KEY ("teacher_id", "school_id") REFERENCES "users"("id", "school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

