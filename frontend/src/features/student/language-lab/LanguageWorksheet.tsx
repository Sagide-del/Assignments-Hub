import { forwardRef } from "react";
import { printRecallSheet } from "../recall-print";
import type { Content, FullContent, ItemResult, Question, Source } from "../../../api/language-lab.api";
import { Box, Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { directionOf } from "./language";

type Key = Record<string, Pick<ItemResult, "answer" | "explanation">>;
export const printLanguageSheet = (page: HTMLElement, title: string) => printRecallSheet(page, title, "@page{size:A4 portrait;margin:8mm}html{font-size:15px}[data-keep]{break-inside:avoid}");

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

/** An A4 worksheet of one activity in its subject's colour. It can still be read in black and white. With `answers` it is the answer page. */
export const LanguageWorksheet = forwardRef<HTMLDivElement, { title: string; grade: number; subject: string; languageName?: string | null; tag?: string | null; source: Source; content: Content; answers?: Key }>(function LanguageWorksheet({ title, grade, subject, languageName, tag, source, content, answers }, ref) {
  const dir = directionOf(tag), lang = tag ?? undefined, accent = sheetAccent(subject), block = "rounded-xl px-3 py-2";
  return (
    <div ref={ref} data-language-worksheet className="bg-white text-[#101820]" style={{ fontFamily: "'Assignment Hub Sans',Arial,'Noto Sans','Noto Sans Arabic','Noto Sans SC',sans-serif" }}>
      <SheetHeader accent={accent} answers={!!answers} title={title} instructions={content.instructions} kicker={`Grade ${grade} · ${subject}${languageName && languageName !== subject ? ` · ${languageName}` : ""}`} />
      {content.passage ? (
        <div className={`mt-3 ${block}`} style={washed(accent)} lang={lang} dir={dir}>
          {content.passage.title ? <h3 className="font-bold" style={{ color: accent }}>{content.passage.title}</h3> : null}
          <p className="whitespace-pre-wrap text-sm leading-6">{content.passage.text}</p>
          {content.passage.source ? <p className="mt-1 text-xs">{content.passage.source}</p> : null}
        </div>
      ) : null}
      {content.listening ? <p className="mt-3 text-sm"><b style={{ color: accent }}>Listen</b> as someone reads the words at the end of this worksheet aloud.</p> : null}
      {content.video ? <div className={`mt-3 text-sm ${block}`} style={washed(accent)}><b style={{ color: accent }}>Signs:</b> <span className="whitespace-pre-wrap">{content.video.description}</span></div> : null}
      <ol className="mt-2.5 space-y-2 text-sm">
        {content.items.map((q, i) => (
          <li key={q.id} data-keep className={block} style={panel(accent)}>
            <p className="flex items-start font-semibold"><Num n={i + 1} accent={accent} /><bdi className="min-w-0 whitespace-pre-wrap pt-0.5">{q.prompt}</bdi></p>
            <div className="pl-8">
              {q.type === "CHOICE" ? <div className={`mt-1.5 grid gap-1.5 ${q.options!.length === 3 && q.options!.every((o) => o.length < 22) ? "grid-cols-3" : "grid-cols-2"}`}>{q.options!.map((o, n) => <span key={o} className="flex items-start"><Box accent={accent} letter={String.fromCharCode(65 + n)} /><bdi>{o}</bdi></span>)}</div> : null}
              {q.type === "ORDER" ? <p className="mt-2 flex flex-wrap gap-1.5" lang={lang} dir={dir}>{q.parts!.map((part, n) => <span key={n} className="rounded-lg px-2.5 py-1 font-semibold" style={washed(accent)}>{part}</span>)}</p> : null}
              {q.type === "MATCH" ? <div className="mt-1.5 grid grid-cols-2 gap-x-8 gap-y-1.5"><div className="space-y-1.5">{q.left!.map((l) => <p key={l}><bdi>{l}</bdi> {answers ? null : <Rule width={50} />}</p>)}</div><div className="space-y-1.5">{q.right!.map((r, n) => <p key={r} className="flex items-start"><Box accent={accent} letter={String.fromCharCode(65 + n)} /><bdi>{r}</bdi></p>)}</div></div> : null}
              {q.include?.length ? <p className="mt-1.5">Use: <bdi className="font-semibold">{q.include.join(", ")}</bdi></p> : null}
              {answers?.[q.id]?.answer ? <p className="mt-2 rounded-lg px-3 py-2" style={washed(accent)}><b style={{ color: accent }}>{q.type === "WRITE" ? "Example:" : "Answer:"}</b> <bdi className="font-semibold">{answers[q.id].answer}</bdi><br /><span className="text-xs" dir="auto">{answers[q.id].explanation}</span></p> : null}
              {answers && !answers[q.id]?.answer ? <p className="mt-1.5 text-xs">Answers will differ. Use the checklist.</p> : null}
              {!answers && ["GAP", "ORDER"].includes(q.type) ? <p className="mt-3">Answer <Rule width="80%" /></p> : null}
              {!answers && q.type === "WRITE" ? <div className="mt-1">{Array.from({ length: q.lines ?? 6 }, (_, n) => <div key={n} className="border-b border-slate-500" style={{ height: 27 }} />)}</div> : null}
              {q.checklist ? <div className="mt-2 space-y-1">{q.checklist.map((c) => <p key={c} className="flex items-start"><Box accent={accent} /><bdi>{c}</bdi></p>)}</div> : null}
            </div>
          </li>
        ))}
      </ol>
      {content.listening ? <div data-keep className={`mt-3 text-sm ${block}`} style={{ border: `2px dashed ${accent}` }}><b style={{ color: accent }}>For the reader. Read these words aloud:</b><p className="mt-1 whitespace-pre-wrap leading-7" lang={lang} dir={dir}>{content.listening.text}</p></div> : null}
      <SheetFooter>Learning outcome: {source.outcome} ({source.strand}, {source.subStrand}. Curriculum version: {source.version}.) This is a practice worksheet, not a KICD or KNEC assessment.</SheetFooter>
    </div>
  );
});
