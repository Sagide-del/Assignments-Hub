import { api } from "./axios";
export type ReviewEntity = "COURSE" | "EDITION" | "CANDIDATE";
export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type ReviewAction = "APPROVE" | "REJECT" | "CORRECT" | "WITHDRAW" | "REOPEN";
export interface RegistryRecord {
  fingerprint: string;
  id: string;
  status: ReviewStatus;
  version: number;
  details: Record<string, string>;
  reason: string | null;
}
export interface RegistryCourse extends RegistryRecord {
  level: string;
  subject: string;
  candidates: number;
  sources: { edition: string; firstPage: number; lastPage: number | null }[];
}
export interface RegistryEdition extends RegistryRecord {
  title: string | null;
  pages: number | null;
  source_state: string;
  preview_url: string;
  listings: { label: string; url: string; category: string }[];
}
export interface RegistryCandidate extends RegistryRecord {
  level: string;
  subject: string;
  edition: string;
  page_no: number;
  action_hint: string;
  preview_url: string;
}
export interface RegistryGap {
  fingerprint: string;
  kind: string;
  id: string;
  label: string;
}
export interface RegistryIssue {
  fingerprint: string;
  id: string;
  source_area: string;
  concern: string;
  resolution: string;
}
export interface Coverage {
  fingerprint: string;
  level: string;
  stage: string;
  courses: number;
  with_source: number;
  approved: number;
}
export interface RegistrySubject {
  fingerprint: string;
  id: string;
  label: string;
}
export interface ReviewEvent {
  id: number;
  action: ReviewAction;
  from_status: ReviewStatus;
  to_status: ReviewStatus;
  reason: string | null;
  changes: Record<string, { from: string | null; to: string | null } | boolean>;
  actor_name: string;
  created_at: string;
}
export interface RegistryPage<T> {
  page: number;
  pageSize: number;
  total: number;
  items: T[];
}
export type RegistryFilters = Partial<
  Record<"fingerprint" | "level" | "subject" | "course" | "edition" | "status", string>
> & { page?: number };
const get = <T>(path: string, params?: object) =>
  api.get<T>(`/platform/curriculum/${path}`, { params }).then((r) => r.data);
export const registryApi = {
  coverage: () => get<Coverage[]>("coverage"),
  subjects: (f: RegistryFilters) => get<RegistrySubject[]>("subjects", f),
  courses: (f: RegistryFilters) => get<RegistryPage<RegistryCourse>>("courses", f),
  editions: (f: RegistryFilters) => get<RegistryPage<RegistryEdition>>("editions", f),
  candidates: (f: RegistryFilters) => get<RegistryPage<RegistryCandidate>>("candidates", f),
  gaps: (page: number) => get<RegistryPage<RegistryGap>>("gaps", { page }),
  issues: (page: number) => get<{ page: number; pageSize: number; items: RegistryIssue[] }>("issues", { page }),
  history: (type: ReviewEntity, fingerprint: string, id: string) =>
    get<{ events: ReviewEvent[] }>("history", { type, fingerprint, id }),
  review: (body: {
    type: ReviewEntity;
    fingerprint: string;
    id: string;
    action: ReviewAction;
    expectedVersion: number;
    reason?: string;
    corrections?: Record<string, string>;
    rightsConfirmed?: boolean;
  }) => api.post<{ status: ReviewStatus; version: number }>("/platform/curriculum/review", body).then((r) => r.data),
};
