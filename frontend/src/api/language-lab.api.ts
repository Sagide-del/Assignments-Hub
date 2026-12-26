import type { AxiosError } from "axios";
import { api } from "./axios";

export type Skill = "READING" | "VOCABULARY" | "GRAMMAR" | "WRITING" | "LISTENING" | "SPEAKING" | "SIGNING" | "LITERATURE";
export const SKILL_NAMES: Record<Skill, string> = { READING: "Reading", VOCABULARY: "Vocabulary", GRAMMAR: "Grammar", WRITING: "Writing", LISTENING: "Listening", SPEAKING: "Speaking", SIGNING: "Signing", LITERATURE: "Literature" };
export type TeacherLevel = "EXCEEDING" | "MEETING" | "APPROACHING" | "BELOW";
export const LEVEL_NAMES: Record<TeacherLevel, string> = { EXCEEDING: "Exceeding expectations", MEETING: "Meeting expectations", APPROACHING: "Approaching expectations", BELOW: "Below expectations" };
export interface Source { outcome: string; strand: string; subStrand: string; version: string; title: string | null; pages: string | null }

/** A question as a learner receives it, without its answer. */
export interface Question {
  id: string; type: "CHOICE" | "GAP" | "ORDER" | "MATCH" | "WRITE" | "SPEAK" | "SIGN"; prompt: string; hint?: string;
  options?: string[]; parts?: string[]; left?: string[]; right?: string[]; words?: number; lines?: number; checklist?: string[];
}
export interface Content {
  languageName?: string; languageTag?: string; instructions: string; passage?: { title?: string; text: string; source?: string };
  listening?: { text: string }; video?: { url: string; description: string }; items: Question[];
}
export type Answers = Record<string, unknown>;
export interface ItemResult { correct: boolean; points: number; max: number; answer: string; explanation: string; note?: string }
export interface Work {
  id: string; attempt: number; status: "IN_PROGRESS" | "COMPLETED" | "AWAITING_REVIEW" | "REVIEWED"; revision: number; answers: Answers; content: Content; savedAt: string | null; submittedAt: string | null;
  score?: number | null; maxScore?: number | null; results?: Record<string, ItemResult>; next?: string; teacherLevel?: TeacherLevel | null; teacherComment?: string | null;
}
export interface Progress { started: boolean; completed: number; best: { score: number; max: number } | null; awaitingReview: boolean; teacherLevel: TeacherLevel | null }
export interface ActivityCard { id: string; title: string; skill: Skill; strand: string; subStrand: string; languageName: string | null; questions: number; progress: Progress }
export interface LabSubject {
  subject: string; compulsory: boolean; optional: boolean; coverage: "READY" | "NO_ACTIVITIES" | "AWAITING_REVIEW" | "NOT_LISTED"; outcomes: number; covered: number; completed: number;
  next: { id: string; reason: "RESUME" | "START" | "AGAIN" } | null; activities: ActivityCard[];
}
export interface Overview {
  grade: number; active: boolean; subjects: LabSubject[];
  earlier: { id: string; title: string; subject: string; grade: number; score: number | null; maxScore: number | null; teacherLevel: TeacherLevel | null; teacherComment: string | null; submittedAt: string }[];
}
export interface ActivityDetail {
  id: string; grade: number; subject: string; skill: Skill; title: string; version: number; source: Source; languageName: string | null; languageTag: string | null;
  content: Content; teacherReview: boolean; work: Work | null; last: Work | null; progress: Progress;
}

/** The full activity, with answers. Only teachers and administrators receive it. */
export interface FullQuestion extends Question { answer?: number; accepted?: string[]; also?: string[][]; pairs?: [string, string][]; explanation?: string }
export interface FullContent extends Omit<Content, "items"> { items: FullQuestion[]; next: string }
export interface TeacherActivity { id: string; grade: number; subject: string; skill: Skill; title: string; source: Source; body: FullContent }
export interface Submission {
  id: string; status: "AWAITING_REVIEW" | "REVIEWED"; attempt: number; submittedAt: string; title: string; subject: string; grade: number; learner: string; admissionNumber: string | null; score: number | null; maxScore: number | null;
  teacherLevel: TeacherLevel | null; teacherComment: string | null; writing: { prompt: string; text: string; checklist: string[]; checks: number[] }[];
}
export interface ActivityInput { grade: number; subject: string; skill: Skill; title: string; outcomeId?: string; outcome?: string; subStrand?: string; body: FullContent }
export interface AdminActivity extends TeacherActivity { status: "DRAFT" | "APPROVED" | "WITHDRAWN"; version: number; source: Source; reviewed_by_name: string | null; reviewed_at: string | null; review_note: string | null; outdated: boolean }
export interface CoverageRow { grade: number; subject: string; outcomes: number; approved: number; drafts: number; withdrawn: number }
export interface OutcomeGroup { strand: string; sub_strand: string; outcomes: string[]; ids: string[] }

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);
const learner = "/student/language-lab", teacher = "/teacher/language-lab", platform = "/platform/language-lab";
export const languageLabApi = {
  overview: () => data(api.get<Overview>(learner)),
  activity: (id: string) => data(api.get<ActivityDetail>(`${learner}/activities/${id}`)),
  start: (id: string) => data(api.post<Work>(`${learner}/activities/${id}/start`)),
  save: (id: string, revision: number, answers: Answers) => data(api.put<Work>(`${learner}/work/${id}`, { revision, answers })),
  submit: (id: string, revision: number, answers: Answers) => data(api.post<Work>(`${learner}/work/${id}/submit`, { revision, answers })),
  teacherActivities: () => data(api.get<TeacherActivity[]>(teacher)),
  submissions: () => data(api.get<Submission[]>(`${teacher}/submissions`)),
  review: (id: string, level: TeacherLevel, comment: string) => data(api.patch<{ id: string }>(`${teacher}/submissions/${id}`, { level, comment })),
  coverage: () => data(api.get<CoverageRow[]>(`${platform}/coverage`)),
  outcomes: (grade: number, subject: string) => data(api.get<{ sub_strands: OutcomeGroup[] }>(`${platform}/outcomes`, { params: { grade, subject } })),
  activities: (grade: number, subject: string) => data(api.get<AdminActivity[]>(`${platform}/activities`, { params: { grade, subject } })),
  create: (input: ActivityInput) => data(api.post<{ id: string }>(`${platform}/activities`, input)),
  update: (id: string, version: number, input: ActivityInput) => data(api.put<{ id: string }>(`${platform}/activities/${id}`, { ...input, version })),
  importAll: (activities: ActivityInput[]) => data(api.post<{ added: number; results: { title: string; added: boolean; reason?: string }[] }>(`${platform}/import`, { activities })),
  decide: (id: string, input: { action: "APPROVE" | "WITHDRAW"; version: number; checked?: boolean; reviewer?: string; note?: string }) => data(api.post(`${platform}/activities/${id}/decision`, input)),
};
export const statusOf = (error: unknown) => (error as AxiosError)?.response?.status;
