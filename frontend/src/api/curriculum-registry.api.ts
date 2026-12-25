import { api } from "./axios";
export type ReviewEntity = "COURSE" | "EDITION" | "CANDIDATE";
export type ReviewStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type ReviewAction = "APPROVE" | "REJECT" | "CORRECT" | "WITHDRAW" | "REOPEN" | "CONFIRM_RIGHTS" | "WITHDRAW_RIGHTS";
export type RightsHolder = "KICD" | "TRANSCRIBER" | "OWNER";
export interface ReviewScope {
  fingerprint: string;
  action: "APPROVE" | "WITHDRAW";
  level?: string;
  course?: string;
  edition?: string;
  strand?: string;
  sources?: "yes";
  held?: "yes";
}
type ScopeCount = { name: string; ready: number; waiting: number };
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
  source_version?: string | null;
  publication?: string | null;
  usage_note?: string | null;
}
export interface RegistryCandidate extends RegistryRecord {
  level: string;
  subject: string;
  edition: string;
  page_no: number | null;
  action_hint: string;
  preview_url: string;
  course: string;
  extracted: null | {
    number: string | null; strand: string; subStrand: string; outcome: string; guidance: Record<string, string>;
    firstPage: number | null; lastPage: number | null; problems: string[];
  };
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
  settled: string | null;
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
  validation: { result: "MATCHES" | "DIFFERENT" | "UNKNOWN_PACKAGE" | "DESIGNS"; differences: string[] };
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
export interface CurriculumDesign {
  level: string;
  subject: string;
  title: string;
  version: string;
  publication: string;
  origin: string;
  url: string;
  imported: boolean;
}
export interface DesignImportResult {
  imported: { level: string; subject: string; subStrands: number; outcomes: number }[];
  failed: { level: string; subject: string; reason: string }[];
  remaining: number;
}
export interface BatchRequest {
  format?: "MULTIPLE_CHOICE" | "STRUCTURED";
  level: string;
  subject: string;
  strand?: string;
  subStrand?: string;
  resourceType: string;
  difficulty: string;
  quantity: number;
  profile: string;
  budget_usd?: number;
  /** For the whole request, shared between sub-strands. */
  total?: number;
  per?: number;
  again?: boolean;
  component?: string;
  lab?: string;
  tool?: string;
  outcomes?: string[];
  version?: string;
  pathway?: string;
  track?: string;
  /** Several subjects of the level under one budget. */
  subjects?: string[];
}
export interface Places {
  components: { key: string; workspace: "LEARNER" | "TEACHER" | "TRAINEE"; label: string; types: string[] }[];
  labs: { key: string; label: string; grades: [number, number]; subjects: string[]; tools: { key: string; label: string; available: boolean; subjects?: string[] }[] }[];
}
export interface AcademicPeriod { id: number; name: string; kind: "TERM" | "HOLIDAY" | "EXAM"; starts_on: string; ends_on: string }
export interface QualityFinding { area: string; severity: "PROBLEM" | "CHECK"; message: string }
export interface QuestionQuality { checked: number; clear: number; problems: number; set: QualityFinding[]; items: { id: number; outcomes: { sub_strand: string; text: string | null }[]; findings: QualityFinding[] }[] }
export interface PilotPlan {
  enabled: boolean; prices: { input: number; output: number; confirmed: boolean };
  items: { key: string; label: string; request: Omit<BatchRequest, "budget_usd">; ready: boolean; resources: number; already_saved: number; ai_requests: number; missing: string | null }[];
  totals: { asked: number; resources: number; ai_requests: number; expected_usd: number; highest_usd: number };
}
/** One outcome with everything needed to judge it. `full` is what the design says with any corrections on top. */
export interface SheetOutcome extends RegistryRecord {
  page_no: number; preview_url: string; full: Record<string, string>; warnings: string[]; extracted: RegistryCandidate["extracted"];
  source: { title: string | null; version: string | null; publication: string | null; first_page: number | null; last_page: number | null };
}
export interface ReviewBrief {
  course: string; level: string; subject: string; outcomes: number; sub_strands: number; approved: number; ready: number; excluded: Record<string, number>; assessment: number;
  sources: { id: string; title: string | null; version: string | null; publication: string | null; status: string; rights: boolean; outcomes: number }[];
  missing: { field: string; outcomes: number }[]; opens: { type: string; label: string; sub_strands: number; of: number }[];
}
export interface UpcomingPublication { id: string; title: string; level: string; subject: string; publish_at: string; profile: string; component: string | null }
export interface SchedulePlan {
  enabled: boolean;
  releases: { release: number; publish_at: string; expires_at: string | null; items: { id: string; title: string; subject: string; level: string; places: { profile: string; component: string; lab: string | null }[] }[] }[];
  publications: number;
  left: { id: string; title: string }[];
  skipped: { id: string; title: string; reason: string }[];
  series_id?: string;
}
export interface BatchPlan {
  enabled: boolean;
  jobs: { strand: string; subStrand: string; outcomes: string[] }[];
  skipped: { strand: string; subStrand: string; missing: string[] }[];
  resources: number;
  already_saved: number;
  ai_requests: number;
  estimate: { input_tokens: number; output_tokens: number; cost_usd: number; budget_needed_usd?: number; highest_usd?: number; prices: { input: number; output: number; confirmed?: boolean } };
  within_budget: boolean | null;
  model?: string;
  destination?: { component: string; lab: string | null; tool: string | null };
  subjects?: { subject: string; sub_strands: number; resources: number; already_saved: number; ai_requests: number; cost_usd: number }[];
  refused?: { subject: string; reason: string }[];
  coverage?: { approved: number; blocked: Record<string, number> };
}
export interface ReviewBatch {
  course: string;
  level: string;
  subject: string;
  ready: number;
  waiting: number;
  excluded: Record<string, number>;
}
export interface BatchJob {
  id: string;
  status: string;
  input: BatchRequest & { request?: string };
  result: { count?: number; duplicates?: number; cost_usd?: number; documentIds?: string[]; questionIds?: number[] } | null;
  error: string | null;
  createdAt: string;
}
export type DocumentStatus = "DRAFT" | "APPROVED" | "REJECTED";
export interface LibraryDocument {
  id: string;
  title: string;
  level: string;
  subject: string;
  strand: string | null;
  difficulty: string | null;
  review_status: DocumentStatus;
  updated_at: string;
  type: { label: string };
  _count: { publications: number; versions?: number };
  stage?: Stage;
  cost_usd?: number | null;
  meant_for?: { profile: string | null; component: string | null };
  places?: { profile: string; component: string | null }[];
}
export type Stage = "AWAITING_REVIEW" | "APPROVED" | "SCHEDULED" | "PUBLISHED" | "WITHDRAWN" | "REJECTED";
export interface Publication {
  id: number;
  profile: string;
  school_id: number | null;
  requires_subscription: boolean;
  publish_at: string;
  expires_at: string | null;
  cycle_weeks: number | null;
  cycle_week: number | null;
  component: string | null;
  lab: string | null;
  tool: string | null;
  series_id: string | null;
  period: { name: string } | null;
}
export interface LibraryDocumentDetail extends Omit<LibraryDocument, "type"> {
  body: string;
  quality: QualityFinding[];
  type_code: string;
  type: { label: string; profiles: { profile: string }[] };
  publications: Publication[];
  versions?: { id: number; title: string; body: string; replaced_at: string }[];
  provenance: null | { generation?: { model: string; cost_usd: number; resources?: number }; destination?: { component: string; lab: string | null; tool: string | null }; intended_profile?: string; curriculum_version: string; outcomes: { id: string; strand: string; sub_strand: string }[]; sources: { title: string | null; url: string; pages: string }[] };
}
const send = <T>(method: "post" | "patch" | "delete", path: string, data?: unknown) =>
  api.request<T>({ method, url: `/platform/${path}`, data }).then((r) => r.data);
const get = <T>(path: string, params?: object) =>
  api.get<T>(`/platform/curriculum/${path}`, { params }).then((r) => r.data);
export interface AiCosts {
  prices: { input: number; output: number; confirmed: boolean };
  rows: { purpose: string; component: string | null; model: string; requests: number; failed: number; retries: number; input_tokens: number; output_tokens: number; resources: number; estimated_usd: number; actual_usd: number; retry_usd: number; unsettled_usd: number }[];
}
export const registryApi = {
  aiCosts: () => api.get<AiCosts>("/platform/ai-costs").then((r) => r.data),
  curriculumStatus: () => api.get<{ level: string; subject: string; status: "CONFIRMED" | "PROVISIONAL" | "UNVERIFIED" | "WITHDRAWN"; outcomes: number }[]>("/platform/curriculum-testing/status").then((r) => r.data),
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
    rightsHolder?: RightsHolder;
    rightsScope?: string;
  }) => api.post<{ status: ReviewStatus; version: number }>("/platform/curriculum/review", body).then((r) => r.data),
  reviewBatches: (fingerprint: string, level: string) => get<ReviewBatch[]>("review/batches", { fingerprint, level }),
  reviewBrief: (fingerprint: string, course: string) => get<ReviewBrief>("review/brief", { fingerprint, course }),
  reviewSheet: (fingerprint: string, course: string) => get<SheetOutcome[]>("review/sheet", { fingerprint, course }),
  subjectCount: (q: ReviewScope) =>
    get<{ ready: number; waiting: number; excluded: Record<string, number>; strands: ScopeCount[]; editions: ScopeCount[] }>("review/subject", q),
  reviewSubject: (body: ReviewScope & { expected: number; reason: string }) =>
    send<{ outcomes: number; editions: number; subjects: number; left_out: Record<string, number> }>("post", "curriculum/review/subject", body),
  designs: () => get<CurriculumDesign[]>("designs"),
  importDesigns: (body: { level?: string; limit?: number }) => send<DesignImportResult>("post", "curriculum/designs/import", body),
  uploadDesign: (body: FormData) => send<{ subStrands: number; outcomes: number }>("post", "curriculum/designs/upload", body),
  batches: () => api.get<BatchJob[]>("/platform/curriculum-batches").then((r) => r.data),
  planBatch: (body: BatchRequest) => send<BatchPlan>("post", "curriculum-batches/preview", body),
  startBatch: (body: BatchRequest) => send<{ queued: string[]; reused: number }>("post", "curriculum-batches", body),
  pilot: () => api.get<PilotPlan>("/platform/curriculum-batches/pilot").then((r) => r.data),
  regenerate: (body: { kind: "QUESTION" | "DOCUMENT"; id: string; note: string; budget_usd: number }) => send<{ queued: string }>("post", "curriculum-batches/regenerate", body),
  checkQuestions: (ids: number[]) => send<QuestionQuality>("post", "question-quality", { ids }),
  reviewDocuments: (items: { id: string; updated_at: string }[]) => send<{ approved: number; kept: { id: string; reason: string }[] }>("post", "library-documents/review", { items }),
  upcoming: () => api.get<UpcomingPublication[]>("/platform/academic-calendar/upcoming").then((r) => r.data),
  documents: (params: { status?: string; page: number; stage?: string; level?: string; subject?: string; type?: string; strand?: string; difficulty?: string; profile?: string; component?: string; search?: string }) =>
    api
      .get<RegistryPage<LibraryDocument> & { publishing_enabled: boolean }>("/platform/library-documents", { params })
      .then((r) => r.data),
  document: (id: string) => api.get<LibraryDocumentDetail>(`/platform/library-documents/${id}`).then((r) => r.data),
  editDocument: (id: string, body: { title: string; body: string; updated_at: string }) =>
    send<LibraryDocumentDetail>("patch", `library-documents/${id}`, body),
  reviewDocument: (id: string, body: { decision: "APPROVED" | "REJECTED"; updated_at: string; note?: string }) =>
    send<LibraryDocumentDetail>("post", `library-documents/${id}/review`, body),
  publishDocument: (id: string, body: object) => send("post", `library-documents/${id}/publications`, body),
  places: () => api.get<Places>("/platform/library-documents/places").then((r) => r.data),
  previewSchedule: (body: object) => send<SchedulePlan>("post", "library-documents/schedule/preview", body),
  startSchedule: (body: object) => send<SchedulePlan>("post", "library-documents/schedule", body),
  cancelSchedule: (series: string) => send<{ removed: number }>("delete", `library-documents/schedule/${series}`),
  calendar: () => api.get<AcademicPeriod[]>("/platform/academic-calendar").then((r) => r.data),
  savePeriod: ({ id, ...body }: Omit<AcademicPeriod, "id"> & { id?: number }) => send<AcademicPeriod[]>(id ? "patch" : "post", `academic-calendar${id ? `/${id}` : ""}`, body),
  removePeriod: (id: number) => send<AcademicPeriod[]>("delete", `academic-calendar/${id}`),
  withdrawDocument: (id: string) => send<LibraryDocumentDetail>("post", `library-documents/${id}/withdraw`),
  retryBatch: (id: string) => api.post(`/admin/content-library/jobs/${id}/retry`).then((r) => r.data),
  unpublishDocument: (id: string, publication: number) => send("delete", `library-documents/${id}/publications/${publication}`),
};
