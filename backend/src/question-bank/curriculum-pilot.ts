import type { CurriculumBatchDto } from "./curriculum-batch.service";

type Item = Omit<CurriculumBatchDto, "budget_usd" | "again"> & { key: string; label: string };
const item = (key: string, label: string, level: string, subject: string, resourceType: string, profile: Item["profile"], total: number, extra: Partial<Item> = {}): Item =>
  ({ key, label, level, subject, resourceType, profile, total, quantity: 1, difficulty: "MIXED", ...extra });

/** The first small set of resources, in the ordinary batch form. Each needs approved outcomes and an administrator to start it. */
export const PILOT: Item[] = [
  item("g6-math-questions", "100 practice questions", "G6", "Mathematics", "PRACTICE_QUESTIONS", "LS", 100),
  item("g6-math-notes", "5 study notes", "G6", "Mathematics", "LEARNER_NOTES", "LS", 5),
  item("g6-math-assignments", "3 assignments of 10 questions", "G6", "Mathematics", "ASSIGNMENTS", "LS", 30, { per: 10 }),
  item("g6-math-plans", "2 lesson plans", "G6", "Mathematics", "LESSON_PLANS", "TS", 2),
  item("g8-science-questions", "100 practice questions", "G8", "Integrated Science", "PRACTICE_QUESTIONS", "LS", 100),
  item("g8-science-notes", "5 study notes", "G8", "Integrated Science", "LEARNER_NOTES", "LS", 5),
  item("g8-science-practicals", "5 practical activities", "G8", "Integrated Science", "LABORATORY_ACTIVITY", "LS", 5, { component: "learner.labs", lab: "junior-science" }),
  item("g8-science-plans", "2 lesson plans", "G8", "Integrated Science", "LESSON_PLANS", "TS", 2),
  item("pp2-math-activities", "10 learning activities", "PP2", "Mathematical Activities", "PRACTICAL_ACTIVITY", "TS", 10),
  item("pp2-math-observation", "5 observation assessments", "PP2", "Mathematical Activities", "ASSESSMENT_RUBRICS", "TS", 5),
  item("dte-micro-guides", "10 study guides", "DTE", "Microteaching", "STUDY_GUIDES", "DT", 10),
  item("dte-micro-practice", "5 teaching-practice activities", "DTE", "Microteaching", "MICROTEACHING", "DT", 5),
  item("dte-micro-assessment", "5 assessment activities", "DTE", "Microteaching", "SELF_ASSESSMENTS", "DT", 5),
];
