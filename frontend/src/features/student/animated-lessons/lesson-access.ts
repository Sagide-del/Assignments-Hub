/** The lessons that belong to this learner. In Grade 10 the lesson is for those who take Music and Dance. */
export function lessonKeys(grade: number | null, subjects?: string[]): string[] {
  if (grade === 8) return ["the-cell", "circulatory-system", "menstrual-cycle"];
  if (grade === 10 && (!subjects || subjects.some((subject) => /music|dance/i.test(subject)))) return ["semiquavers-and-triplets"];
  return [];
}
