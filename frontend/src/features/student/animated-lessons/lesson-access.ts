/** The genetics series in teaching order. General Science covers only part of it. */
const GENETICS = ["genetic-variation", "dna-and-rna", "mendels-first-law", "blood-groups", "sex-linkage", "mutations", "pedigree-charts", "uses-of-genetics"];
const BIOLOGY_ONLY = ["dna-and-rna", "sex-linkage", "pedigree-charts"];

/** The lessons that belong to this learner. In Grades 10 to 12 a lesson is for those who take its subject. */
export function lessonKeys(grade: number | null, subjects?: string[]): string[] {
  if (grade === 8) return ["the-cell", "circulatory-system", "menstrual-cycle"];
  const takes = (name: RegExp) => !subjects || subjects.some((subject) => name.test(subject));
  if (grade === 10 && takes(/music|dance/i)) return ["semiquavers-and-triplets"];
  if (grade === 11) return [...(takes(/biology/i) ? ["cycle-hormones"] : []), ...(takes(/chemistry/i) ? ["hydrocarbons"] : [])];
  if (grade === 12 && takes(/biology/i)) return [...GENETICS];
  if (grade === 12 && takes(/general science/i)) return GENETICS.filter((key) => !BIOLOGY_ONLY.includes(key));
  return [];
}
