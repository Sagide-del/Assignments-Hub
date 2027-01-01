// Shared wording for the report. Rules are dated because the Ministry has changed them before.
export const CLUSTERS = [
  { name: "C1", was: "former national", choices: 3 },
  { name: "C2", was: "former extra-county", choices: 2 },
  { name: "C3", was: "former county", choices: 2 },
  { name: "C4", was: "former sub-county", choices: 1 },
] as const;
export const SCHOOL_SLOTS = CLUSTERS.flatMap((c) => Array.from({ length: c.choices }, () => ({ cluster: c.name, was: c.was })));
export const NEXT_STEPS = [
  "Talk to one person who does a job on my list. Ask what they studied.",
  "Ask my subject teacher what Grade 10 work in this subject looks like.",
  "Try one real task: a project, club, farm, workshop, lab or performance.",
  "Talk through this report with my parent or guardian.",
  "Check my codes and schools on the Ministry selection portal.",
  "Look up the current entry subjects for my career with KUCCPS or the college.",
];
export const SCHOOL_QUESTIONS = [
  "Do you teach this exact combination, by code?",
  "Is there a teacher and a lab, workshop or studio for each subject?",
  "How many learners do you take for it?",
  "What are the full yearly costs, day and boarding?",
  "What support is there if a subject becomes hard?",
];
export const FIT_LABEL: Record<string, string> = { BEST: "Best fit", GREAT: "Great fit", GOOD: "Some fit", LOW: "Low fit" };
export const BAND_LABEL: Record<string, string> = { EXCEEDING: "Exceeding expectation", MEETING: "Meeting expectation", APPROACHING: "Approaching expectation", BELOW: "Below expectation" };
