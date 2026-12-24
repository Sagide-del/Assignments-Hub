import { BadRequestException } from "@nestjs/common";
import { WorkspaceProfile } from "@prisma/client";
import { subjectKey } from "../student/student-scope.policy";
import { CurriculumCoverageError } from "./alignment.service";
import { CAPABILITIES } from "./capabilities";

/**
 * Where a reviewed resource can appear. These are places that already exist in the workspaces.
 * A destination never opens anything by itself: profile, school, grade, subject, subscription
 * and dates are checked first, every time.
 */
export type Workspace = "LEARNER" | "TEACHER" | "TRAINEE";
export interface Component { key: string; workspace: Workspace; label: string; route: string; types: string[] }
const PROFILES: Record<Workspace, WorkspaceProfile[]> = { LEARNER: ["LS", "LI"], TEACHER: ["TS", "TI"], TRAINEE: ["DT"] };
const place = (workspace: Workspace, name: string, label: string, route: string, ...types: string[]): Component =>
  ({ key: `${workspace.toLowerCase()}.${name}`, workspace, label, route, types });

/** The first component that takes a type is its usual place. */
export const COMPONENTS: readonly Component[] = [
  place("LEARNER", "study-hub", "My Study Hub", "/student/study-hub/library", "LEARNER_NOTES", "REVISION_LOOPS", "PRACTICAL_ACTIVITY"),
  place("LEARNER", "assignments", "My Assignments", "/student/my-assignments", "PRACTICE_QUESTIONS", "ASSIGNMENTS", "REVISION_LOOPS", "PRACTICAL_ACTIVITY"),
  place("LEARNER", "mock-test", "KJSEA Mock Test", "/student/kjsea-mock-test", "PRACTICE_QUESTIONS", "REVISION_LOOPS"),
  place("LEARNER", "coach", "Learning Coach", "/student/learning-coach", "LEARNER_NOTES", "REVISION_LOOPS", "PRACTICE_QUESTIONS"),
  place("LEARNER", "labs", "STEM Labs", "/student/labs", "LABORATORY_ACTIVITY", "PRACTICAL_ACTIVITY"),
  place("LEARNER", "skills", "Learn a Skill", "/student/learn-skills", "PRACTICAL_ACTIVITY", "LEARNER_NOTES"),
  place("LEARNER", "pathway", "My Pathway", "/student/my-pathway", "LEARNER_NOTES"),
  place("LEARNER", "csl", "CSL Journey", "/student/csl", "PRACTICAL_ACTIVITY", "LEARNER_NOTES"),
  place("TEACHER", "resources", "Teaching resources", "/teacher/curriculum", "TEACHING_NOTES", "WORKSHEETS", "LEARNER_NOTES", "REVISION_LOOPS"),
  place("TEACHER", "planner", "Teaching planner", "/teacher/productivity", "SCHEMES_OF_WORK", "LESSON_PLANS"),
  place("TEACHER", "assessment", "Assessment", "/teacher/curriculum", "EXAMINATIONS", "MARKING_GUIDES", "ASSESSMENT_RUBRICS", "PRACTICE_QUESTIONS", "ASSIGNMENTS"),
  place("TEACHER", "practicals", "Practical and laboratory activities", "/teacher/curriculum", "LABORATORY_ACTIVITY", "PRACTICAL_ACTIVITY"),
  place("TEACHER", "csl", "Community service learning", "/teacher/csl", "ASSESSMENT_RUBRICS", "PRACTICAL_ACTIVITY"),
  place("TRAINEE", "study", "Study Hub", "/trainee", "STUDY_GUIDES"),
  place("TRAINEE", "assessment", "Assessment", "/trainee", "SELF_ASSESSMENTS", "MOCK_EXAMINATIONS"),
  place("TRAINEE", "teaching-practice", "Teaching practice", "/trainee", "SAMPLE_LESSON_PLANS", "OBSERVATION_TEMPLATES"),
  place("TRAINEE", "microteaching", "Microteaching", "/trainee", "MICROTEACHING"),
  place("TRAINEE", "methodology", "Subject methodology", "/trainee", "PEDAGOGY_CASE_STUDIES", "SAMPLE_LESSON_PLANS", "STUDY_GUIDES"),
  place("TRAINEE", "resources", "Teaching resources", "/trainee", "TEACHING_AIDS"),
  place("TRAINEE", "research", "Research and projects", "/trainee", "RESEARCH_GUIDES"),
  place("TRAINEE", "portfolio", "My portfolio", "/trainee", "PORTFOLIO_TEMPLATES", "REFLECTION_JOURNALS"),
];

export interface LabPlace { key: string; label: string; grades: [number, number]; subjects: string[] }
const lab = (key: string, from: number, to: number, ...subjects: string[]): LabPlace =>
  ({ key, label: CAPABILITIES.find((c) => c.key === `lab.${key}`)!.label, grades: [from, to], subjects });
