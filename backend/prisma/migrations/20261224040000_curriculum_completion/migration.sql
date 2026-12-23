-- Additive only: no existing table, column or row is changed.
CREATE TYPE "WorkspaceProfile" AS ENUM ('LS', 'LI', 'TS', 'TI', 'DT');

CREATE TYPE "SeniorMathematics" AS ENUM ('CORE_MATHEMATICS', 'ESSENTIAL_MATHEMATICS', 'PENDING_SELECTION');

CREATE TYPE "MathematicsSelectionSource" AS ENUM ('LEARNER', 'SCHOOL_ADMIN', 'PLATFORM_ADMIN');

CREATE TABLE "curriculum_import_run" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "fingerprint" TEXT NOT NULL,
    "package_sha256" TEXT,
    "counts" JSONB NOT NULL,
    "ran_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curriculum_import_run_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "curriculum_feature_link" (
    "id" SERIAL NOT NULL,
    "review_id" TEXT NOT NULL,
    "lab_id" INTEGER,
    "module_id" TEXT,
    "assignment_id" INTEGER,
    "question_id" INTEGER,
    "skill_course_id" INTEGER,
    "csl_activity_id" INTEGER,
    "music_song_id" TEXT,
    "mnemonic_card_id" INTEGER,
    "lesson_id" TEXT,
    "created_by" INTEGER NOT NULL,
    "created_by_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "curriculum_feature_link_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "curriculum_resource_type" (
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "curriculum_scope" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "teacher_only" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "generation_enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "curriculum_resource_type_pkey" PRIMARY KEY ("code")
);

CREATE TABLE "curriculum_resource_type_profile" (
    "type_code" TEXT NOT NULL,
    "teacher_only" BOOLEAN NOT NULL,
    "profile" "WorkspaceProfile" NOT NULL,

    CONSTRAINT "curriculum_resource_type_profile_pkey" PRIMARY KEY ("type_code","profile")
);

CREATE TABLE "teacher_trainee_profile" (
    "user_id" INTEGER NOT NULL,
    "phone" TEXT NOT NULL,
    "institution" TEXT,
    "year_of_study" INTEGER,
    "transitioned_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "teacher_trainee_profile_pkey" PRIMARY KEY ("user_id")
);

