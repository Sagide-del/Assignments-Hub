ALTER TABLE "grade10_combination_choices"
  ADD COLUMN "learner_interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "learner_aspiration" TEXT,
  ADD COLUMN "learner_confidence" TEXT,
  ADD COLUMN "family_hopes" TEXT,
  ADD COLUMN "family_questions" TEXT,
  ADD COLUMN "support_needs" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "exploration_actions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "decision_status" TEXT NOT NULL DEFAULT 'EXPLORING',
  ADD COLUMN "review_date" TIMESTAMP(3);
