import { api } from "./axios";
import type { TokenPair } from "../types";
export interface ResourceType {
  code: string;
  label: string;
  category: string;
}
export interface PersonalDocument {
  id: string;
  type_code: string;
  title: string;
  updated_at: string;
  type?: { label: string };
}
export interface PublishedDocument {
  id: string;
  title: string;
  level: string;
  subject: string;
  strand: string | null;
  type_code: string;
  type: { label: string };
  places: { component: string | null; lab: string | null; tool: string | null; open?: { label: string; route?: string } | null }[];
  progress: ResourceProgress | null;
  /** For a teacher: it belongs to a class and subject they teach. */
  mine?: boolean;
}
export interface ResourceProgress { status: "STARTED" | "COMPLETED"; evidence: string | null; completed_at: string | null }
export interface PublishedDetail extends PublishedDocument {
  body: string;
  curriculum: null | { level: string; subject: string; version: string; sub_strands: { strand: string; sub_strand: string }[]; outcomes: string[] };
}
export interface OutcomeProgress {
  level: string; subject: string; strand: string; sub_strand: string; answers: number; percent: number; learners: number;
  state: "TOO_FEW" | "NEEDS_WORK" | "DEVELOPING" | "SECURE";
  outcomes: { text: string; answers: number; percent: number }[];
}
export interface RecordedOutcome { id: string; status: "PLANNED" | "PARTIAL" | "TAUGHT" | "RETEACH"; text: string }
export interface Coverage {
  subject: string; grade: string; stream: string | null; year: number; version: string | null;
  summary: { outcomes: number; planned: number; taught: number; partial: number; reteach: number; outstanding: number; assessed: number } | null;
  sub_strands: {
    strand: string; sub_strand: string; suggest_reteach: boolean; mastery: { state: OutcomeProgress["state"]; percent: number; answers: number; learners: number } | null;
    outcomes: { id: string; text: string; teaching: "NOT_TAUGHT" | "PARTIAL" | "TAUGHT" | "RETEACH"; date: string | null; planned: boolean; assessed: boolean }[];
  }[];
}
export interface CoachTopic { area: string; topic: string; strand: string; outcomes: string[]; rating: "HELP" | "PARTLY" | "SURE" | null; studied: boolean; resources: { id: string; title: string; type: string }[] }
export interface TraineeCoachData { areas: string[]; topics: CoachTopic[]; priorities: CoachTopic[]; enabled: boolean; help: { key: string; label: string; practice: boolean; reads: boolean }[] }
export interface SchoolPeriod { id: number; name: string; kind: "TERM" | "HOLIDAY" | "EXAM"; starts_on: string; ends_on: string; own: boolean; replaces_id: number | null }
export interface ExplorerSubject { level: string; subject: string; ready?: boolean; use?: "COURSE" | "PRACTICE" }
export interface TraineeChoices { learning_areas: string[]; practice_levels: string[]; practice_subjects: string[] }
export interface TraineeProfile { name: string; email: string | null; institution: string | null; year_of_study: number | null; signs_in_with: { google: boolean; password: boolean }; onboarded: boolean }
export type OwnDocument = PersonalDocument & {
  body: string; curriculum: { level: string; subject: string; version: string | null; outcomes: string[]; sub_strands: { strand: string; sub_strand: string }[] } | null;
};
export interface WriteRequest {
  type_code: string; grade: string; subject: string; topic?: string; difficulty: string; support?: string;
  pathway?: string; track?: string; version?: string; strand?: string; sub_strand?: string; outcomes?: string[];
  lesson?: { class_name?: string; term?: string; week?: number; minutes?: number; date?: string };
  method_area?: string; method_strand?: string; method_sub_strand?: string; method_outcomes?: string[];
}
export const workspaceApi = {
  recommendations: () =>
    api.get<{ items: { id: string; title: string; subject: string; type: string; reason: string; place: string; href: string }[]; progress: { done: number; total: number } }>("/workspace/recommendations").then((r) => r.data),
  outcomes: () => api.get<OutcomeProgress[]>("/workspace/outcomes").then((r) => r.data),
  classOutcomes: () => api.get<OutcomeProgress[]>("/teacher/outcomes").then((r) => r.data),
  curriculum: () => api.get<{ mine: ExplorerSubject[]; others: ExplorerSubject[] }>("/workspace/curriculum").then((r) => r.data),
  curriculumSubject: (level: string, subject: string) =>
    api.get<{ subject: string; version: string | null; source: string | null; sub_strands: { strand: string; sub_strand: string; outcomes: string[]; lessons: string | null; inquiry: string | null; experiences: string | null }[] }>("/workspace/curriculum/subject", { params: { level, subject } }).then((r) => r.data),
  weakLearners: (grade: string, subject: string, sub_strand: string) =>
    api.get<{ id: number; name: string; stream: string | null; answers: number; percent: number; state: OutcomeProgress["state"] }[]>("/teacher/outcomes/learners", { params: { grade, subject, sub_strand } }).then((r) => r.data),
  coverage: (class_id: string, year: number) => api.get<Coverage>("/teacher/coverage", { params: { class_id, year } }).then((r) => r.data),
  coach: () => api.get<TraineeCoachData>("/trainee/coach").then((r) => r.data),
  rate: (d: { area: string; topic: string; rating?: string }) => api.put<TraineeCoachData>("/trainee/coach/rating", d).then((r) => r.data),
  askCoach: (d: object) => api.post<PersonalDocument>("/trainee/coach", d).then((r) => r.data),
  calendar: () => api.get<SchoolPeriod[]>("/workspace/academic-calendar").then((r) => r.data),
  myCalendar: () => api.get<{ periods: SchoolPeriod[]; deadlines: { id: number; title: string; subject: string; grade: string; due: string }[] }>("/workspace/academic-calendar/mine").then((r) => r.data),
  savePeriod: ({ id, ...d }: { id?: number; name: string; kind: string; starts_on: string; ends_on: string; replaces_id?: number }) =>
    api.request<SchoolPeriod[]>({ method: id ? "patch" : "post", url: `/school/academic-calendar${id ? `/${id}` : ""}`, data: d }).then((r) => r.data),
  removePeriod: (id: number) => api.delete<SchoolPeriod[]>(`/school/academic-calendar/${id}`).then((r) => r.data),
  choices: () =>
    api.get<{ learning_areas: string[]; practice_levels: string[]; practice_subjects: { level: string; subject: string }[]; chosen: TraineeChoices }>("/trainee/choices").then((r) => r.data),
  choose: (d: TraineeChoices) => api.put<TraineeChoices>("/trainee/choices", d).then((r) => r.data),
  types: () => api.get<ResourceType[]>("/workspace/resource-types").then((r) => r.data),
  documents: () => api.get<PersonalDocument[]>("/workspace/personal-resources").then((r) => r.data),
  document: (id: string) =>
    api.get<OwnDocument>(`/workspace/personal-resources/${id}`).then((r) => r.data),
  downloadOwn: async (id: string, format: "pdf" | "word", title: string, plain = false) => {
    const { data } = await api.get(`/workspace/personal-resources/${id}/${format}`, { responseType: "blob", params: plain ? { layout: "plain" } : undefined });
    const url = URL.createObjectURL(data), a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^\w -]+/g, "").trim().slice(0, 60) || "Document"}.${format === "pdf" ? "pdf" : "doc"}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
  save: (d: { id?: string; type_code: string; title: string; body: string }) =>
    d.id
      ? api.patch(`/workspace/personal-resources/${d.id}`, { title: d.title, body: d.body })
      : api.post("/workspace/personal-resources", d),
  remove: (id: string) => api.delete(`/workspace/personal-resources/${id}`),
  writing: () => api.get<{ types: ResourceType[]; assignments?: boolean; context?: boolean; enabled?: boolean; reason?: string | null }>("/workspace/writing").then((r) => r.data),
  write: (d: WriteRequest) =>
    api.post<PersonalDocument & { body: string }>("/workspace/personal-resources/generate", d).then((r) => r.data),
  library: (params?: { component?: string; audience?: "LEARNERS" }) => api.get<PublishedDocument[]>("/workspace/library", { params }).then((r) => r.data),
  published: (id: string) => api.get<PublishedDetail>(`/workspace/library/${id}`).then((r) => r.data),
  progress: (id: string, d: { status: "STARTED" | "COMPLETED"; evidence?: string }) =>
    api.put<ResourceProgress>(`/workspace/library/${id}/progress`, d).then((r) => r.data),
  trainee: () =>
    api
      .get<TraineeProfile>("/trainee/profile")
      .then((r) => r.data),
  saveTrainee: (d: { name: string; institution?: string; year_of_study?: number }) => api.put<TraineeProfile>("/trainee/profile", d).then((r) => r.data),
  registerTrainee: (d: object) => api.post("/auth/trainee/register", d),
  transition: (d: { school_name?: string; teaching_subjects: { grade: number; subject: string }[] }) =>
    api.post<TokenPair>("/trainee/transition", d).then((r) => r.data),
};
