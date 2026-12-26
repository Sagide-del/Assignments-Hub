import { useId, useRef } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import type { ItemResult, Question } from "../../../api/language-lab.api";
import { directionOf, lettersFor, remaining, wordCount } from "./language";

const chip = "min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-[#101820] hover:border-slate-500";
const field = "mt-3 w-full rounded-lg border border-slate-400 bg-white p-3 text-base text-[#101820]";

const KIND: Record<Question["type"], string> = { CHOICE: "Choose one answer", GAP: "Fill the gap", ORDER: "Put in order", MATCH: "Match", WRITE: "Write", SPEAK: "Speak", SIGN: "Sign" };

export function QuestionCard({ question: q, number, tag, value, onChange, result, finished, missing }: {
  question: Question; number: number; tag: string | null; value: any; onChange: (value: unknown) => void; result?: ItemResult; finished: boolean; missing: boolean;
}) {
  const id = useId(), input = useRef<HTMLInputElement>(null), dir = directionOf(tag), lang = tag ?? undefined;
  const checks: number[] = value?.checks ?? [];
  const checklist = (
    <fieldset className="mt-4" disabled={finished}>
      <legend className="text-sm font-semibold text-[#101820]">Check your own work</legend>
      <p className="text-sm text-slate-600">{q.type === "WRITE" ? "Read it again, then tick what is true." : "The page cannot hear or see you, so be honest with yourself."}</p>
      {q.checklist?.map((line, i) => (
        <label key={line} className="flex min-h-11 items-center gap-3 text-base text-slate-800">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#526b10]" checked={checks.includes(i)} onChange={(e) => onChange({ ...value, checks: e.target.checked ? [...checks, i] : checks.filter((c) => c !== i) })} />
          <span dir="auto">{line}</span>
        </label>
      ))}
    </fieldset>
  );
  return (
    <section id={`question-${q.id}`} tabIndex={-1} role="group" aria-labelledby={`${id}-p`} className={`scroll-mb-28 rounded-xl border bg-white p-4 outline-none sm:p-5 focus-visible:ring-2 focus-visible:ring-[#101820] ${missing ? "border-red-400" : "border-slate-200"}`}>
      <p className="mb-2 flex items-center gap-2 text-sm text-slate-700"><span aria-hidden="true" className={`grid h-7 min-w-7 place-items-center rounded-lg px-1 text-sm font-semibold tabular-nums ${result ? (result.correct ? "bg-emerald-700 text-white" : "bg-amber-100 text-amber-950") : "bg-slate-200 text-[#101820]"}`}>{number}</span>{KIND[q.type]}</p>
      <p id={`${id}-p`} className="whitespace-pre-wrap text-[1.0625rem] font-semibold leading-7 text-[#101820]"><span className="sr-only">{number}. </span><bdi>{q.prompt}</bdi></p>
      {q.hint && !finished ? <details className="mt-2 text-sm text-slate-700"><summary className="min-h-8 cursor-pointer font-semibold text-[#526b10]">Hint</summary><p dir="auto" className="mt-1 leading-6">{q.hint}</p></details> : null}

      {q.type === "CHOICE" ? (
        <div role="radiogroup" aria-labelledby={`${id}-p`} className="mt-4 grid gap-2">
          {q.options!.map((option, i) => (
            <label key={option} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-base has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#101820] ${value === i ? "border-[#101820] bg-[#f4f8dc] ring-1 ring-[#101820]" : "border-slate-300"} ${finished ? "cursor-default" : "hover:border-slate-500"}`}>
              <input type="radio" name={id} className="peer sr-only" disabled={finished} checked={value === i} onChange={() => onChange(i)} />
              <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-md text-sm font-semibold ${value === i ? "bg-[#101820] text-white" : "bg-slate-100 text-slate-800"}`}>{String.fromCharCode(65 + i)}</span>
              <span dir="auto" className="text-[#101820]">{option}</span>
            </label>
          ))}
        </div>
      ) : null}

      {q.type === "GAP" ? (
        <>
          <input ref={input} aria-label={`Answer to question ${number}`} lang={lang} dir={dir} maxLength={200} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} disabled={finished} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={field} />
          {!finished && lettersFor(tag).length ? (
            <div role="group" aria-label="Special letters" className="mt-2 flex flex-wrap gap-1.5">
              {lettersFor(tag).map((letter) => (
                <button key={letter} type="button" lang={lang} className="min-h-11 min-w-11 rounded-lg border border-slate-300 bg-white text-base" onClick={() => {
                  const el = input.current, text = value ?? "", at = el?.selectionStart ?? text.length, to = el?.selectionEnd ?? at;
                  onChange((text.slice(0, at) + letter + text.slice(to)).slice(0, 200));
                  requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + 1, at + 1); });
                }}>{letter}</button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {q.type === "ORDER" ? (
        <>
          <p className="mt-3 text-sm text-slate-600">{finished ? "Your answer" : "Choose the parts in the correct order."}</p>
          <div role="group" aria-label="Your sentence" aria-live="polite" dir={dir} lang={lang} className="mt-2 flex min-h-14 flex-wrap items-center gap-2 rounded-lg border-2 border-dashed border-slate-300 p-2">
            {(value ?? []).map((part: string, i: number) => finished ? <span key={i} className="px-1 text-lg">{part}</span> : <button key={i} type="button" className={chip} aria-label={`Take out ${part}`} onClick={() => onChange(value.filter((_: string, x: number) => x !== i))}>{part}</button>)}
          </div>
          {finished ? null : <div role="group" aria-label="Parts to use" dir={dir} lang={lang} className="mt-3 flex flex-wrap gap-2">{remaining(q.parts!, value ?? []).map((part, i) => <button key={part + i} type="button" className={chip} onClick={() => onChange([...(value ?? []), part])}>{part}</button>)}</div>}
          {!finished && value?.length ? <button type="button" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline" onClick={() => onChange(value.slice(0, -1))}><ArrowLeft size={14} aria-hidden="true" />Undo last</button> : null}
        </>
      ) : null}

      {q.type === "MATCH" ? (
        <div className="mt-4 grid gap-3">
          {q.left!.map((left, i) => (
            <label key={left} className="grid items-center gap-1 sm:grid-cols-2 sm:gap-4">
              <span dir="auto" className="text-base text-[#101820]">{left}</span>
              <select disabled={finished} value={value?.[i] ?? ""} onChange={(e) => onChange(q.left!.map((_, x) => (x === i ? e.target.value || null : value?.[x] ?? null)))} className="min-h-12 w-full rounded-lg border border-slate-400 bg-white px-3 text-base text-[#101820]">
                <option value="">Choose a match</option>
                {q.right!.map((right) => <option key={right} value={right}>{right}</option>)}
              </select>
            </label>
          ))}
        </div>
      ) : null}

      {q.type === "WRITE" ? (
        <>
          {q.include?.length ? <p className="mt-3 text-base text-slate-800">Use: {q.include.map((w, i) => <span key={w}>{i ? ", " : ""}<bdi lang={lang} className="font-semibold">{w}</bdi></span>)}</p> : null}
          <textarea aria-label={`Answer to question ${number}`} lang={lang} dir={dir} maxLength={6000} rows={Math.min(q.lines ?? 6, 14)} readOnly={finished} value={value?.text ?? ""} onChange={(e) => onChange({ ...value, text: e.target.value })} className={`${field} leading-8`} />
          {/^zh/.test(tag ?? "") ? null : <p className="mt-1 text-sm text-slate-600">{wordCount(value?.text ?? "")} words{q.words ? `, aim for about ${q.words}` : ""}</p>}
          {checklist}
        </>
      ) : null}

      {q.type === "SPEAK" || q.type === "SIGN" ? (
        <>
          <label className="mt-4 flex min-h-12 items-center gap-3 rounded-lg border border-slate-300 px-4 text-base font-medium text-[#101820]">
            <input type="checkbox" className="h-5 w-5 accent-[#526b10]" disabled={finished} checked={value?.done === true} onChange={(e) => onChange({ ...value, done: e.target.checked })} />
            {q.type === "SPEAK" ? "I said it aloud" : "I signed it"}
          </label>
          {checklist}
        </>
      ) : null}

      {missing ? <p className="mt-3 text-sm font-semibold text-red-700">Answer this question.</p> : null}
      {result ? (
        <div className={`mt-4 rounded-lg p-4 leading-7 text-slate-900 ${result.correct ? "bg-emerald-50" : "bg-amber-50"}`}>
          <p className="flex items-center gap-2 font-semibold">{result.correct ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}{result.correct ? (q.type === "WRITE" ? `${result.max} of ${result.max} marks` : "Correct") : result.points ? `${result.points} of ${result.max} ${q.type === "WRITE" ? "marks" : "correct"}` : "Not yet"}</p>
          {result.note ? <p>{result.note}</p> : null}
          {q.type === "WRITE" || result.correct ? null : <p>Answer: <bdi className="font-semibold">{result.answer}</bdi></p>}
          <p dir="auto">{result.explanation}</p>
          {q.type === "WRITE" && result.answer ? <div className="mt-2"><p className="font-semibold">Example</p><p lang={lang} dir={dir} className="whitespace-pre-wrap">{result.answer}</p></div> : null}
        </div>
      ) : null}
    </section>
  );
}