/** The 13 labs. `subjects` are suggestions for the administrator; the grades decide which learners have the lab. */
export const LABS: readonly LabPlace[] = [
  lab("play", 1, 3, "Environmental Activities", "Creative Activities", "Mathematics", "English"),
  lab("explorer", 4, 6, "Science and Technology", "Mathematics", "Agriculture", "Creative Arts", "Social Studies"),
  lab("junior-science", 7, 9, "Integrated Science"),
  lab("pure", 10, 12, "Biology", "Chemistry", "Physics"),
  lab("technical", 10, 12, "Computer Studies", "Electricity", "Aviation", "Building Construction", "Metalwork", "Woodwork", "Power Mechanics", "Media Technology"),
  lab("applied", 10, 12, "Agriculture", "Home Science", "General Science", "Marine & Fisheries Technology"),
  lab("music", 10, 12, "Music and Dance"),
  lab("visual", 10, 12, "Fine Arts", "Theatre and Film"),
  lab("sports", 10, 12, "Sports and Recreation", "Physical Education"),
  lab("humanities", 10, 12, "Geography", "History and Citizenship", "Christian Religious Education", "Islamic Religious Education", "Hindu Religious Education", "Business Studies"),
  lab("languages", 10, 12, "English", "Kiswahili", "Literature in English", "Fasihi ya Kiswahili", "French", "German", "Arabic", "Mandarin", "Indigenous Languages"),
  lab("culinary", 10, 12, "Home Science"),
  lab("trades", 10, 12, "Building Construction", "Electricity", "Metalwork", "Woodwork", "Power Mechanics", "Media Technology"),
];
/** The lab of a learner's lab page. Junior learners have the plain page. */
export const labOfRoute = (route: string) => (route === "/student/labs" ? "junior-science" : route.split("/").pop()!);
export const toolsOf = (key: string) => CAPABILITIES.filter((c) => c.lab === key).map(({ key: tool, label, does, status, subjects, route }) => ({ key: tool, label, does, available: status !== "PLANNED", subjects, route }));

export interface Destination { component: string; lab: string | null; tool: string | null }
export const profilesOf = (key: string) => PROFILES[COMPONENTS.find((c) => c.key === key)!.workspace];
/** Every place that takes this type for this audience, the usual one first. */
export const placesFor = (type: string, profile: WorkspaceProfile) => COMPONENTS.filter((c) => c.types.includes(type) && PROFILES[c.workspace].includes(profile));

/** Checks a requested place, or picks the usual one. It refuses a lab or tool the application does not have. */
export function destination(q: { component?: string; lab?: string; tool?: string }, type: string, profile: WorkspaceProfile, level: string, subject: string): Destination {
  const fail = (why: string): never => { throw new BadRequestException(why); };
  const places = placesFor(type, profile);
  if (!places.length) throw new CurriculumCoverageError("RESOURCE_TYPE_NOT_AVAILABLE", [type]);
  const component = q.component ? places.find((c) => c.key === q.component) : places.find((c) => c.types[0] === type) ?? places[0];
  if (!component) return fail("This content type is not shown in that part of this audience's workspace.");
  if (component.key !== "learner.labs") {
    // A teacher's copy may still name the lab its learners will use.
    if (component.key !== "teacher.practicals" && (q.lab || q.tool)) fail("Only practical and laboratory activities belong to a lab.");
    if (!q.lab) return { component: component.key, lab: null, tool: null };
  }
  const grade = Number(/^G(\d+)$/.exec(level)?.[1]);
  const open = LABS.filter((l) => grade >= l.grades[0] && grade <= l.grades[1]);
  // One lab for the grade, or only one that lists the subject, needs no choice.
  const fits = open.length > 1 ? open.filter((l) => l.subjects.some((s) => subjectKey(s) === subjectKey(subject))) : open;
  const place = q.lab ? LABS.find((l) => l.key === q.lab) : fits.length === 1 ? fits[0] : undefined;
  if (!place) return fail(q.lab ? "There is no such lab." : "Choose the lab this activity belongs to.");
  if (!open.includes(place)) fail(`${place.label} is not for this grade.`);
  if (!q.tool) return { component: component.key, lab: place.key, tool: null };
  const tool = toolsOf(place.key).find((t) => t.key === q.tool);
  if (!tool) return fail(`${place.label} has no such tool.`);
  if (!tool.available) fail(`${tool.label} is not built yet. Publish the activity without a tool, or wait for it.`);
  if (tool.subjects && !tool.subjects.some((s) => subjectKey(s) === subjectKey(subject))) fail(`${tool.label} is not for ${subject}.`);
  return { component: component.key, lab: place.key, tool: tool.key };
}

/** The place an administrator names, else the one the resource was written for, else the usual one. */
export function choosePlace(asked: { component?: string; lab?: string; tool?: string }, intended: Destination | undefined, type: string, profile: WorkspaceProfile, level: string, subject: string) {
  if (asked.component || asked.lab || asked.tool || !intended) return destination(asked, type, profile, level, subject);
  const places = placesFor(type, profile), same = places.some((c) => c.key === intended.component);
  const inLab = same || ["learner.labs", "teacher.practicals"].includes((places.find((c) => c.types[0] === type) ?? places[0])?.key ?? "");
  return destination({ component: same ? intended.component : undefined, ...(inLab ? { lab: intended.lab ?? undefined, tool: intended.tool ?? undefined } : {}) }, type, profile, level, subject);
}
