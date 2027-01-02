import { api } from "./axios";

export type Speciality = "PRE_PRIMARY" | "PRIMARY" | "SNE" | "TVET";
export type Stage = "UNDERSTAND" | "SEE" | "APPLY" | "PREPARE" | "MASTER";
export type Effect = "KEEPS" | "LOWERS" | "BLOCKS";
export type Spot = "BOARD" | "TEACHER" | "LEARNER" | "NEIGHBOUR" | "DESK" | "WINDOW" | "DOOR" | "MATERIALS" | "FLOOR";
export type Recalled = "KNEW" | "PARTLY" | "FORGOT";
export interface TopicRow { id: number; subject: string; topic: string; strand: string; aim: string; done: Stage[]; started: boolean; touched: string | null; due: string | null; cases: number; clinic: number; exercises: number; ideas: number }
export interface TraineeHome {
  speciality: Speciality | null; topics: TopicRow[]; subject: string | null;
  subjects: { subject: string; focus: boolean; ready: number; questions: number }[]; course: { strand: string; topic: string; id: number | null }[];
}
export interface Card { title: string; idea: string; steps: string[]; example: string; mixup: string }
export interface Feedback { words: number; found: { name: string; quote: string }[]; missing: { name: string; hint: string }[]; vague: string[] }
interface Shared {
  aim: string; cards: Card[]; compare: { title: string; columns: string[]; rows: string[][] }; scene: { caption: string; spots: { at: Spot; action: string; why: string }[] };
  map: { barrier: string; signs: string[]; approaches: string[] }[]; sheet: { question: string; hint: string; solution: string[] }[]; specialist?: boolean;
}
export interface OpenCase { title: string; situation: string; objective: string; picked: number[] | null; choices: { text: string; effect?: Effect; why?: string }[] }
export interface OpenClinic { question: string; marks: number; structure: string[]; mine: { text: string; tries: number; feedback: Feedback } | null; model?: string; errors?: string[] }
export interface OpenTopic extends Shared {
  id: number; subject: string; topic: string; strand: string; cases: OpenCase[]; clinic: OpenClinic[]; recall: { question: string; answer: string; card: number; last: Recalled | null }[];
  done: Stage[]; due: string | null; weak: { stage: Stage; card: number; title: string }[]; exam_topics: string[];
}
export interface Lesson extends Shared { cases: { title: string; situation: string; objective: string; choices: { text: string; effect: Effect; why: string }[] }[]; clinic: { question: string; marks: number; parts: { name: string; hint: string; signs: string[] }[]; model: string; errors: string[] }[]; recall: { question: string; answer: string; card: number }[] }
export interface TopicBank {
  writer: { on: boolean; limit_usd: number; spent_usd: number }; subjects: { subject: string; live: number; drafts: number; writing: number }[];
  topics: { name: string; topic: string; strand: string; can_write: boolean; writing: boolean; problem: string | null; saved: { id: number; status: "GENERATED" | "APPROVED"; lesson: Lesson } | null }[];
}
const of = (subject?: string) => ({ params: subject ? { subject } : undefined }), put = (id: number, path: string, body: object) => api.put<OpenTopic>(`/trainee/topics/${id}/${path}`, body).then((r) => r.data);
export const traineeTopicApi = {
  home: (subject?: string) => api.get<TraineeHome>("/trainee/topics", of(subject)).then((r) => r.data),
  choose: (speciality: Speciality) => api.put("/trainee/topics/speciality", { speciality }),
  open: (id: number) => api.get<OpenTopic>(`/trainee/topics/${id}`).then((r) => r.data),
  seen: (id: number, stage: "UNDERSTAND" | "SEE") => put(id, "seen", { stage }),
  decide: (id: number, index: number, picked: number[]) => put(id, "decision", { index, picked }),
  answer: (id: number, index: number, text: string) => put(id, "answer", { index, text }),
  recall: (id: number, answers: Record<number, Recalled>) => put(id, "recall", { answers }),
  bank: (subject?: string) => api.get<TopicBank>("/admin/trainee-topics", of(subject)).then((r) => r.data),
  write: (d: { subject: string; topic?: string }) => api.post<{ queued: number; left: number }>("/admin/trainee-topics/write", d).then((r) => r.data),
  publish: (subject: string) => api.post<{ published: number; left: number }>("/admin/trainee-topics/publish", { subject }).then((r) => r.data),
  live: (id: number, live: boolean) => api.patch(`/admin/trainee-topics/${id}`, { live }),
};
