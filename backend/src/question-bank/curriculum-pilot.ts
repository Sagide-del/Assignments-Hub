import type { CurriculumBatchDto } from "./curriculum-batch.service";

type Item = Omit<CurriculumBatchDto, "budget_usd" | "again"> & { key: string; label: string };
const item = (key: string, label: string, level: string, subject: string, resourceType: string, profile: Item["profile"], total: number, extra: Partial<Item> = {}): Item =>
  ({ key, label, level, subject, resourceType, profile, total, quantity: 1, difficulty: "MIXED", ...extra });

const science = (key: string, label: string, resourceType: string, profile: Item["profile"], total: number, extra?: Partial<Item>) =>
  item(`g8-science-${key}`, label, "G8", "Integrated Science", resourceType, profile, total, extra);
/** The first live pilot: 41 Grade 8 Integrated Science resources, in the ordinary batch form. Each needs approved outcomes and an administrator to start it. */
export const PILOT: Item[] = [
  science("choice", "20 multiple-choice questions", "PRACTICE_QUESTIONS", "LS", 20, { format: "MULTIPLE_CHOICE", component: "learner.assignments" }),
  science("structured", "10 structured questions", "PRACTICE_QUESTIONS", "LS", 10, { format: "STRUCTURED", component: "learner.assignments" }),
  science("notes", "3 study notes", "LEARNER_NOTES", "LS", 3, { component: "learner.study-hub" }),
  science("revision", "2 revision guides", "REVISION_LOOPS", "LS", 2, { component: "learner.coach" }),
  science("assignments", "2 assignments of 10 questions", "ASSIGNMENTS", "LS", 20, { per: 10, component: "learner.assignments" }),
  science("practicals", "2 practical laboratory activities", "LABORATORY_ACTIVITY", "LS", 2, { component: "learner.labs", lab: "junior-science" }),
  science("plan", "1 lesson plan", "LESSON_PLANS", "TS", 1, { component: "teacher.planner" }),
  science("rubric", "1 assessment rubric", "ASSESSMENT_RUBRICS", "TS", 1, { component: "teacher.assessment" }),
];
