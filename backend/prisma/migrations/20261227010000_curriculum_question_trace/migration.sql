-- Lets a question keep its curriculum trace from a form draft into a saved assignment. Existing rows stay valid.
ALTER TABLE "curriculum_resource_provenance" DROP CONSTRAINT "curriculum_resource_provenance_kind_check";
ALTER TABLE "curriculum_resource_provenance" ADD CONSTRAINT "curriculum_resource_provenance_kind_check" CHECK ("kind" IN
  ('question', 'module', 'scheme', 'lesson_plan', 'lesson', 'ai_artifact', 'early_years_activity', 'document', 'form_question', 'assignment_question'));
