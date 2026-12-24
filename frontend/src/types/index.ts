// Mirrors backend/src/common/enums/role.enum.ts (re-exported from Prisma).
// PARENT deliberately does not exist yet — the backend has no parent role,
// login endpoint, or parent-scoped data. The platform intentionally has no
// parent portal route; guardians can receive student-shared reports instead.
export type Role = "PLATFORM_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "STUDENT" | "TEACHER_TRAINEE";

// Mirrors backend/src/auth/interfaces/authenticated-user.interface.ts —
// the exact shape returned by /auth/me and embedded in every login response.
export interface AuthenticatedUser {
  isIndependentTeacher?: boolean;
  id: number;
  schoolId: number;
  role: Role;
  name: string;
  email: string | null;
  admissionNumber: string | null;
  grade: string | null;
  isIndependentTrial: boolean;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // seconds
  user: AuthenticatedUser;
}
/** A platform administrator with two-step sign-in on gets a challenge first, and no session. */
export type SignInResult = TokenPair | { two_step: true; challenge: string };

// Mirrors backend/prisma/schema.prisma School model exactly. There is NO
// motto, brandColor, county, or town field — only logoUrl for branding.
// main.ts's ValidationPipe uses `forbidNonWhitelisted: true`, so sending any
// field not in CreateSchoolDto/UpdateSchoolDto (see backend/src/schools/dto)
// gets rejected with a 400. Don't add fields here speculatively.
export interface School {
  id: number;
  name: string;
  code: string;
  type: "DAY" | "BOARDING";
  themeTemplate:
    | "ACADEMIC_NAVY"
    | "ROYAL_BLUE"
    | "MODERN_TEAL"
    | "EMERALD_EDUCATION"
    | "MAROON_PROFESSIONAL";
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  contactEmail?: string | null;
  subscriptionStatus: "TRIAL" | "ACTIVE" | "PAST_DUE" | string;
  createdAt: string;
}

export interface Assignment {
  cmsModule?: {
    id: string;
    state?: string;
    results_released?: boolean;
    priority_focus?: boolean;
    mastery?: MasteryProgress | null;
  };
  rawJson?: {
    cms_module_id?: string;
    cms_student_id?: number;
    cms_attempt?: number;
    cms_mastery?: boolean;
    cms_content?: unknown;
    priority_focus?: boolean;
  };
  /** What the work is for, when the teacher said. */
  /** For staff: how many chosen learners it was given to. Absent for a whole class. */
  learnerCount?: number;
  purpose?: "HOMEWORK" | "TOPICAL" | "PRACTICAL" | "HOLIDAY" | "REVISION" | "REMEDIAL";
  periodName?: string;
  bankPractice?: {
    subject: string;
    topic: string;
    activeId?: string;
    latestResultId?: string;
    completedBatches?: number;
    historicalOnly?: boolean;
  };
  topic?: string | null;
  id: number;
  title: string;
  description?: string | null;
  subject: string;
  grade: string;
  targetClass?: string | null;
  targetStream?: string | null;
  totalMarks?: number;
  maxPoints?: number;
  type?: "TEACHER_MARKED" | "AUTO_MARKED" | "MIXED" | string;
  kind?: "STANDARD" | "KCSE_PAPER";
  dueDate?: string | null;
  timeAllowedMinutes?: number | null;
  isPublished: boolean;
  createdAt: string;
  schoolId: number;
  questions?: Question[];
  _count?: { questions: number; submissions: number };
}

export interface MasteryProgress {
  attempt_count: number;
  best_score: number;
  mastery_status: "LOCKED" | "IN_PROGRESS" | "MASTERED" | "REMEDIAL";
  answers_unlocked: boolean;
  attempts_remaining: number;
  foundation_recommended: boolean;
}

// Mirrors backend/prisma/schema.prisma Submission model (there is no
// `submittedAt` field — `createdAt` is when the row was first created,
// `completedAt` is when it stopped being a draft).
export interface Submission {
  serverNow?: string;
  id: number;
  assignmentId: number;
  studentId: number;
  // Present on teacher/admin-facing responses (Marking.tsx) and on a
  // student's own submissions (ExamPlayer's already-submitted view) — see
  // SubmissionsService.findAll/findOne. Absent only if the backend hasn't
  // been redeployed with this include yet.
  student?: {
    id: number;
    name: string;
    studentProfile?: { className: string | null; stream: string | null } | null;
  };
  score: number | null;
  status: "DRAFT" | "SUBMITTED" | "GRADED" | string;
  isLate: boolean;
  feedback: string | null;
  gradedById: number | null;
  // The teacher/admin who graded this submission — null until graded.
  gradedBy?: { id: number; name: string } | null;
  gradedAt: string | null;
  resultsReleasedAt: string | null;
  startedAt: string | null;
  timeSpentSeconds: number | null;
  completedAt: string | null;
  createdAt: string;
  answers?: Answer[];
}

