import { Prisma, QuestionType } from "@prisma/client";
import { ExamQuestion, Kind } from "./trainee-exam.policy";

/** Trainee questions are never global, so no school, teacher or learner screen can list, select or publish them. */
export const PRIVATE = { isGlobal: false, schoolId: null, grade: "DTE", source: "PLATFORM" } as const satisfies Prisma.QuestionBankWhereInput;
const TYPES: Record<Kind, QuestionType> = { ONE: "MULTIPLE_CHOICE", MANY: "MULTIPLE_CHOICE", ORDER: "ORDERING", MATCH: "MATCHING", WRITTEN: "ESSAY" };
export const questionOf = (row: { config: Prisma.JsonValue }) => (row.config as unknown as { exam: ExamQuestion }).exam;
/** The curriculum topic a question was written for, when its own topic name differs. */
export const coversOf = (row: { config: Prisma.JsonValue }) => (row.config as unknown as { covers?: string; exam: ExamQuestion }).covers ?? questionOf(row).topic;
export const rowOf = (q: ExamQuestion, covers?: string) => ({
  topic: q.topic, questionText: q.text, questionType: TYPES[q.kind], options: (q.kind === "MATCH" ? { left: q.left, right: q.options } : q.options) as Prisma.InputJsonValue,
  config: { exam: q, ...(covers ? { covers } : {}) } as unknown as Prisma.InputJsonValue, correctAnswer: JSON.stringify(q.key), explanation: q.why, points: 1, bloomLevel: q.level,
});
