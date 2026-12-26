import { BookOpen, Hand, Headphones, Library, Mic, PenLine, Puzzle, Shapes, type LucideIcon } from "lucide-react";
import type { Skill } from "../../../api/language-lab.api";

const LOOK: Record<Skill, [LucideIcon, string, string]> = {
  LISTENING: [Headphones, "bg-violet-100 text-violet-800", "bg-violet-600"],
  SPEAKING: [Mic, "bg-rose-100 text-rose-800", "bg-rose-600"],
  READING: [BookOpen, "bg-sky-100 text-sky-800", "bg-sky-600"],
  WRITING: [PenLine, "bg-amber-100 text-amber-900", "bg-amber-600"],
  VOCABULARY: [Shapes, "bg-emerald-100 text-emerald-800", "bg-emerald-600"],
  GRAMMAR: [Puzzle, "bg-indigo-100 text-indigo-800", "bg-indigo-600"],
  LITERATURE: [Library, "bg-fuchsia-100 text-fuchsia-800", "bg-fuchsia-600"],
  SIGNING: [Hand, "bg-teal-100 text-teal-800", "bg-teal-600"],
};
export const skillBar = (skill: Skill) => LOOK[skill][2];
export function SkillIcon({ skill, small }: { skill: Skill; small?: boolean }) {
  const [Icon, tint] = LOOK[skill];
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-lg ${small ? "h-7 w-7" : "h-10 w-10"} ${tint}`}><Icon size={small ? 15 : 19} strokeWidth={1.9} /></span>;
}
