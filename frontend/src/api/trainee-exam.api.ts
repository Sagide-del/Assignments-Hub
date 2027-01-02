import { api } from "./axios";

export type Level = "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE" | "EVALUATE" | "CREATE";
export type Kind = "ONE" | "MANY" | "ORDER" | "MATCH" | "WRITTEN";
export type Sure = "GUESS" | "FAIRLY" | "CERTAIN";
export type Verdict = "KNOWN" | "LUCKY" | "MISTAKEN" | "PART" | "GAP" | "BLANK";
export type State = "SECURE" | "GROWING" | "WEAK" | "UNKNOWN";
export interface Answer { value?: number[]; text?: string; sure?: Sure; flag?: boolean }
export type Answers = Record<string, Answer>;
export interface Band { answers: number; percent: number; state: State }
export interface Mastery { topics: { topic: string; strand: string; all: Band; knowing: Band; using: Band }[]; levels: ({ level: Level } & Band)[] }
export interface PaperQuestion { code: string; kind: Kind; case?: string; text: string; options: string[]; left?: string[]; choose?: number }
export interface MarkedQuestion extends PaperQuestion { strand: string; topic: string; level: Level; key: number[]; notes?: string[]; why: string; points?: string[]; share: number | null; verdict: Verdict | null }
interface Head { id: string; subject: string; kind: "FULL" | "FOCUS"; extra_time: boolean; minutes: number | null; ends_at: number | null; now: number; answers: Answers }
export interface OpenPaper extends Head { finished: false; questions: PaperQuestion[] }
export interface MarkedPaper extends Head {
  finished: true; percent: number; started_at: string; finished_at: string; ticks: number[]; questions: MarkedQuestion[]; mastery: Mastery;
  confidence: { sure: Sure; answers: number; right: number }[]; advice: { title: string; detail: string; topics: string[] }[];
}
export type Paper = OpenPaper | MarkedPaper;
export interface ExamHome {
  subjects: { subject: string; questions: number }[]; chosen: string | null;
  topics?: { topic: string; strand: string; questions: number }[];
  active?: { id: string; kind: "FULL" | "FOCUS"; answered: number; questions: number; ends_at: number | null } | null;
  history?: { id: string; kind: "FULL" | "FOCUS"; percent: number; questions: number; finished_at: string }[];
  mastery?: Mastery;
}
export type DraftStatus = "GENERATED" | "APPROVED" | "REJECTED";
export interface BankQuestion extends MarkedQuestion { id: number; status: DraftStatus }
export interface BankSubject { subject: string; live: number; drafts: number; hidden: number; can_write: boolean; waiting: number; problem: string | null; levels: { level: Level; count: number }[] }
export interface Bank {
  subjects: BankSubject[]; writer: { on: boolean; limit_usd: number; spent_usd: number }; full_paper: number;
  topics: { topic: string; strand: string; questions: number; enough: boolean }[]; questions: BankQuestion[];
}

export const traineeExamApi = {
  home: (subject?: string) => api.get<ExamHome>("/trainee/exams", { params: subject ? { subject } : undefined }).then((r) => r.data),
  start: (d: { subject: string; kind: "FULL" | "FOCUS"; topics?: string[]; extra_time?: boolean }) => api.post<Paper>("/trainee/exams", d).then((r) => r.data),
  paper: (id: string) => api.get<Paper>(`/trainee/exams/${id}`).then((r) => r.data),
  save: (id: string, answers: Answers) => api.put<{ saved: boolean; finished: boolean }>(`/trainee/exams/${id}/answers`, { answers }).then((r) => r.data),
  submit: (id: string, answers: Answers) => api.post<MarkedPaper>(`/trainee/exams/${id}/submit`, { answers }).then((r) => r.data),
  selfMark: (id: string, ticks: number[]) => api.put<MarkedPaper>(`/trainee/exams/${id}/self-mark`, { ticks }).then((r) => r.data),
  bank: (subject?: string) => api.get<Bank>("/admin/trainee-exams", { params: subject ? { subject } : undefined }).then((r) => r.data),
  write: (subject: string, more = false) => api.post<{ queued: number; left: number }>("/admin/trainee-exams/write", { subject, more }).then((r) => r.data),
  publish: (subject: string) => api.post<{ published: number; left: number }>("/admin/trainee-exams/publish", { subject }).then((r) => r.data),
  live: (id: number, live: boolean) => api.patch(`/admin/trainee-exams/${id}`, { live }),
};
