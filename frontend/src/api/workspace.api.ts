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
export interface ExplorerSubject { level: string; subject: string; ready?: boolean; use?: "COURSE" | "PRACTICE" }
export interface TraineeChoices { learning_areas: string[]; practice_levels: string[]; practice_subjects: string[] }
export const workspaceApi = {
  recommendations: () =>
    api.get<{ items: { id: string; title: string; subject: string; type: string; reason: string; place: string; href: string }[]; progress: { done: number; total: number } }>("/workspace/recommendations").then((r) => r.data),
  outcomes: () => api.get<OutcomeProgress[]>("/workspace/outcomes").then((r) => r.data),
  classOutcomes: () => api.get<OutcomeProgress[]>("/teacher/outcomes").then((r) => r.data),
  curriculum: () => api.get<{ mine: ExplorerSubject[]; others: ExplorerSubject[] }>("/workspace/curriculum").then((r) => r.data),
  curriculumSubject: (level: string, subject: string) =>
    api.get<{ subject: string; version: string | null; source: string | null; sub_strands: { strand: string; sub_strand: string; outcomes: string[]; lessons: string | null; inquiry: string | null; experiences: string | null }[] }>("/workspace/curriculum/subject", { params: { level, subject } }).then((r) => r.data),
  calendar: () => api.get<{ id: number; name: string; kind: "TERM" | "HOLIDAY"; starts_on: string; ends_on: string }[]>("/workspace/academic-calendar").then((r) => r.data),
  choices: () =>
    api.get<{ learning_areas: string[]; practice_levels: string[]; practice_subjects: { level: string; subject: string }[]; chosen: TraineeChoices }>("/trainee/choices").then((r) => r.data),
  choose: (d: TraineeChoices) => api.put<TraineeChoices>("/trainee/choices", d).then((r) => r.data),
  types: () => api.get<ResourceType[]>("/workspace/resource-types").then((r) => r.data),
  documents: () => api.get<PersonalDocument[]>("/workspace/personal-resources").then((r) => r.data),
  document: (id: string) =>
    api.get<PersonalDocument & { body: string }>(`/workspace/personal-resources/${id}`).then((r) => r.data),
  save: (d: { id?: string; type_code: string; title: string; body: string }) =>
    d.id
      ? api.patch(`/workspace/personal-resources/${d.id}`, { title: d.title, body: d.body })
      : api.post("/workspace/personal-resources", d),
  remove: (id: string) => api.delete(`/workspace/personal-resources/${id}`),
  writing: () => api.get<{ types: ResourceType[]; assignments?: boolean }>("/workspace/writing").then((r) => r.data),
  write: (d: { type_code: string; grade: string; subject: string; topic: string; difficulty: string; method_area?: string }) =>
    api.post<PersonalDocument & { body: string }>("/workspace/personal-resources/generate", d).then((r) => r.data),
  library: (params?: { component?: string; audience?: "LEARNERS" }) => api.get<PublishedDocument[]>("/workspace/library", { params }).then((r) => r.data),
  published: (id: string) => api.get<PublishedDetail>(`/workspace/library/${id}`).then((r) => r.data),
  progress: (id: string, d: { status: "STARTED" | "COMPLETED"; evidence?: string }) =>
    api.put<ResourceProgress>(`/workspace/library/${id}/progress`, d).then((r) => r.data),
  trainee: () =>
    api
      .get<{ name: string; institution: string | null; year_of_study: number | null }>("/trainee/profile")
      .then((r) => r.data),
  registerTrainee: (d: object) => api.post("/auth/trainee/register", d),
  transition: (d: { school_name?: string; teaching_subjects: { grade: number; subject: string }[] }) =>
    api.post<TokenPair>("/trainee/transition", d).then((r) => r.data),
};
