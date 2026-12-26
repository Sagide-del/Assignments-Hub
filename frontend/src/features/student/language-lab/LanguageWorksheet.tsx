import { forwardRef } from "react";
import { printRecallSheet } from "../recall-print";
import type { Content, FullContent, ItemResult, Question, Source } from "../../../api/language-lab.api";
import { directionOf } from "./language";

const Line = ({ width }: { width: number | string }) => <span className="inline-block border-b border-slate-500" style={{ width }}>&nbsp;</span>;
type Key = Record<string, Pick<ItemResult, "answer" | "explanation">>;
export const printLanguageSheet = (page: HTMLElement, title: string) => printRecallSheet(page, title, "@page{size:A4 portrait;margin:10mm}html{font-size:15px}[data-keep]{break-inside:avoid}");

/** Answers for a person who may see them: a teacher, or an administrator. */
export function answerKey(body: FullContent): Key {
  return Object.fromEntries(body.items.flatMap((q) => {
    const answer = q.type === "CHOICE" ? q.options![q.answer!] : q.type === "GAP" ? q.accepted!.join(" / ") : q.type === "ORDER" ? [q.parts!, ...(q.also ?? [])].map((p) => p.join(" ")).join(" / ") : q.type === "MATCH" ? q.pairs!.map((p) => p.join(" – ")).join("; ") : q.type === "WRITE" && q.model ? q.model : null;
    return answer === null ? [] : [[q.id, { answer, explanation: q.explanation ?? "" }]];
  }));
}
/** The same content without its answers, in a mixed order. */
export function withoutAnswers(body: FullContent): Content {
  // Sorting gives a fixed order that does not show the answer; a list that is already sorted is reversed.
  const mix = (list: string[]) => { const sorted = [...list].sort((a, b) => a.localeCompare(b)); return sorted.join("\n") === list.join("\n") ? sorted.reverse() : sorted; };
  return { ...body, items: body.items.map((q): Question => ({ id: q.id, type: q.type, prompt: q.prompt, hint: q.hint, options: q.options, checklist: q.checklist, include: q.include, words: q.words, lines: q.lines, ...(q.parts ? { parts: mix(q.parts) } : {}), ...(q.pairs ? { left: q.pairs.map((p) => p[0]), right: mix(q.pairs.map((p) => p[1])) } : {}) })) };
}

/** An A4 worksheet of one activity, readable in black and white. With `answers` it is the answer page. */
export const LanguageWorksheet = forwardRef<HTMLDivElement, { title: string; grade: number; subject: string; languageName?: string | null; tag?: string | null; source: Source; content: Content; answers?: Key }>(function LanguageWorksheet({ title, grade, subject, languageName, tag, source, content, answers }, ref) {
  const dir = directionOf(tag), lang = tag ?? undefined;
  return (
    <div ref={ref} data-language-worksheet className="bg-white text-[#101820]" style={{ fontFamily: "'Open Sans',Arial,'Noto Sans','Noto Sans Arabic','Noto Sans SC',sans-serif" }}>
      <div className="flex items-end justify-between gap-6 text-xs">
        <b>Assignment Hub</b>
        {answers ? <b>Answers</b> : <span>Name <Line width={190} /> &nbsp; Class <Line width={70} /> &nbsp; Date <Line width={80} /></span>}
      </div>
      <div className="mt-3 border-b-2 border-[#101820] pb-2">
        <p className="text-sm">Grade {grade} · {subject}{languageName && languageName !== subject ? ` · ${languageName}` : ""}</p>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-1 text-sm">{content.instructions}</p>
      </div>
      {content.passage ? (
        <div className="mt-3 rounded-lg border border-slate-400 p-3" lang={lang} dir={dir}>
          {content.passage.title ? <h3 className="font-bold">{content.passage.title}</h3> : null}
          <p className="whitespace-pre-wrap text-sm leading-7">{content.passage.text}</p>
          {content.passage.source ? <p className="mt-1 text-xs">{content.passage.source}</p> : null}
        </div>
      ) : null}
      {content.listening ? <p className="mt-3 text-sm"><b>Listen</b> as someone reads the words at the end of this worksheet aloud.</p> : null}
      {content.video ? <div className="mt-3 rounded-lg border border-slate-400 p-3 text-sm"><b>Signs:</b> <span className="whitespace-pre-wrap">{content.video.description}</span></div> : null}
      <ol className="mt-3 space-y-3 text-sm">
        {content.items.map((q, i) => (
          <li key={q.id} data-keep className="rounded-lg border border-slate-400 p-3">
            <p className="font-semibold">{i + 1}. <bdi className="whitespace-pre-wrap">{q.prompt}</bdi></p>
            {q.type === "CHOICE" ? <div className="mt-1.5 grid grid-cols-2 gap-1.5">{q.options!.map((o) => <span key={o}><span className="mr-2 inline-block h-3 w-3 border border-slate-700" /><bdi>{o}</bdi></span>)}</div> : null}
            {q.type === "ORDER" ? <p className="mt-1.5" lang={lang} dir={dir}>{q.parts!.join("  /  ")}</p> : null}
            {q.type === "MATCH" ? <div className="mt-1.5 grid grid-cols-2 gap-x-8 gap-y-1.5"><div className="space-y-1.5">{q.left!.map((l) => <p key={l}><bdi>{l}</bdi> {answers ? null : <Line width={50} />}</p>)}</div><div className="space-y-1.5">{q.right!.map((r, n) => <p key={r}>{String.fromCharCode(65 + n)}. <bdi>{r}</bdi></p>)}</div></div> : null}
            {q.include?.length ? <p className="mt-1.5">Use: <bdi className="font-semibold">{q.include.join(", ")}</bdi></p> : null}
            {answers?.[q.id]?.answer ? <p className="mt-1.5"><b>{q.type === "WRITE" ? "Example:" : "Answer:"}</b> <bdi className="font-semibold">{answers[q.id].answer}</bdi><br /><span className="text-xs" dir="auto">{answers[q.id].explanation}</span></p> : null}
            {answers && !answers[q.id]?.answer ? <p className="mt-1.5 text-xs">Answers will differ. Use the checklist.</p> : null}
            {!answers && ["GAP", "ORDER"].includes(q.type) ? <p className="mt-3">Answer <Line width="80%" /></p> : null}
            {!answers && q.type === "WRITE" ? <div className="mt-1">{Array.from({ length: q.lines ?? 6 }, (_, n) => <div key={n} className="border-b border-slate-500" style={{ height: 30 }} />)}</div> : null}
            {q.checklist ? <div className="mt-2">{q.checklist.map((c) => <p key={c}><span className="mr-2 inline-block h-3 w-3 border border-slate-700" /><bdi>{c}</bdi></p>)}</div> : null}
          </li>
        ))}
      </ol>
      {content.listening ? <div data-keep className="mt-4 rounded-lg border border-dashed border-slate-500 p-3 text-sm"><b>For the reader. Read these words aloud:</b><p className="mt-1 whitespace-pre-wrap leading-7" lang={lang} dir={dir}>{content.listening.text}</p></div> : null}
      <p className="mt-3 text-xs">Learning outcome: {source.outcome} ({source.strand}, {source.subStrand}. Curriculum version: {source.version}.) This is a practice worksheet, not a KICD or KNEC assessment.</p>
    </div>
  );
});
