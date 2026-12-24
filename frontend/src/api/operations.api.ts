import { api } from "./axios";
export interface PlatformTotals {
  users: number; active_learners: number; schools: number; independent_learners: number; teachers: number; trainees: number;
  school_subscriptions: number; teacher_subscriptions: number; learner_subscriptions: number;
  outcomes: number; approved_outcomes: number; questions: number; questions_waiting: number; documents: number; documents_waiting: number;
  published: number; scheduled: number; ai_month_usd: number; ai_held_usd: number;
  confirmed: Record<string, { amountKES: number; count: number }>;
}
export interface AiProviderStatus {
  provider: string; model: string; key_present: boolean; prices: { input: number; output: number; confirmed: boolean };
  switches: { name: string; label: string; on: boolean }[]; ready: boolean; missing: string[];
}
export const operationsApi = {
  overview: () => api.get<PlatformTotals>("/platform/operations/overview").then((r) => r.data),
  aiStatus: () => api.get<AiProviderStatus>("/platform/operations/ai-status").then((r) => r.data),
};