export type QuestionType =
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "FILL_BLANK"
  | "NUMERIC"
  | "SHORT_ANSWER"
  | "MATCHING"
  | "ORDERING"
  | "ESSAY"
  | "FILE_UPLOAD";
// ---- AI Assignment Generator ----
// Mirrors backend/src/ai/dto/generate-assignment.dto.ts

export type AiQuestionType =
  "MULTIPLE_CHOICE" | "ESSAY" | "TRUE_FALSE" | "FILL_BLANK";

export interface GenerateAssignmentInput {
  grade: string;
  subject: string;
  topic: string;
  strand?: string;
  subStrand?: string;
  outcomes?: string[];
  version?: string;
  numberOfQuestions: number;
  questionTypes: AiQuestionType[];
}

// Raw response returned from AI generation.
// Converted before sending to assignments/from-json.

export interface GeneratedAssignmentJsonQuestion {
  /** Ties the question to its learning outcome when it is saved. */
  curriculumReference?: string;
  questionText: string;
  questionType: AiQuestionType;
  points: number;
  options?: string[];
  correctAnswer?: string;
}

export interface GeneratedAssignmentJsonSection {
  title: string;
  instructions?: string;
  questions: GeneratedAssignmentJsonQuestion[];
}

export interface GeneratedAssignmentJson {
  title: string;
  description?: string;
  subject: string;
  grade: string;
  sections: GeneratedAssignmentJsonSection[];
}

// Backend AssignmentJsonDto format

export interface AssignmentJsonPayloadQuestion {
  questionText: string;
  type: AiQuestionType;
  points: number;
  options?: string[];
  correctAnswer?: string;
}

export interface AssignmentJsonPayloadSection {
  name: string;
  description?: string;
  questions: AssignmentJsonPayloadQuestion[];
}

export interface AssignmentJsonPayload {
  title: string;
  description?: string;
  subject: string;
  grade: string;
  kind?: "STANDARD" | "KCSE_PAPER";
  sections: AssignmentJsonPayloadSection[];
}

// Matches backend/src/submissions/dto/answer-input.dto.ts exactly — what
// gets POSTed per question when a student submits/saves an assignment.
export interface AnswerInput {
  questionId: number;
  answer: string;
}

export interface Question {
  illustration?: unknown;
  id: number;
  assignmentId: number;
  sectionId: number | null;
  questionText: string;
  // Rich-HTML body from the teacher Rich Editor (math/chemistry equations,
  // embedded images, labeled diagrams) — null/absent for every question
  // created the older ways. ALWAYS sanitize with RichContent before
  // rendering; never dangerouslySetInnerHTML this directly.
  contentHtml?: string | null;
  questionType: QuestionType;
  options: unknown;
  config?: Record<string, unknown> | null;
  correctAnswer?: string | null;
  // correctAnswer is deliberately absent here — the backend strips it for
  // students (see AssignmentsService.stripAnswersForStudent). Never assume
  // it's present in a findQuestions() response.
  points: number;
  order: number;
  hint: string | null;
  // Only ever present on the /submissions/:id/results payload after a
  // teacher releases results (see SubmissionsService.getReleasedResults) —
  // every other endpoint strips it for the same reason correctAnswer is
  // absent above. Null for questions built the older manual/JSON ways.
  explanation?: string | null;
}

export interface Section {
  id: number;
  assignmentId: number;
  name: string;
  description: string | null;
  order: number;
  questions: Question[];
}

export interface Answer {
  id: number;
  submissionId: number;
  questionId: number;
  studentAnswer: string;
  isCorrect: boolean | null;
  pointsAwarded: number | null;
  feedback: string | null;
  question?: Question;
}

