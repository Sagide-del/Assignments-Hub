import { Role, WorkspaceProfile } from "@prisma/client";

/**
 * Customer profile, worked out from the account rather than stored, so it can
 * never disagree with it. Administrators have none.
 */
export function workspaceProfile(user: {
  role: Role | string; isIndependentTeacher?: boolean; schoolCode: string;
}): WorkspaceProfile | null {
  switch (user.role) {
    case Role.STUDENT: return user.schoolCode === "INDEPENDENT" ? "LI" : "LS";
    case Role.TEACHER: return user.isIndependentTeacher ? "TI" : "TS";
    case Role.TEACHER_TRAINEE: return "DT";
    default: return null;
  }
}
export const PROFILE_LABELS: Record<WorkspaceProfile, string> = {
  LS: "School-linked learner",
  LI: "Independent learner",
  TS: "School-linked teacher",
  TI: "Independent teacher",
  DT: "Diploma teacher trainee",
};
