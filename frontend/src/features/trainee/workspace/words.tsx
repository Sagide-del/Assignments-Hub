import type { ReactNode } from "react";
import type { Speciality, Stage } from "../../../api/trainee-topic.api";

export const SPECIALITY: Record<Speciality, { name: string; short: string; who: string; colour: string; tint: string; tools: ToolKey[] }> = {
  PRE_PRIMARY: { name: "Pre-Primary Education", short: "Pre-Primary", who: "ECDE. You will teach PP1 and PP2.", colour: "#A64B0A", tint: "#FBF1E8", tools: ["decisions", "clinic", "maps", "explain", "audio", "worksheets", "microteaching"] },
  PRIMARY: { name: "Primary Education", short: "Primary", who: "PTE. You will teach Grade 1 to 6.", colour: "#1D5FA6", tint: "#ECF3FA", tools: ["clinic", "decisions", "worksheets", "explain", "maps", "audio", "microteaching"] },
  SNE: { name: "Special Needs Education", short: "SNE", who: "You will teach learners with disabilities, in special or inclusive schools.", colour: "#0B6B5D", tint: "#E9F4F1", tools: ["braille", "tactile", "decisions", "clinic", "maps", "explain", "audio", "worksheets"] },
  TVET: { name: "TVET Trainer", short: "TVET", who: "You will train adults and young people in a trade or technical skill.", colour: "#8C2F4B", tint: "#FAEEF1", tools: ["microteaching", "decisions", "clinic", "worksheets", "explain", "maps", "audio"] },
};
export const STAGES: { key: Stage; slug: string; name: string; what: string }[] = [
  { key: "UNDERSTAND", slug: "understand", name: "Understand", what: "The ideas, step by step" }, { key: "SEE", slug: "see", name: "See it", what: "A classroom and a map" }, { key: "APPLY", slug: "apply", name: "Apply", what: "Decide for a real class" },
  { key: "PREPARE", slug: "prepare", name: "Prepare", what: "Write, practise and test" }, { key: "MASTER", slug: "master", name: "Master", what: "Recall, and review later" },
];
export const nextStage = (done: Stage[]) => STAGES.find((s) => !done.includes(s.key)) ?? STAGES[4];
export const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
export const isDue = (s: string | null) => !!s && new Date(s) <= new Date();

/** Five steps, in order. A filled step was really finished. */
export function StageTrack({ done, colour, className = "" }: { done: Stage[]; colour: string; className?: string }) {
  return <span role="img" aria-label={`${done.length} of 5 stages done`} className={`inline-flex gap-1 ${className}`}>{STAGES.map((s) => <i key={s.key} className="h-1.5 w-5 rounded-full" style={{ background: done.includes(s.key) ? colour : "#DCE2E8" }} />)}</span>;
}

