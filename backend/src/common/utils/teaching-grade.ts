/** A teacher's grade is stored as a number. The two pre-primary years come before Grade 1, so they are -1 and 0. */
export const TEACHING_GRADES = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export const teachingGradeName = (grade: number) => (grade === -1 ? "PP1" : grade === 0 ? "PP2" : `Grade ${grade}`);
export const teachingLevel = (grade: number) => (grade < 1 ? teachingGradeName(grade) : `G${grade}`);
/** Reads "PP1", "Grade 8" or "8 East". "PP1" is never taken for Grade 1. */
export function teachingGrade(name: string): number {
  const early = /^\s*PP\s*([12])\b/i.exec(name);
  return early ? Number(early[1]) - 2 : Number(name.replace(/\D/g, ""));
}
