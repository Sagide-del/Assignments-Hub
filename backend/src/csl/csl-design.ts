/**
 * The strands and sub-strands of KICD's Community Service Learning designs, with the page each one starts on.
 * Only names are kept here. The outcome wording comes from the approved curriculum records.
 */
export interface CslSubStrand { no: string; title: string; page: number }
export interface CslDesign { title: string; url: string; strands: { title: string; subStrands: CslSubStrand[] }[] }

const doc = (id: string) => `https://drive.google.com/file/d/${id}/preview`;
const strand = (title: string, ...rows: [string, string, number][]) => ({ title, subStrands: rows.map(([no, t, page]) => ({ no, title: t, page })) });

export const CSL_DESIGNS: Record<number, CslDesign> = {
  10: {
    title: "KICD Community Service Learning, Grade 10 (July 2025)", url: doc("15YaAz-FPWv2aa3MmfywqPs3DmFSh0SFD"),
    strands: [
      strand("Citizenship", ["1.1", "Concept of Community Service Learning", 14], ["1.2", "Community Needs", 16], ["1.3", "Leadership Development", 18], ["1.4", "Intercultural Competence", 20]),
      strand("Life Skills Education", ["2.1", "Self-Awareness in the Community", 24], ["2.2", "Conflict Resolution", 26], ["2.3", "Responsible Decision Making", 28]),
      strand("Action Research", ["3.1", "Introduction to Action Research", 31], ["3.2", "Problem Identification", 33], ["3.3", "Designing and Implementing an Intervention", 35]),
      strand("Social Entrepreneurship", ["4.1", "Introduction to Social Entrepreneurship", 39], ["4.2", "Opportunity Identification", 41], ["4.3", "Social Enterprise Planning", 43], ["4.4", "Resource Mobilisation", 45]),
    ],
  },
  11: {
    title: "KICD Community Service Learning, Grade 11 (October 2025)", url: doc("1bLrkKq-wn2csEEaCcDnvYmEtamU6rWlb"),
    strands: [
      strand("Citizenship", ["1.1", "Civic Dialogue", 11], ["1.2", "Advocacy in the School Community", 13], ["1.3", "Leadership Development", 15], ["1.4", "Intercultural Competence", 17]),
      strand("Life Skills Education", ["2.1", "Nurturing Empathy", 20], ["2.2", "Negotiation Skills", 22], ["2.3", "Building Consensus", 24]),
      strand("Action Research", ["3.1", "Problem Identification Process", 27], ["3.2", "Implementation and Reflection", 29]),
      strand("Social Entrepreneurship", ["4.1", "Social Enterprise Development", 32], ["4.2", "Social Enterprise Promotion", 34], ["4.3", "Social Enterprise Management", 36]),
    ],
  },
  12: {
    title: "KICD Community Service Learning, Grade 12 (March 2026)", url: doc("1V0UL6mPGkAI8GhwVyaphU0uEbnK6vm8n"),
    strands: [
      strand("Citizenship", ["1.1", "Advocacy in the Community", 11], ["1.2", "Leadership Development", 13]),
      strand("Life Skills Education", ["2.1", "Building Resilience", 17], ["2.2", "Support Systems", 19], ["2.3", "Making Important Choices", 21]),
      strand("Action Research", ["3.1", "Problem Validation", 24], ["3.2", "Implementation and Reflection", 26]),
      strand("Social Entrepreneurship", ["4.1", "Social Enterprise Evaluation", 29], ["4.2", "Social Enterprise Innovation", 31], ["4.3", "Social Enterprise Exhibition", 33]),
    ],
  },
};

export type StepKey = "problem" | "evidence" | "partners" | "solution" | "plan" | "action" | "reflection";
export interface CslStep { key: StepKey; part: "PLAN" | "REPORT"; subStrand: string; title: string; help: string }
const step = (key: StepKey, part: CslStep["part"], subStrand: string, title: string, help: string): CslStep => ({ key, part, subStrand, title, help });

/** The project follows the Action Research strand. The guidance is ours; the sub-strand shows what each step practises. */
export const CSL_STEPS: Record<number, CslStep[]> = {
  10: [
    step("problem", "PLAN", "3.2", "The problem", "Name one problem in your school or community. Say who it affects, and why you chose it."),
    step("evidence", "PLAN", "3.2", "What you found out", "Say how you checked: what you counted, observed or asked, and the numbers or answers you got."),
    step("partners", "PLAN", "1.2", "Who will help", "List the people and places you will work with, what each will do, and who gives permission."),
    step("solution", "PLAN", "3.3", "Your solution", "Describe what you will do. Say why it fits the time, people and money you have."),
    step("plan", "PLAN", "3.3", "Your work plan", "List the tasks in order, with dates, who does each one, what you need and how you will stay safe."),
    step("action", "REPORT", "3.3", "What you did", "Say what happened, what you recorded along the way, and what you changed."),
    step("reflection", "REPORT", "3.3", "Your reflection", "Say what got better, what did not, what you learned and what should happen next."),
  ],
  11: [
    step("problem", "PLAN", "3.1", "The problem", "Name one problem in your community. Say who it affects, and why you chose it."),
    step("evidence", "PLAN", "3.1", "Your evidence", "Give the facts that show the problem is real: what you counted, observed or asked, and the results."),
    step("partners", "PLAN", "1.1", "Who you spoke with", "List the people you discussed the problem with, what they said, what they will do, and who gives permission."),
    step("solution", "PLAN", "3.2", "Your solution", "Describe what you will do and how it answers your evidence."),
    step("plan", "PLAN", "3.2", "Your work plan", "List the tasks in order, with dates, who does each one, what you need and how you will stay safe."),
    step("action", "REPORT", "3.2", "What you did", "Say what happened, what you recorded along the way, and what you changed."),
    step("reflection", "REPORT", "3.2", "The effect", "Compare before and after. Say what got better, what did not, and what you learned."),
  ],
  12: [
    step("evidence", "PLAN", "3.1", "Checking the problem again", "Look back at the problem you worked on. Say what is still true, what has changed and how you checked."),
    step("problem", "PLAN", "3.1", "The problem, restated", "Write the problem again in the light of what you found."),
    step("partners", "PLAN", "3.1", "Feedback from others", "List who you showed your problem statement to, what they said, and who gives permission."),
    step("solution", "PLAN", "3.2", "Your new solution", "Describe what you will do this time, and how it is different from before."),
    step("plan", "PLAN", "3.2", "Your work plan", "List the tasks in order, with dates, who does each one, what you need and how you will stay safe."),
    step("action", "REPORT", "3.2", "What you did", "Say what happened, what you recorded along the way, and what you changed."),
    step("reflection", "REPORT", "3.2", "The effect", "Compare before and after, and with your first try. Say what you learned and what should happen next."),
  ],
};

export const gradeNumber = (grade?: string | null) => Number(/^Grade (10|11|12)$/.exec(grade ?? "")?.[1] ?? 0);
export const cslSubStrands = (grade: number) => CSL_DESIGNS[grade]?.strands.flatMap((s) => s.subStrands.map((x) => ({ ...x, strand: s.title }))) ?? [];
/** Reads "1.4" from "1.4 Intercultural competence", or falls back to the letters of the name. */
export const cslName = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z]/g, "");