export type ToolKey = "explain" | "braille" | "tactile" | "decisions" | "clinic" | "audio" | "maps" | "worksheets" | "microteaching";
const dot = (x: number, y: number, on: boolean, r = 6) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={on ? "currentColor" : "#fff"} stroke={on ? "none" : "#B9C3CD"} strokeWidth="1.5" />;
const line = (x: number, y: number, w: number, c = "#C9D2DA") => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="4" rx="2" fill={c} />;
/** Small drawings of what each tool really looks like inside. */
const ART: Record<ToolKey, ReactNode> = {
  braille: <>{[[30, [1, 1, 1, 0, 0, 0]], [72, [1, 0, 0, 0, 1, 0]], [114, [1, 0, 0, 1, 1, 0]]].map(([x, d]) => (d as number[]).map((on, i) => dot((x as number) + (i > 2 ? 18 : 0), 24 + (i % 3) * 18, !!on)))}</>,
  tactile: <><path d="M36 66 76 20l44 46Z" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="1 9" strokeLinecap="round" /><path d="M76 20v46" stroke="#101820" strokeWidth="3" strokeDasharray="7 5" />{dot(132, 30, true, 4)}{dot(132, 42, true, 4)}{dot(142, 30, true, 4)}</>,
  decisions: <><rect x="52" y="12" width="56" height="5" rx="2" fill="#101820" />{[30, 66, 102].map((x) => [30, 54].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="28" height="13" rx="3" fill={x === 66 && y === 54 ? "currentColor" : "#DCE2E8"} />))}<path d="m73 60 4 4 8-8" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /></>,
  clinic: <><rect x="34" y="10" width="92" height="66" rx="4" fill="#fff" stroke="#C9D2DA" />{line(44, 22, 70, "currentColor")}{line(44, 34, 58, "currentColor")}{line(44, 46, 66)}{line(44, 58, 34)}<path d="M118 50v18m-9-9h18" stroke="#101820" strokeWidth="3" strokeLinecap="round" /></>,
  maps: <><path d="M44 24C70 24 62 43 80 43M44 62C70 62 62 43 80 43M80 43c18 0 12-22 36-22M80 43c18 0 12 21 36 21" fill="none" stroke="#B9C3CD" strokeWidth="2" />{[[36, 24], [36, 62], [124, 21], [124, 64]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 14} y={y - 7} width="28" height="14" rx="3" fill="#DCE2E8" />)}<rect x="62" y="34" width="36" height="18" rx="4" fill="currentColor" /></>,
  explain: <>{[0, 1, 2].map((i) => <g key={i}><circle cx="44" cy={22 + i * 22} r="7" fill={i < 2 ? "currentColor" : "#DCE2E8"} />{line(60, 20 + i * 22, [58, 44, 52][i])}</g>)}<path d="M44 30v6m0 16v6" stroke="#B9C3CD" strokeWidth="2" /></>,
  audio: <>{[10, 22, 38, 50, 30, 44, 20, 34, 14, 26, 10].map((h, i) => <rect key={i} x={36 + i * 8.4} y={43 - h / 2} width="4" height={h} rx="2" fill={i < 6 ? "currentColor" : "#C9D2DA"} />)}</>,
  worksheets: <><rect x="44" y="10" width="72" height="66" rx="3" fill="#fff" stroke="#C9D2DA" />{[24, 42, 60].map((y, i) => <g key={y}><rect x="52" y={y - 5} width="10" height="10" rx="2" fill={i < 2 ? "currentColor" : "#DCE2E8"} />{line(68, y - 2, [38, 30, 36][i])}</g>)}</>,
  microteaching: <><circle cx="80" cy="44" r="27" fill="none" stroke="#DCE2E8" strokeWidth="7" /><path d="M80 17a27 27 0 0 1 25 37" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" /><path d="M80 30v15l9 6" fill="none" stroke="#101820" strokeWidth="3" strokeLinecap="round" /></>,
};
export const ToolArt = ({ tool, colour }: { tool: ToolKey; colour: string }) => <svg viewBox="0 0 160 86" className="h-20 w-full" style={{ color: colour }} aria-hidden="true">{ART[tool]}</svg>;
export const TOOLS: Record<ToolKey, { name: string; line: string; to: string; stage?: Stage; count?: "cases" | "clinic" | "exercises" | "ideas" }> = {
  explain: { name: "Concept Explorer", line: "Hard ideas in small steps, with an example and the usual mix-up.", to: "/trainee/tools/explain", stage: "UNDERSTAND", count: "ideas" },
  braille: { name: "Braille Studio", line: "Learn the cells, read words, and write them with six dots.", to: "/trainee/braille" },
  tactile: { name: "Tactile Graphics Lab", line: "Design a raised diagram, check it, and test it by touch.", to: "/trainee/tactile" },
  decisions: { name: "Classroom Decisions", line: "Choose what to do for a learner, and see what each choice changes.", to: "/trainee/tools/decisions", stage: "APPLY", count: "cases" },
  clinic: { name: "Exam Answer Clinic", line: "Write an answer, find what is missing, and write it again.", to: "/trainee/tools/clinic", stage: "PREPARE", count: "clinic" },
  audio: { name: "Audio Revision", line: "Listen to a topic in your phone's voice, with the words on screen.", to: "/trainee/tools/audio", stage: "UNDERSTAND" },
  maps: { name: "Revision Maps", line: "Follow the line from what you see to what you can do.", to: "/trainee/tools/maps", stage: "SEE" },
  worksheets: { name: "Revision Worksheets", line: "Easy to hard, with the working shown one step at a time.", to: "/trainee/tools/worksheets", stage: "PREPARE", count: "exercises" },
  microteaching: { name: "Microteaching Studio", line: "Plan one skill, time yourself, and record what you will change.", to: "/trainee/studio" },
};
export const stagePath = (id: number, stage: Stage, part?: string) => `/trainee/topics/${id}?stage=${STAGES.find((s) => s.key === stage)!.slug}${part ? `&open=${part}` : ""}`;
