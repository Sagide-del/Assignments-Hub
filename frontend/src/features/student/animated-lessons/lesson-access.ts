/** The genetics series in teaching order. General Science covers only part of it. */
const GENETICS = ["genetic-variation", "dna-and-rna", "mendels-first-law", "blood-groups", "sex-linkage", "mutations", "pedigree-charts", "uses-of-genetics"];
const BIOLOGY_ONLY = ["dna-and-rna", "sex-linkage", "pedigree-charts"];

/** Grade 10 Biology, strand 1.0, in the order of the curriculum design. */
const BIOLOGY_10 = ["what-is-biology", "collecting-specimens", "cell-structure", "chemicals-of-life"];

/** Organic chemistry in teaching order. Fractional distillation is in the Chemistry design only. */
const ORGANIC_11 = ["hydrocarbons", "crude-oil", "isomers", "making-hydrocarbons", "hydrocarbon-reactions"];
const ORGANIC_12 = ["alkanols", "alkanoic-acids", "soaps-and-detergents", "polymers"];

/** The lessons that belong to this learner. In Grades 10 to 12 a lesson is for those who take its subject. */
export function lessonKeys(grade: number | null, subjects?: string[]): string[] {
  if (grade === 8) return ["the-cell", "circulatory-system", "menstrual-cycle"];
  const takes = (name: RegExp) => !subjects || subjects.some((subject) => name.test(subject));
  const biology = takes(/biology/i), chemistry = takes(/chemistry/i), general = takes(/general science/i);
  if (grade === 10) return [...(biology ? BIOLOGY_10 : []), ...(takes(/music|dance/i) ? ["semiquavers-and-triplets"] : [])];
  if (grade === 11) return [...(biology ? ["cycle-hormones"] : []), ...(chemistry ? ORGANIC_11 : general ? ORGANIC_11.filter((key) => key !== "crude-oil") : [])];
  if (grade === 12) return [...(biology ? GENETICS : general ? GENETICS.filter((key) => !BIOLOGY_ONLY.includes(key)) : []), ...(chemistry || general ? ORGANIC_12 : [])];
  return [];
}