export interface MnemonicCard {
  curriculumUnitId?: number | null;
  content?: import("../api/content-library.api").RecallContent | null;
  sourceDocumentId?: number | null;
  id: number;
  title: string;
  subject: string;
  topic: string;
  grade: string | null;
  description: string | null;
  pdfUrl: string;
  fileName: string;
  fileSize: number | null;
  isPublished: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

// ---- STEM Labs ----

export interface StemCategory {
  id: number;
  key: string;
  name: string;
  description: string | null;
  order: number;
  isActive: boolean;
  _count?: {
    labs: number;
  };
  subjects?: StemSubject[];
}

export interface StemSubject {
  id: number;
  categoryId: number;
  key: string;
  name: string;
  description: string | null;
  order: number;
  isActive: boolean;
  category?: StemCategory;
  _count?: {
    labs: number;
  };
}

export interface LabMedia {
  id: number;
  labId: number;
  type: string;
  title: string | null;
  caption: string | null;
  url: string;
  order: number;
}

export interface LabStep {
  id: number;
  labId: number;
  title: string;
  instruction: string;
  mediaUrl: string | null;
  interactionType: string | null;
  expectedOutcome: string | null;
  order: number;
}

export interface LabReflectionPrompt {
  id: number;
  labId: number;
  prompt: string;
  order: number;
}

export interface LabCompletionReportTemplate {
  id: number;
  labId: number;
  title: string | null;
  summary: string | null;
  outcomesJson: unknown;
}

export interface LabQuestion {
  id: number;
  labId: number;
  questionText: string;
  questionType: QuestionType;
  options: unknown;
  points: number;
  order: number;
}

export interface Lab {
  id: number;
  key: string;
  title: string;
  categoryId?: number | null;
  category?: StemCategory | null;
  stemSubjectId?: number | null;
  stemSubject?: StemSubject | null;
  subject: string;
  grade: string;
  topicArea: string | null;
  topic?: string | null;
  pathway: string | null;
  competency: string | null;
  description: string | null;
  durationMinutes: number | null;
  type: "SIMULATION" | "VIDEO" | "PRACTICAL" | string;
  status?: "DRAFT" | "PUBLISHED" | "ARCHIVED" | string;
  resourceUrl: string | null;
  introVideoUrl?: string | null;
  animationUrl?: string | null;
  voiceAudioUrl?: string | null;
  isPublished: boolean;
  // BECF (Kenyan CBC) alignment fields — see backend/prisma/schema.prisma's
  // Lab model comment. All optional/additive.
  learningOutcomes?: string[];
  coreCompetencies?: string[];
  materials?: string[];
  safetyChecklist?: string[];
  assessmentCriteria?: string[];
  pertinentIssues?: string[];
  juniorVersion?: string | null;
  seniorVersion?: string | null;
  adaptationNotes?: string | null;
  portfolioPrompt?: string | null;
  communityLink?: string | null;
  parentActivity?: string | null;
  media?: LabMedia[];
  steps?: LabStep[];
  reflectionPrompts?: LabReflectionPrompt[];
  completionReportTemplate?: LabCompletionReportTemplate | null;
  questions?: LabQuestion[];
  _count?: {
    questions: number;
  };
}

export interface LabSession {
  answers?:
    | {
        questionId: number;
        answer: string;
        isCorrect?: boolean | null;
        pointsAwarded?: number;
      }[]
    | null;
  completionSummary?: Record<string, unknown> | null;
  id: number;
  schoolId: number;
  studentId: number;
  labKey: string;
  competency: string | null;
  completedAt: string | null;
  score: number | null;
  maxScore: number | null;
  quizCompletedAt: string | null;
  createdAt: string;
}

// ---- Community Service Learning ----

export interface CslActivity {
  id: number;
  key: string;
  title: string;
  description: string | null;
  grade: string;
  competency: string | null;
  isRequired: boolean;
  targetHours: number | null;
  isPublished: boolean;
}

export interface CslSubmission {
  id: number;
  cslActivityId: number;
  studentId: number;
  evidenceUrl: string | null;
  reflection: string | null;
  status: "PENDING" | "APPROVED" | "NEEDS_REVISION" | string;
  score: number | null;
  maxScore: number | null;
  feedback: string | null;
  createdAt: string;
}

// ---- Career Pathways ----

export interface PathwayCareer {
  title: string;
  description?: string;
  salaryMinKES?: number;
  salaryMaxKES?: number;
}

export interface PathwayUniversity {
  name: string;
  programs: string[];
}

export interface Track {
  id: number;
  pathwayId: number;
  key: string;
  name: string;
  description: string;
  icon: string;
  requiredSubjects: { subject: string; minGrade: string }[];
  minMeanGrade: string | null;
  careers: PathwayCareer[];
  skills: string[];
  jobOutlook: string | null;
  universitiesKenya: PathwayUniversity[];
  universitiesIntl: PathwayUniversity[];
  interestTags?: string[];
  isPublished: boolean;
}

export interface Pathway {
  id: number;
  key: string;
  name: string;
  description: string;
  icon: string;
  colorHex: string;
  order: number;
  tracks: Track[];
}

export interface StudentPathwaySelection {
  id: number;
  schoolId: number;
  studentId: number;
  trackId: number;
  track?: Track;
  isActive: boolean;
  notes: string | null;
  source: "MANUAL" | "RECOMMENDATION";
  createdAt: string;
}

// Matches PathwaysService.recommend()'s actual return shape exactly — track
// and pathway are partial (id/key/name/icon[/description]), not the full
// Track/Pathway entities, and there is no `eligible` boolean; use
// gradeScore/subjectAssessment to judge fit instead.
export interface PathwayRecommendation {
  pathway: {
    id: number;
    key: string;
    name: string;
    icon: string;
    colorHex: string;
  };
  track: {
    id: number;
    key: string;
    name: string;
    icon: string;
    description: string;
  };
  score: number;
  gradeScore: number;
  interestScore: number;
  matchedInterests: string[];
  subjectAssessment: {
    subject: string;
    minGrade: string;
    studentGrade: string | null;
    met: boolean | null;
  }[];
}

// ---- Support Needs ----

export type DisabilityCategory =
  | "VISUAL_IMPAIRMENT"
  | "HEARING_IMPAIRMENT"
  | "PHYSICAL_DISABILITY"
  | "INTELLECTUAL_DEVELOPMENTAL"
  | "AUTISM_SPECTRUM"
  | "MULTIPLE_DEAFBLIND"
  | "OTHER_UNSURE";

export type SupportLevel =
  | "MILD_SOME_SUPPORT"
  | "MODERATE_REGULAR_SUPPORT"
  | "SIGNIFICANT_INTENSIVE_SUPPORT";

export interface SupportInstitution {
  id: number;
  key: string;
  name: string;
  type: string;
  categories: string[];
  county: string;
  town: string | null;
  boardingType: string | null;
  ageRange: string | null;
  description: string;
  servicesOffered: string[] | null;
  contactPhone: string | null;
  contactEmail: string | null;
  website: string | null;
}

export interface StudentSupportAssessment {
  id: number;
  studentId: number;
  category: DisabilityCategory;
  supportLevel: SupportLevel;
  hasFormalAssessment: boolean;
  currentChallenges: string | null;
  interests: string[] | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface SubscriptionPlanTier {
  name: string;
  minStudents: number;
  maxStudents: number | null;
  priceDayPerStudent: number;
  priceBoardingPerStudent: number;
  bestFor: string;
}

export interface ComputedPricing {
  tier: SubscriptionPlanTier;
  studentCount: number;
  schoolType: "DAY" | "BOARDING";
  ratePerStudent: number;
  amountKES: number;
}

export type PaymentMethod =
  "PAYSTACK" | "INTASEND" | "MPESA" | "EQUITY_PAYBILL";
export type PaymentStatus =
  | "PENDING"
  | "PROCESSING"
  | "AWAITING_VERIFICATION"
  | "CONFIRMED"
  | "FAILED"
  | "REJECTED"
  | "CANCELLED";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "VOID" | "OVERDUE";
export type SubscriptionInterval = "MONTHLY" | "ANNUAL";

export interface BillingProviderConfig {
  method: PaymentMethod;
  displayName: string;
  logoUrl: string | null;
  instructions: string | null;
  isActive: boolean;
  paymentDetails: Record<string, unknown> | null;
}

export interface BillingSubscriptionRecord {
  id: number;
  schoolId: number;
  plan: string;
  status: string;
  amountKES: number | null;
  studentCount: number | null;
  schoolType: "DAY" | "BOARDING" | null;
  interval: SubscriptionInterval;
  paymentMethod: PaymentMethod | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  expiresAt: string | null;
  startedAt: string;
}

export interface BillingInvoice {
  id: number;
  schoolId: number;
  subscriptionId: number | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  interval: SubscriptionInterval;
  paymentMethod: PaymentMethod | null;
  amountKES: number;
  currency: string;
  studentCountSnapshot: number | null;
  schoolTypeSnapshot: "DAY" | "BOARDING" | null;
  planSnapshot: string | null;
  issuedAt: string | null;
  dueAt: string | null;
  paidAt: string | null;
  pdfPath: string | null;
  metadata?: Record<string, unknown> | null;
  school?: Pick<School, "id" | "name" | "code">;
}

export interface BillingPaymentTransaction {
  id: number;
  schoolId: number;
  subscriptionId: number | null;
  invoiceId: number | null;
  method: PaymentMethod;
  status: PaymentStatus;
  providerReference: string | null;
  paymentReference: string | null;
  providerName: string | null;
  amountKES: number;
  currency: string;
  payerName: string | null;
  payerPhone: string | null;
  verifiedById?: number | null;
  verifiedAt?: string | null;
  rejectedAt?: string | null;
  rejectionReason?: string | null;
  initiatedAt: string;
  confirmedAt: string | null;
  createdAt: string;
  school?: Pick<School, "id" | "name" | "code">;
  invoice?: BillingInvoice | null;
}

export interface SchoolBillingSnapshot {
  school: School;
  pricing: ComputedPricing;
  subscription: BillingSubscriptionRecord | null;
  aiUsage: {
    allocatedTokens: number | null;
    usedTokens: number;
    remainingTokens: number | null;
    billingPeriodStart: string | null;
    billingPeriodEnd: string | null;
  };
}

export interface PlatformBillingDashboard {
  totalRevenueKES: number;
  activeSubscriptions: number;
  pendingPayments: number;
  overdueAccounts: number;
}

export interface BillingReconciliation {
  invoices: Array<{
    status: string;
    _count: { status: number };
    _sum: { amountKES: number | null };
  }>;
  payments: Array<{
    status: string;
    _count: { status: number };
    _sum: { amountKES: number | null };
  }>;
  subscriptions: Array<{ status: string; _count: { status: number } }>;
  unreconciledInvoices: BillingInvoice[];
}

export interface SchoolAiBillingVisibility {
  scope: "school";
  schoolId: number;
  schoolName: string;
  allocatedTokens: number | null;
  tokensUsed: number;
  remainingTokens: number | null;
  billingPeriodStart: string | null;
  billingPeriodEnd: string | null;
}

export interface PlatformAiBillingVisibility {
  scope: "platform";
  totalTokensUsed: number;
  usageByFeature: Array<{ feature: string; tokensUsed: number }>;
  usageBySchool: Array<{
    schoolId: number;
    schoolName: string;
    tokensUsed: number;
  }>;
  ledger: Array<{
    id: number;
    schoolId: number;
    billingPeriodStart: string;
    billingPeriodEnd: string;
    totalTokens: number;
    amountKES: number;
    school?: Pick<School, "id" | "name" | "code">;
  }>;
}

export type SkillContentStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type SkillLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
export type SkillEnrollmentStatus =
  | "REQUESTED"
  | "AWAITING_PAYMENT"
  | "ACTIVE"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export interface SkillCategory {
  id: number;
  name: string;
  description: string | null;
  icon: string | null;
  imageUrl: string | null;
  displayOrder: number;
  status: SkillContentStatus;
  createdAt: string;
  updatedAt: string;
  _count?: { courses: number };
}

export interface SkillProvider {
  id: number;
  name: string;
  description: string | null;
  logoUrl: string | null;
  website: string | null;
  contactEmail: string | null;
  verified: boolean;
  status: SkillContentStatus;
  createdAt: string;
  updatedAt: string;
  _count?: { courses: number };
}

export interface SkillCourse {
  id: number;
  categoryId: number;
  providerId: number;
  title: string;
  shortDescription: string;
  fullDescription: string;
  durationWeeks: number;
  level: SkillLevel;
  costKES: number;
  certificateAvailable: boolean;
  thumbnailUrl: string | null;
  learningOutcomes: string[] | null;
  courseStructure: string[] | null;
  status: SkillContentStatus;
  createdAt: string;
  updatedAt: string;
  category: SkillCategory;
  provider: SkillProvider;
  enrollment?: SkillEnrollment | null;
  _count?: { enrollments: number };
}

export interface SkillEnrollment {
  id: number;
  studentId: number;
  courseId: number;
  status: SkillEnrollmentStatus;
  paymentStatus: PaymentStatus;
  requestedAt: string;
  approvedAt: string | null;
  completedAt: string | null;
  course?: SkillCourse;
  student?: {
    id: number;
    name: string;
    school?: Pick<School, "id" | "name" | "code">;
  };
}

export interface SkillLessonProgress {
  id: number;
  enrollmentId: number;
  lessonKey: string;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface SkillPayment {
  id: number;
  studentId: number;
  courseId: number;
  paymentMethod: PaymentMethod;
  amountKES: number;
  transactionReference: string | null;
  status: PaymentStatus;
  createdAt: string;
  course?: Pick<SkillCourse, "id" | "title">;
  student?: {
    id: number;
    name: string;
    school?: Pick<School, "id" | "name" | "code">;
  };
}

export interface SkillAdminSummary {
  totalCourses: number;
  draftCourses: number;
  publishedCourses: number;
  categories: number;
  providers: number;
  pendingEnrollments: number;
  confirmedRevenueKES: number;
}

// ---- My Pathway: Talents & Strengths ----
// Mirrors backend/src/talents — a single evolving self-report profile per
// student (not history-versioned), see schema.prisma's comment on
// StudentTalentProfile.

export interface StudentTalentProfile {
  id: number;
  schoolId: number;
  studentId: number;
  talents: string[];
  strengths: string[];
  interests: string[];
  reflection: string | null;
  growthPlan: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---- My Pathway: Mentorship ----
// Mirrors backend/src/mentorship. Mentors are existing TEACHER-role users —
// see MentorshipService.findMentorDirectory for why MentorDirectoryEntry is
// a flattened User+MentorProfile shape rather than a raw MentorProfile.

export type MentorshipStatus =
  "PENDING" | "ACCEPTED" | "DECLINED" | "COMPLETED";

export interface MentorDirectoryEntry {
  teacherId: number;
  name: string;
  subject: string | null;
  bio: string | null;
  expertiseAreas: string[];
  isAvailable: boolean;
}

export interface MentorshipLogEntry {
  id: number;
  requestId: number;
  authorId: number;
  note: string;
  createdAt: string;
  author?: { id: number; name: string; role: Role };
}

export interface MentorshipRequest {
  id: number;
  schoolId: number;
  studentId: number;
  mentorProfileId: number;
  topic: string;
  message: string | null;
  status: MentorshipStatus;
  createdAt: string;
  respondedAt: string | null;
  mentorProfile?: {
    id: number;
    teacherId: number;
    bio: string | null;
    expertiseAreas: string[];
    isAvailable: boolean;
    teacher?: { id: number; name: string; subject: string | null };
  };
  student?: { id: number; name: string; grade: string | null };
  logEntries?: MentorshipLogEntry[];
}

export interface MentorshipStats {
  totalMentors: number;
  totalRequests: number;
  pending: number;
  accepted: number;
  completed: number;
}

// ---- News/Messages ----
// Mirrors backend/src/messages. Any STUDENT can message any TEACHER at their
// school and vice versa — see MessagesService.assertCanMessage. SCHOOL_ADMIN
// (and PLATFORM_ADMIN via schoolId) get read-only oversight of every
// conversation at the school, the same transparency precedent as Parent
// Corner.

export interface MessageContact {
  id: number;
  name: string;
  role: Role;
  relationshipLabel: string;
  subject: string | null;
  grade: string | null;
  assignedClass: string | null;
  lastMessage: { body: string; createdAt: string; senderId: number } | null;
  unreadCount: number;
}

export interface Message {
  id: number;
  schoolId: number;
  senderId: number;
  recipientId: number;
  body: string;
  readAt: string | null;
  createdAt: string;
  sender?: { id: number; name: string; role: Role };
  recipient?: { id: number; name: string; role: Role };
}

export interface MessageConversationSummary {
  student: { id: number; name: string; role: Role };
  teacher: { id: number; name: string; role: Role };
  lastMessage: { body: string; createdAt: string; senderId: number };
  messageCount: number;
}

// ---- Independent Students (enrolled without a school) ----
// Mirrors backend/src/independent-students. PLATFORM_ADMIN only — students
// enrolled directly rather than through a paying school, who pay for their
// own access individually via M-Pesa Till Number.

export type IndependentStudentStatus = "ACTIVE" | "EXPIRED" | "NEVER_PAID";

export interface IndependentStudent {
  id: number;
  name: string;
  email: string | null;
  admissionNumber: string | null;
  grade: string | null;
  parentPhone: string | null;
  isActive: boolean;
  hasPassword: boolean;
  subscriptionExpiresAt: string | null;
  createdAt: string;
  paymentCount: number;
  totalPaidKES: number;
  lastPaymentAt: string | null;
  status: IndependentStudentStatus;
}

export interface IndependentStudentSummary {
  totalPopulation: number;
  activeStudents: number;
  expiredStudents: number;
  neverPaidStudents: number;
  studentsWithPhone: number;
  loginReadyStudents: number;
  paymentsMade: number;
  totalRevenueKES: number;
  pendingPayments: number;
}

export interface IndependentWelcomeResult {
  studentId: number;
  name: string;
  loginId: string;
  temporaryPassword: string;
  phone: string;
  delivery: {
    totalRecipients: number;
    sent: number;
    failed: number;
    skippedNoPhone: number;
  };
}

export type TutorReviewState =
  "ALL" | "PENDING" | "AUTO_GRADED" | "TUTOR_REVIEWED";

export interface TutorSubmission {
  id: number;
  assignmentId: number;
  studentId: number;
  score: number | null;
  status: "SUBMITTED" | "GRADED" | string;
  isLate: boolean;
  feedback: string | null;
  gradedById: number | null;
  gradedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  assignment: {
    id: number;
    title: string;
    subject: string;
    grade: string;
    type: "AUTO_MARKED" | "TEACHER_MARKED" | "PRACTICAL";
    maxPoints: number;
  };
  student: {
    id: number;
    name: string;
    grade: string | null;
    admissionNumber: string | null;
  };
  gradedBy: { id: number; name: string } | null;
}

export interface TutorLabSession extends LabSession {
  student: {
    id: number;
    name: string;
    grade: string | null;
    admissionNumber: string | null;
  };
  lab: {
    key: string;
    title: string;
    subject: string;
    topic: string | null;
    grade: string;
  } | null;
}

export interface PrivateTutorOverview {
  summary: {
    totalStudents: number;
    totalAssignments: number;
    totalSubmissions: number;
    pendingReview: number;
    autoGraded: number;
    tutorReviewed: number;
    labCompletions: number;
    publishedMnemonicCards: number;
  };
  recentLabSessions: TutorLabSession[];
}

export interface IndependentStudentInvoice {
  id: number;
  studentId: number;
  invoiceNumber: string;
  studentName: string;
  amountKES: number;
  interval: "MONTHLY" | "ANNUAL";
  periodStart: string;
  periodEnd: string;
  mpesaCode: string;
  payerPhone: string | null;
  recordedById: number | null;
  createdAt: string;
  student?: { id: number; name: string };
  recordedBy?: { id: number; name: string } | null;
}

export interface IndependentStudentPaymentInfo {
  provider?: "IntaSend";
  monthlyAmountKES: number;
  annualAmountKES: number;
  monthlyAccessDays?: number;
  renewal?: "manual";
  autoRenew?: boolean;
  // Admin payment settings retain these optional legacy fields for historic
  // invoice reconciliation; the public checkout never renders them.
  enabled?: boolean;
  tillNumber?: string;
  storeNumber?: string;
  instructions?: string;
}

export interface IndependentRegistrationResult {
  username?: string | null;
  studentId: number;
  name: string;
  email: string | null;
  admissionNumber: string;
  grade: string;
  requiresPayment: boolean;
}

export type IndependentPaymentClaimStatus =
  "AWAITING_VERIFICATION" | "CONFIRMED" | "REJECTED";

export interface IndependentPaymentClaim {
  id: number;
  studentId: number;
  amountKES: number;
  interval: "MONTHLY" | "ANNUAL";
  mpesaCode: string;
  payerPhone: string | null;
  status: IndependentPaymentClaimStatus;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  student?: {
    id: number;
    name: string;
    email: string | null;
    grade: string | null;
  };
  reviewedBy?: { id: number; name: string } | null;
}

// Generic API error shape thrown by backend/src/common/filters/http-exception.filter.ts
export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
}
