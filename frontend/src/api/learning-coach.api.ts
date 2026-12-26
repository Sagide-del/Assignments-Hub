import { api } from "./axios";

export type LearningCoachMode = "DIAGNOSTIC" | "PRACTICE";

export interface LearningTopic {
  subject: string;
  topic: string;
  questionCount: number;
  isRecommended?: boolean;
}

export interface LearningPlanStep {
  order: number;
  title: string;
  minutes: number;
  technique: string;
}

export interface LearningPlan {
  id: number;
  subject: string;
  grade: string;
  topic: string;
  masteryScore: number;
  lastDiagnosticScore: number | null;
  lowPerformanceStreak: number;
  nextReviewAt: string | null;
  requiresHumanSupport: boolean;
  recommendedTechnique: string;
  focusAreas: string[];
  plan: LearningPlanStep[];
  updatedAt: string;
}

export interface LearningQuestion {
  id: number;
  questionText: string;
  contentHtml: string | null;
  questionType:
    | "MULTIPLE_CHOICE"
    | "TRUE_FALSE"
    | "FILL_BLANK"
    | "NUMERIC"
    | "SHORT_ANSWER";
  options: string[] | null;
  hint: string | null;
  points: number;
  diagramUrl: string | null;
  diagramAlt: string | null;
  sourceTitle: string | null;
}

export interface LearningMistake extends LearningQuestion {
  subject: string;
  topic: string;
}

export interface LearningSession {
  session: { id: number; mode: LearningCoachMode; total: number };
  plan: LearningPlan;
  lesson: {
    objective: string;
    workedExample: string;
    modelAnswer: string;
    explanation: string;
    reflectionPrompt: string;
    diagramUrl: string | null;
    diagramAlt: string | null;
    sourceTitle: string | null;
  };
  questions: LearningQuestion[];
}

export interface LearningAnswerFeedback {
  isCorrect: boolean;
  feedback: string;
  answered: number;
  total: number;
  completed: boolean;
  score?: number;
  plan?: LearningPlan;
}

export interface LearningCoachReportCard {
  id: number;
  fileName: string;
  fileSize: number;
  createdAt: string;
  status?:
    "UPLOADED" | "AWAITING_CONFIRMATION" | "NEEDS_MANUAL_ENTRY" | "ANALYZED";
  extractedScores?: Array<{ subject: string; percentage: number }>;
  diagnosis?: {
    message: string;
    colorCodes: Array<{
      subject: string;
      percentage: number;
      color: "GREEN" | "YELLOW" | "RED";
    }>;
    learningTechniques: Record<string, string>;
  };
}

export type GuidedLessonStep = {
  step: number;
  type: "GREETING" | "EXPLANATION" | "ILLUSTRATION" | "QUESTION" | "FEEDBACK";
  text: string;
  voiceoverText: string;
  visualizationState?: string;
  questionOptions?: string[];
  correctAnswer?: string;
};

export interface GuidedLesson {
  id: string;
  subject: string;
  topic: string;
  gradeLevel: number;
  script: GuidedLessonStep[];
  visualizationType: "PERIODIC_TABLE" | "PUNNETT_SQUARE" | "CHROMOSOME_3D" | "TRIG_GRAPH" | "CIRCUIT_BUILDER" | "NONE";
  visualizationData: Record<string, unknown> | null;
  progress: { status: "IN_PROGRESS" | "COMPLETED"; score: number | null; completedAt: string | null };
}

export interface GuidedLessonTopic {
  subject: string;
  topic: string;
  priority: boolean;
}

export const learningCoachApi = {
  // Report-card analysis deliberately requires learner score confirmation.
  // The browser never sends the uploaded document contents to an AI provider.
  catalog: () =>
    api
      .get<LearningTopic[]>("/learning-coach/catalog")
      .then((response) => response.data),
  mistakes: () =>
    api
      .get<{ total: number; questions: LearningMistake[] }>("/learning-coach/mistakes")
      .then((response) => response.data),
  retryMistake: (input: { questionId: number; answer: string }) =>
    api
      .post<{ isCorrect: boolean; feedback: string }>("/learning-coach/mistakes/answers", input)
      .then((response) => response.data),
  plans: () =>
    api
      .get<LearningPlan[]>("/learning-coach/plans")
      .then((response) => response.data),
  start: (input: {
    subject: string;
    topic: string;
    mode?: LearningCoachMode;
  }) =>
    api
      .post<LearningSession>("/learning-coach/sessions", input)
      .then((response) => response.data),
  answer: (sessionId: number, input: { questionId: number; answer: string }) =>
    api
      .post<LearningAnswerFeedback>(
        `/learning-coach/sessions/${sessionId}/answers`,
        input,
      )
      .then((response) => response.data),
  reportCards: () =>
    api
      .get<LearningCoachReportCard[]>("/learning-coach/report-cards")
      .then((response) => response.data),
  reportCardPreview: (id: number) =>
    api
      .get<{ url: string }>(`/learning-coach/report-cards/${id}/preview`)
      .then((response) => response.data.url),
  uploadReportCard: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return api
      .post<LearningCoachReportCard>("/learning-coach/report-cards", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((response) => response.data);
  },
  confirmReportCard: (
    id: number,
    scores: Array<{ subject: string; percentage: number }>,
  ) =>
    api
      .post(`/learning-coach/report-cards/${id}/confirm`, { scores })
      .then(
        (response) =>
          response.data as {
            diagnosis: NonNullable<LearningCoachReportCard["diagnosis"]>;
            timetable: unknown[];
          },
      ),
  lessonTopics: (subject?: string) =>
    api
      .get<GuidedLessonTopic[]>("/learning-coach/lessons/topics", { params: subject ? { subject } : undefined })
      .then((response) => response.data),
  openLesson: (subject: string, topic: string) =>
    api
      .get<GuidedLesson>(`/learning-coach/lessons/${encodeURIComponent(subject)}/${encodeURIComponent(topic)}`)
      .then((response) => response.data),
  completeLesson: (id: string, answers?: string[]) =>
    api
      .post(`/learning-coach/lessons/${id}/complete`, { answers })
      .then((response) => response.data),
};
