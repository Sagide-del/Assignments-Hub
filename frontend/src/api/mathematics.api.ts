import { api } from "./axios";
import type { RegistryPage } from "./curriculum-registry.api";
export type MathematicsSelection = "CORE_MATHEMATICS" | "ESSENTIAL_MATHEMATICS" | "PENDING_SELECTION";
export const mathematicsLabel: Record<MathematicsSelection, string> = {
  CORE_MATHEMATICS: "Core Mathematics",
  ESSENTIAL_MATHEMATICS: "Essential Mathematics",
  PENDING_SELECTION: "Not chosen",
};
export interface MyMathematics {
  required: boolean;
  selection: MathematicsSelection;
  set_by_school: boolean;
  /** Independent learners choose; school learners are recorded by their school. */
  can_choose: boolean;
  version: number;
  options: MathematicsSelection[];
}
export type MathematicsIssue = "UNRESOLVED" | "STEM_WITH_ESSENTIAL" | "NOT_CONFIRMED" | "NONE";
export interface MathematicsRow {
  student_id: number;
  name: string;
  admission_number: string | null;
  school: string;
  grade: string;
  pathway: string | null;
  selection: MathematicsSelection;
  version: number;
  issue: MathematicsIssue;
}
export interface MathematicsReport extends RegistryPage<MathematicsRow> {
  summary: { selection: MathematicsSelection; issue: MathematicsIssue; learners: number }[];
  assignments: { form: "CORE" | "ESSENTIAL" | "UNSPECIFIED"; assignments: number }[];
}
export const mathematicsApi = {
  mine: () => api.get<MyMathematics>("/student/mathematics").then((r) => r.data),
  choose: (selection: MathematicsSelection, expectedVersion: number) =>
    api.post<MyMathematics>("/student/mathematics", { selection, expectedVersion }).then((r) => r.data),
  report: (params: { page: number; issue?: string; search?: string }) =>
    api.get<MathematicsReport>("/mathematics/reconciliation", { params }).then((r) => r.data),
  correct: (id: number, body: { selection: MathematicsSelection; expectedVersion: number; reason: string }) =>
    api.post(`/mathematics/learners/${id}`, body).then((r) => r.data),
  correctMany: (body: {
    selection: MathematicsSelection;
    reason: string;
    learners: { student_id: number; expectedVersion: number }[];
  }) =>
    api
      .post<{ updated: number[]; skipped: { student_id: number; reason: string }[] }>("/mathematics/bulk", body)
      .then((r) => r.data),
};
