ALTER TABLE "users" ADD COLUMN "isIndependentTeacher" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "IndependentTeacherProfile" (
 "id" TEXT NOT NULL, "teacher_id" INTEGER NOT NULL, "email" TEXT NOT NULL,
 "phone" TEXT NOT NULL, "school_name" TEXT, "teaching_subjects" JSONB NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "IndependentTeacherProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "IndependentTeacherProfile_teacher_id_key" ON "IndependentTeacherProfile"("teacher_id");
CREATE UNIQUE INDEX "IndependentTeacherProfile_email_key" ON "IndependentTeacherProfile"("email");
ALTER TABLE "IndependentTeacherProfile" ADD CONSTRAINT "IndependentTeacherProfile_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
