import type { Answers, Question } from "../../../api/language-lab.api";

export const directionOf = (tag?: string | null) => (/^(ar|he|fa|ur)\b/.test(tag ?? "") ? "rtl" : "ltr");
/** Letters that many school keyboards do not have. */
export const lettersFor = (tag?: string | null): string[] => {
  const language = (tag ?? "").split("-")[0];
  return language === "fr" ? [..."éèêëàâçîïôùûœ"] : language === "de" ? [..."äöüßÄÖÜ"] : [];
};

export function isAnswered(q: Question, value: unknown): boolean {
  const v = value as any;
  switch (q.type) {
    case "CHOICE": return v !== undefined;
    case "GAP": return !!v?.trim();
    case "ORDER": return v?.length === q.parts!.length;
    case "MATCH": return !!v && !v.some((x: unknown) => !x);
    case "WRITE": return !!v?.text?.trim();
    default: return v?.done === true;
  }
}
/** The first question still to answer, or null. The server checks the same thing before it accepts work. */
export function firstUnanswered(items: Question[], answers: Answers): number | null {
  const at = items.findIndex((q) => !isAnswered(q, answers[q.id]));
  return at < 0 ? null : at;
}
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Takes parts still to be placed out of a list that may hold the same word twice. */
export function remaining(parts: string[], used: string[]): string[] {
  const left = [...parts];
  for (const u of used) { const i = left.indexOf(u); if (i >= 0) left.splice(i, 1); }
  return left;
}
