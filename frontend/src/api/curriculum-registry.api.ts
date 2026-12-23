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
export interface SubjectCoverage {
  fingerprint: string;
  id: string;
  level: string;
  subject: string;
  status: ReviewStatus;
  sources: number;
  candidates: number;
  approved: number;
  rejected: number;
  unverified: number;
}
export interface RegistryResourceType {
  code: string;
  label: string;
  category: string;
  teacher_only: boolean;
  status: "ACTIVE" | "PLANNED";
  profiles: string[];
  courses: number;
  ready: number;
}
export interface ImportRun {
  id: string;
  fingerprint: string;
  counts: Record<string, number>;
  ran_at: string;
  validation: { result: "MATCHES" | "DIFFERENT" | "UNKNOWN_PACKAGE"; differences: string[] };
}
export type LinkAlignment = "VERIFIED_ALIGNED" | "PARTIALLY_ALIGNED" | "ENRICHMENT" | "REQUIRES_REVIEW";
export interface FeatureLink {
  id: number;
  alignment: LinkAlignment;
  note: string | null;
  target: string;
  target_id: string;
  title: string;
  outcome: string | null;
  active: boolean;
  created_by: string;
}
export interface Completeness {
  fingerprint: string;
  id: string;
  level: string;
  subject: string;
  state: string;
  sources: number;
  hints: number;
  entered: number;
  usable: number;
  guided: number;
}
export interface Capability {
  key: string;
  area: string;
  label: string;
  does: string;
  status: "WORKING" | "NEEDS_CONTENT" | "PLANNED";
  alignment: LinkAlignment | "UNMAPPED";
  outcomes: number;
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
  Record<"fingerprint" | "level" | "subject" | "course" | "edition" | "status" | "search" | "area" | "kind", string>
> & { page?: number };
const get = <T>(path: string, params?: object) =>
  api.get<T>(`/platform/curriculum/${path}`, { params }).then((r) => r.data);
export const registryApi = {
  coverage: () => get<Coverage[]>("coverage"),
  subjects: (f: RegistryFilters) => get<RegistrySubject[]>("subjects", f),
  courses: (f: RegistryFilters) => get<RegistryPage<RegistryCourse>>("courses", f),
  editions: (f: RegistryFilters) => get<RegistryPage<RegistryEdition>>("editions", f),
  candidates: (f: RegistryFilters) => get<RegistryPage<RegistryCandidate>>("candidates", f),
  gaps: (f: RegistryFilters) => get<RegistryPage<RegistryGap>>("gaps", f),
  subjectCoverage: (f: RegistryFilters) => get<RegistryPage<SubjectCoverage>>("coverage/subjects", f),
  resourceTypes: () => get<RegistryResourceType[]>("resource-types"),
  importRuns: (page: number) => get<RegistryPage<ImportRun>>("import-runs", { page }),
  featureLinks: (page: number) => get<RegistryPage<FeatureLink>>("feature-links", { page }),
  addFeatureLink: (body: { fingerprint: string; candidate: string; target: string; target_id: string }) =>
    api.post("/platform/curriculum/feature-links", body).then((r) => r.data),
  removeFeatureLink: (id: number) => api.delete(`/platform/curriculum/feature-links/${id}`).then((r) => r.data),
  assessFeatureLink: (id: number, body: { alignment: LinkAlignment; note: string }) =>
    api.patch(`/platform/curriculum/feature-links/${id}`, body).then((r) => r.data),
  completeness: (f: RegistryFilters) => get<RegistryPage<Completeness>>("completeness", f),
  capabilities: () => get<Capability[]>("capabilities"),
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