CREATE TABLE "personal_resource" (
    "id" TEXT NOT NULL,
    "owner_id" INTEGER NOT NULL,
    "type_code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "personal_resource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "senior_mathematics_selection" (
    "student_id" INTEGER NOT NULL,
    "selection" "SeniorMathematics" NOT NULL,
    "source" "MathematicsSelectionSource" NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "senior_mathematics_selection_pkey" PRIMARY KEY ("student_id")
);

CREATE TABLE "senior_mathematics_event" (
    "id" SERIAL NOT NULL,
    "student_id" INTEGER NOT NULL,
    "from_selection" "SeniorMathematics" NOT NULL,
    "to_selection" "SeniorMathematics" NOT NULL,
    "source" "MathematicsSelectionSource" NOT NULL,
    "reason" TEXT,
    "actor_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "senior_mathematics_event_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "curriculum_import_run_fingerprint_ran_at_idx" ON "curriculum_import_run"("fingerprint", "ran_at");

CREATE INDEX "curriculum_feature_link_lab_id_idx" ON "curriculum_feature_link"("lab_id");

CREATE INDEX "curriculum_feature_link_module_id_idx" ON "curriculum_feature_link"("module_id");

CREATE INDEX "curriculum_feature_link_assignment_id_idx" ON "curriculum_feature_link"("assignment_id");

CREATE INDEX "curriculum_feature_link_question_id_idx" ON "curriculum_feature_link"("question_id");

CREATE INDEX "curriculum_feature_link_skill_course_id_idx" ON "curriculum_feature_link"("skill_course_id");

CREATE INDEX "curriculum_feature_link_csl_activity_id_idx" ON "curriculum_feature_link"("csl_activity_id");

CREATE INDEX "curriculum_feature_link_music_song_id_idx" ON "curriculum_feature_link"("music_song_id");

CREATE INDEX "curriculum_feature_link_mnemonic_card_id_idx" ON "curriculum_feature_link"("mnemonic_card_id");

CREATE INDEX "curriculum_feature_link_lesson_id_idx" ON "curriculum_feature_link"("lesson_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_lab_id_key" ON "curriculum_feature_link"("review_id", "lab_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_module_id_key" ON "curriculum_feature_link"("review_id", "module_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_assignment_id_key" ON "curriculum_feature_link"("review_id", "assignment_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_question_id_key" ON "curriculum_feature_link"("review_id", "question_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_skill_course_id_key" ON "curriculum_feature_link"("review_id", "skill_course_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_csl_activity_id_key" ON "curriculum_feature_link"("review_id", "csl_activity_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_music_song_id_key" ON "curriculum_feature_link"("review_id", "music_song_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_mnemonic_card_id_key" ON "curriculum_feature_link"("review_id", "mnemonic_card_id");

CREATE UNIQUE INDEX "curriculum_feature_link_review_id_lesson_id_key" ON "curriculum_feature_link"("review_id", "lesson_id");

CREATE UNIQUE INDEX "curriculum_resource_type_code_teacher_only_key" ON "curriculum_resource_type"("code", "teacher_only");

CREATE INDEX "curriculum_resource_type_profile_profile_idx" ON "curriculum_resource_type_profile"("profile");

CREATE INDEX "personal_resource_owner_id_updated_at_idx" ON "personal_resource"("owner_id", "updated_at");

CREATE INDEX "senior_mathematics_selection_selection_idx" ON "senior_mathematics_selection"("selection");

CREATE INDEX "senior_mathematics_event_student_id_id_idx" ON "senior_mathematics_event"("student_id", "id");

ALTER TABLE "curriculum_import_run" ADD CONSTRAINT "curriculum_import_run_fingerprint_fkey" FOREIGN KEY ("fingerprint") REFERENCES "curriculum_import_snapshot"("fingerprint") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "curriculum_review"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_lab_id_fkey" FOREIGN KEY ("lab_id") REFERENCES "labs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "MasterModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "question_bank"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_skill_course_id_fkey" FOREIGN KEY ("skill_course_id") REFERENCES "skill_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_csl_activity_id_fkey" FOREIGN KEY ("csl_activity_id") REFERENCES "csl_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_music_song_id_fkey" FOREIGN KEY ("music_song_id") REFERENCES "Music_Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_mnemonic_card_id_fkey" FOREIGN KEY ("mnemonic_card_id") REFERENCES "mnemonic_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lesson_content"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "curriculum_resource_type_profile" ADD CONSTRAINT "curriculum_resource_type_profile_type_code_teacher_only_fkey" FOREIGN KEY ("type_code", "teacher_only") REFERENCES "curriculum_resource_type"("code", "teacher_only") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "teacher_trainee_profile" ADD CONSTRAINT "teacher_trainee_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "personal_resource" ADD CONSTRAINT "personal_resource_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "personal_resource" ADD CONSTRAINT "personal_resource_type_code_fkey" FOREIGN KEY ("type_code") REFERENCES "curriculum_resource_type"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "senior_mathematics_selection" ADD CONSTRAINT "senior_mathematics_selection_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "senior_mathematics_event" ADD CONSTRAINT "senior_mathematics_event_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rules the Prisma schema cannot express.
ALTER TABLE "curriculum_feature_link" ADD CONSTRAINT "curriculum_feature_link_one_target" CHECK (num_nonnulls(
  "lab_id", "module_id", "assignment_id", "question_id", "skill_course_id", "csl_activity_id", "music_song_id", "mnemonic_card_id", "lesson_id") = 1);
ALTER TABLE "curriculum_resource_type"
  ADD CONSTRAINT "curriculum_resource_type_status" CHECK ("status" IN ('ACTIVE', 'PLANNED')),
  ADD CONSTRAINT "curriculum_resource_type_scope" CHECK ("curriculum_scope" IN ('SCHOOL', 'TEACHER_EDUCATION', 'TEACHING_PRACTICE', 'GENERAL')),
  -- Automatic generation cannot be switched on without a further migration.
  ADD CONSTRAINT "curriculum_resource_type_no_generation" CHECK (NOT "generation_enabled");
ALTER TABLE "curriculum_resource_type_profile" ADD CONSTRAINT "curriculum_resource_type_profile_learner_safe"
  CHECK (NOT ("teacher_only" AND "profile" IN ('LS', 'LI')));
ALTER TABLE "teacher_trainee_profile" ADD CONSTRAINT "teacher_trainee_profile_year" CHECK ("year_of_study" BETWEEN 1 AND 6);
ALTER TABLE "senior_mathematics_selection" ADD CONSTRAINT "senior_mathematics_selection_verified"
  CHECK ("verified" = ("source" <> 'LEARNER'));

CREATE FUNCTION curriculum_import_run_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'curriculum_import_run is append-only';
END $$;
CREATE TRIGGER curriculum_import_run_no_change BEFORE UPDATE OR DELETE ON "curriculum_import_run"
  FOR EACH ROW EXECUTE FUNCTION curriculum_import_run_append_only();
CREATE TRIGGER curriculum_import_run_no_truncate BEFORE TRUNCATE ON "curriculum_import_run"
  FOR EACH STATEMENT EXECUTE FUNCTION curriculum_import_run_append_only();

-- History can only disappear together with the learner's own account.
CREATE FUNCTION senior_mathematics_event_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT EXISTS (SELECT 1 FROM "users" WHERE "id" = OLD."student_id") THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'senior_mathematics_event is append-only';
END $$;
CREATE TRIGGER senior_mathematics_event_no_change BEFORE UPDATE OR DELETE ON "senior_mathematics_event"
  FOR EACH ROW EXECUTE FUNCTION senior_mathematics_event_append_only();

-- 22 curriculum resource types, then the planned ones. Planned types have no audience yet.
INSERT INTO "curriculum_resource_type" ("code", "label", "category", "curriculum_scope", "sort_order", "teacher_only", "status") VALUES
  ('LEARNER_NOTES', 'Learner notes', 'LEARNER', 'SCHOOL', 1, false, 'ACTIVE'),
  ('PRACTICE_QUESTIONS', 'Practice questions', 'LEARNER', 'SCHOOL', 2, false, 'ACTIVE'),
  ('REVISION_LOOPS', 'Revision loops', 'LEARNER', 'SCHOOL', 3, false, 'ACTIVE'),
  ('ASSIGNMENTS', 'Assignments', 'LEARNER', 'SCHOOL', 4, false, 'ACTIVE'),
  ('SCHEMES_OF_WORK', 'Schemes of work', 'TEACHER', 'SCHOOL', 5, true, 'ACTIVE'),
  ('LESSON_PLANS', 'Lesson plans', 'TEACHER', 'SCHOOL', 6, true, 'ACTIVE'),
  ('TEACHING_NOTES', 'Teaching notes', 'TEACHER', 'SCHOOL', 7, true, 'ACTIVE'),
  ('EXAMINATIONS', 'Examinations', 'TEACHER', 'SCHOOL', 8, true, 'ACTIVE'),
  ('MARKING_GUIDES', 'Marking guides', 'TEACHER', 'SCHOOL', 9, true, 'ACTIVE'),
  ('WORKSHEETS', 'Worksheets', 'TEACHER', 'SCHOOL', 10, false, 'ACTIVE'),
  ('ASSESSMENT_RUBRICS', 'Assessment rubrics', 'TEACHER', 'SCHOOL', 11, false, 'ACTIVE'),
  ('STUDY_GUIDES', 'Study guides', 'TRAINEE', 'TEACHER_EDUCATION', 12, false, 'ACTIVE'),
  ('MOCK_EXAMINATIONS', 'Mock examinations', 'TRAINEE', 'TEACHER_EDUCATION', 13, false, 'ACTIVE'),
  ('PEDAGOGY_CASE_STUDIES', 'Pedagogy case studies', 'TRAINEE', 'TEACHER_EDUCATION', 14, false, 'ACTIVE'),
  ('SELF_ASSESSMENTS', 'Self-assessments', 'TRAINEE', 'TEACHER_EDUCATION', 15, false, 'ACTIVE'),
  ('MICROTEACHING', 'Microteaching', 'TRAINEE', 'TEACHER_EDUCATION', 16, false, 'ACTIVE'),
  ('REFLECTION_JOURNALS', 'Reflection journals', 'TRAINEE', 'TEACHER_EDUCATION', 17, false, 'ACTIVE'),
  ('RESEARCH_GUIDES', 'Research guides', 'TRAINEE', 'TEACHER_EDUCATION', 18, false, 'ACTIVE'),
  ('SAMPLE_LESSON_PLANS', 'Sample lesson plans', 'TEACHING_PRACTICE', 'TEACHING_PRACTICE', 19, false, 'ACTIVE'),
  ('TEACHING_AIDS', 'Teaching aids', 'TEACHING_PRACTICE', 'TEACHING_PRACTICE', 20, false, 'ACTIVE'),
  ('OBSERVATION_TEMPLATES', 'Observation templates', 'TEACHING_PRACTICE', 'TEACHING_PRACTICE', 21, false, 'ACTIVE'),
  ('PORTFOLIO_TEMPLATES', 'Portfolio templates', 'TEACHING_PRACTICE', 'TEACHING_PRACTICE', 22, false, 'ACTIVE'),
  ('LABORATORY_ACTIVITY', 'Laboratory activity', 'FUTURE', 'GENERAL', 23, false, 'PLANNED'),
  ('SIMULATION_CONFIGURATION', 'Simulation configuration', 'FUTURE', 'GENERAL', 24, false, 'PLANNED'),
  ('EXPERIMENT_WORKSHEET', 'Experiment worksheet', 'FUTURE', 'GENERAL', 25, false, 'PLANNED'),
  ('OBSERVATION_WORKSHEET', 'Observation worksheet', 'FUTURE', 'GENERAL', 26, false, 'PLANNED'),
  ('PRACTICAL_ASSESSMENT', 'Practical assessment', 'FUTURE', 'GENERAL', 27, false, 'PLANNED'),
  ('INTERACTIVE_EXERCISE', 'Interactive exercise', 'FUTURE', 'GENERAL', 28, false, 'PLANNED'),
  ('MUSIC_COMPOSITION_CHALLENGE', 'Music composition challenge', 'FUTURE', 'GENERAL', 29, false, 'PLANNED'),
  ('RHYTHM_EXERCISE', 'Rhythm exercise', 'FUTURE', 'GENERAL', 30, false, 'PLANNED'),
  ('INSTRUMENT_PRACTICE_ACTIVITY', 'Instrument practice activity', 'FUTURE', 'GENERAL', 31, false, 'PLANNED'),
  ('SPORTS_PRACTICE_ACTIVITY', 'Sports practice activity', 'FUTURE', 'GENERAL', 32, false, 'PLANNED'),
  ('VISUAL_ARTS_PROJECT', 'Visual arts project', 'FUTURE', 'GENERAL', 33, false, 'PLANNED'),
  ('LANGUAGE_LISTENING_ACTIVITY', 'Language listening activity', 'FUTURE', 'GENERAL', 34, false, 'PLANNED'),
  ('SKILLS_PROJECT', 'Skills project', 'FUTURE', 'GENERAL', 35, false, 'PLANNED'),
  ('CAREER_EXPLORATION_ACTIVITY', 'Career exploration activity', 'FUTURE', 'GENERAL', 36, false, 'PLANNED'),
  ('PATHWAY_GUIDANCE_RESOURCE', 'Pathway guidance resource', 'FUTURE', 'GENERAL', 37, false, 'PLANNED'),
  ('CSL_PROJECT', 'CSL project', 'FUTURE', 'GENERAL', 38, false, 'PLANNED'),
  ('PORTFOLIO_ACTIVITY', 'Portfolio activity', 'FUTURE', 'GENERAL', 39, false, 'PLANNED'),
  ('STUDY_TIMETABLE', 'Study timetable', 'FUTURE', 'GENERAL', 40, false, 'PLANNED'),
  ('DIAGNOSTIC_ASSESSMENT', 'Diagnostic assessment', 'FUTURE', 'GENERAL', 41, false, 'PLANNED'),
  ('REMEDIAL_LEARNING_ACTIVITY', 'Remedial learning activity', 'FUTURE', 'GENERAL', 42, false, 'PLANNED'),
  ('ENRICHMENT_ACTIVITY', 'Enrichment activity', 'FUTURE', 'GENERAL', 43, false, 'PLANNED');
INSERT INTO "curriculum_resource_type_profile" ("type_code", "teacher_only", "profile") VALUES
  ('LEARNER_NOTES', false, 'LS'),
  ('LEARNER_NOTES', false, 'LI'),
  ('LEARNER_NOTES', false, 'TS'),
  ('LEARNER_NOTES', false, 'TI'),
  ('PRACTICE_QUESTIONS', false, 'LS'),
  ('PRACTICE_QUESTIONS', false, 'LI'),
  ('PRACTICE_QUESTIONS', false, 'TS'),
  ('PRACTICE_QUESTIONS', false, 'TI'),
  ('REVISION_LOOPS', false, 'LS'),
  ('REVISION_LOOPS', false, 'LI'),
  ('REVISION_LOOPS', false, 'TS'),
  ('REVISION_LOOPS', false, 'TI'),
  ('ASSIGNMENTS', false, 'LS'),
  ('ASSIGNMENTS', false, 'LI'),
  ('ASSIGNMENTS', false, 'TS'),
  ('ASSIGNMENTS', false, 'TI'),
  ('SCHEMES_OF_WORK', true, 'TS'),
  ('SCHEMES_OF_WORK', true, 'TI'),
  ('LESSON_PLANS', true, 'TS'),
  ('LESSON_PLANS', true, 'TI'),
  ('TEACHING_NOTES', true, 'TS'),
  ('TEACHING_NOTES', true, 'TI'),
  ('EXAMINATIONS', true, 'TS'),
  ('EXAMINATIONS', true, 'TI'),
  ('MARKING_GUIDES', true, 'TS'),
  ('MARKING_GUIDES', true, 'TI'),
  ('WORKSHEETS', false, 'TS'),
  ('WORKSHEETS', false, 'TI'),
  ('ASSESSMENT_RUBRICS', false, 'TS'),
  ('ASSESSMENT_RUBRICS', false, 'TI'),
  ('STUDY_GUIDES', false, 'DT'),
  ('MOCK_EXAMINATIONS', false, 'DT'),
  ('PEDAGOGY_CASE_STUDIES', false, 'DT'),
  ('SELF_ASSESSMENTS', false, 'DT'),
  ('MICROTEACHING', false, 'DT'),
  ('REFLECTION_JOURNALS', false, 'DT'),
  ('RESEARCH_GUIDES', false, 'DT'),
  ('SAMPLE_LESSON_PLANS', false, 'DT'),
  ('TEACHING_AIDS', false, 'DT'),
  ('OBSERVATION_TEMPLATES', false, 'DT'),
  ('PORTFOLIO_TEMPLATES', false, 'DT');
