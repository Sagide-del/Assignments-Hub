import type { FullContent, FullQuestion } from "../../api/language-lab.api";

/** The editor keeps every question as plain text, one line for each choice, answer, part or pair. */
export interface DraftQuestion { type: FullQuestion["type"]; prompt: string; hint: string; lines: string; explanation: string; words: string; include: string; model: string; extra: Partial<FullQuestion> }
export const TYPE_HELP: Record<FullQuestion["type"], [string, string]> = {
  CHOICE: ["Multiple choice", "One choice on each line. Start the correct one with *"],
  GAP: ["Short answer", "One accepted answer on each line"],
  ORDER: ["Put in order", "One part on each line, in the correct order"],
  MATCH: ["Match", "One pair on each line, like: cat = paka"],
  WRITE: ["Writing (marked for length, words used and sentences)", "Checklist: one line for each thing to check"],
  SPEAK: ["Speaking (not scored)", "Checklist: one line for each thing to check"],
  SIGN: ["Signing (not scored)", "Checklist: one line for each thing to check"],
};
export const blankQuestion = (type: FullQuestion["type"] = "CHOICE"): DraftQuestion => ({ type, prompt: "", hint: "", lines: "", explanation: "", words: "", include: "", model: "", extra: {} });
const list = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);

export function toDraft(q: FullQuestion): DraftQuestion {
  const lines = q.type === "CHOICE" ? q.options!.map((o, i) => (i === q.answer ? `* ${o}` : o)) : q.type === "GAP" ? q.accepted! : q.type === "ORDER" ? q.parts! : q.type === "MATCH" ? q.pairs!.map((p) => p.join(" = ")) : q.checklist!;
  return { type: q.type, prompt: q.prompt, hint: q.hint ?? "", lines: lines.join("\n"), explanation: q.explanation ?? "", words: q.words ? String(q.words) : "", include: (q.include ?? []).join("\n"), model: q.model ?? "", extra: { also: q.also, lines: q.lines } };
}
export function fromDraft(d: DraftQuestion, index: number): FullQuestion {
  const lines = list(d.lines), base = { id: `q${index + 1}`, type: d.type, prompt: d.prompt.trim(), ...(d.hint.trim() ? { hint: d.hint.trim() } : {}) };
  const marked = { ...base, explanation: d.explanation.trim() };
  switch (d.type) {
    case "CHOICE": return { ...marked, options: lines.map((l) => l.replace(/^\*\s*/, "")), answer: lines.filter((l) => l.startsWith("*")).length === 1 ? lines.findIndex((l) => l.startsWith("*")) : -1 };
    case "GAP": return { ...marked, accepted: lines };
    // Other correct orders are kept only while the parts stay the same.
    case "ORDER": return { ...marked, parts: lines, ...(d.extra.also?.every((o) => [...o].sort().join("\n") === [...lines].sort().join("\n")) ? { also: d.extra.also } : {}) };
    case "MATCH": return { ...marked, pairs: lines.map((l) => { const at = l.indexOf("="); return [l.slice(0, Math.max(at, 0)).trim(), at < 0 ? "" : l.slice(at + 1).trim()] as [string, string]; }) };
    case "WRITE": return { ...base, checklist: lines, ...(Number(d.words) ? { words: Number(d.words) } : {}), ...(list(d.include).length ? { include: list(d.include) } : {}), ...(d.model.trim() ? { model: d.model.trim() } : {}), ...(d.extra.lines ? { lines: d.extra.lines } : {}) };
    default: return { ...base, checklist: lines };
  }
}
export interface DraftBody { languageName: string; languageTag: string; instructions: string; passageTitle: string; passage: string; passageSource: string; listening: string; videoUrl: string; videoDescription: string; next: string; items: DraftQuestion[] }
export const blankBody = (): DraftBody => ({ languageName: "", languageTag: "", instructions: "", passageTitle: "", passage: "", passageSource: "", listening: "", videoUrl: "", videoDescription: "", next: "", items: [blankQuestion()] });
export const bodyToDraft = (b: FullContent): DraftBody => ({ languageName: b.languageName ?? "", languageTag: b.languageTag ?? "", instructions: b.instructions, passageTitle: b.passage?.title ?? "", passage: b.passage?.text ?? "", passageSource: b.passage?.source ?? "", listening: b.listening?.text ?? "", videoUrl: b.video?.url ?? "", videoDescription: b.video?.description ?? "", next: b.next, items: b.items.map(toDraft) });
export function draftToBody(d: DraftBody): FullContent {
  const some = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
  return {
    ...some({ languageName: d.languageName, languageTag: d.languageTag }), instructions: d.instructions.trim(), next: d.next.trim(), items: d.items.map(fromDraft),
    ...(d.passage.trim() ? { passage: some({ title: d.passageTitle, text: d.passage, source: d.passageSource }) as unknown as NonNullable<FullContent["passage"]> } : {}),
    ...(d.listening.trim() ? { listening: { text: d.listening.trim() } } : {}),
    ...(d.videoUrl.trim() ? { video: { url: d.videoUrl.trim(), description: d.videoDescription.trim() } } : {}),
  };
}
