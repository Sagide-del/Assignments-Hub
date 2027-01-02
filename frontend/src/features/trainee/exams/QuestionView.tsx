import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import type { Answer, MarkedQuestion, PaperQuestion } from "../../../api/trainee-exam.api";

const box = "flex w-full items-start gap-3 rounded-xl border p-3.5 text-left text-[15px] leading-6";
/** One question to answer. It works with a keyboard, a screen reader and touch. */
export function QuestionInput({ q, answer, onChange }: { q: PaperQuestion; answer?: Answer; onChange: (a: Answer) => void }) {
  const value = answer?.value ?? [], set = (v: number[]) => onChange({ ...answer, value: v });
  if (q.kind === "WRITTEN") {
    const words = (answer?.text ?? "").trim().split(/\s+/).filter(Boolean).length;
    return <label className="block text-sm font-medium">Your answer<textarea className="mt-2 min-h-64 w-full rounded-xl border border-slate-300 p-4 text-base font-normal leading-7" maxLength={6000} value={answer?.text ?? ""} onChange={(e) => onChange({ ...answer, text: e.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">{words} {words === 1 ? "word" : "words"}</span></label>;
  }
  if (q.kind === "ORDER") {
    const order = value.length ? value : q.options.map((_, i) => i);
    const swap = (at: number, to: number) => { const next = [...order]; [next[at], next[to]] = [next[to], next[at]]; set(next); };
    const arrow = (at: number, to: number, word: string, icon: JSX.Element) => <button type="button" disabled={to < 0 || to >= order.length} onClick={() => swap(at, to)} aria-label={`Move "${q.options[order[at]]}" ${word}`} className="grid h-11 w-11 place-items-center rounded-lg border bg-white disabled:opacity-30">{icon}</button>;
    return (
      <ol className="space-y-2" aria-label="Steps, from first to last">{order.map((o, i) => (
        <li key={o} className="flex items-center gap-3 rounded-xl border bg-white p-2.5 pl-3.5"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold">{i + 1}</span><span className="min-w-0 flex-1 text-[15px] leading-6">{q.options[o]}</span><span className="flex gap-1">{arrow(i, i - 1, "up", <ArrowUp size={18} />)}{arrow(i, i + 1, "down", <ArrowDown size={18} />)}</span></li>
      ))}</ol>
    );
  }
  if (q.kind === "MATCH") {
    const now = value.length ? value : q.left!.map(() => -1);
    return <div className="space-y-3">{q.left!.map((l, i) => (
      <label key={l} className="grid gap-2 rounded-xl border bg-white p-3.5 md:grid-cols-[2fr_3fr] md:items-center"><span className="text-[15px] font-medium leading-6">{l}</span>
        <select className={`min-h-12 w-full rounded-lg border bg-white px-3 text-[15px] ${now[i] >= 0 ? "border-[#101820]" : "border-slate-300 text-slate-500"}`} value={now[i]} onChange={(e) => set(now.map((v, k) => (k === i ? Number(e.target.value) : v)))}><option value={-1}>Choose its match</option>{q.options.map((o, k) => <option key={o} value={k}>{o}</option>)}</select>{now[i] >= 0 && <span aria-hidden className="text-sm leading-6 text-[#476000] md:hidden">{q.options[now[i]]}</span>}</label>
    ))}</div>;
  }
  const many = q.kind === "MANY";
  return (
    <fieldset className="space-y-2.5"><legend className="sr-only">{q.text}</legend>{q.options.map((o, i) => {
      const on = value.includes(i);
      return <label key={o} className={`${box} cursor-pointer bg-white focus-within:ring-2 focus-within:ring-[#101820] ${on ? "border-[#101820] bg-[#f7fbea] shadow-[inset_4px_0_0_#B5E61D]" : "hover:border-slate-400"}`}>
        <input type={many ? "checkbox" : "radio"} name={q.code} className="mt-0.5 h-5 w-5 shrink-0 accent-[#101820]" checked={on} onChange={() => set(many ? (on ? value.filter((v) => v !== i) : [...value, i]) : [i])} />{o}</label>;
    })}</fieldset>
  );
}

/** The same question after marking, with the reason for every choice. */
export function QuestionReview({ q, answer, correct }: { q: MarkedQuestion; answer?: Answer; /** Shows only the right answer, not someone's own. */ correct?: boolean }) {
  const value = answer?.value ?? [], row = (good: boolean, key: string, body: JSX.Element) => <li key={key} className={`${box} ${good ? "border-[#b9d55c] bg-[#f7fbea]" : "border-red-200 bg-red-50/60"}`}>{good ? <Check size={19} className="mt-0.5 shrink-0 text-[#5f7d00]" aria-label="Right" /> : <X size={19} className="mt-0.5 shrink-0 text-red-700" aria-label="Not right" />}<span className="min-w-0">{body}</span></li>;
  if (q.kind === "ORDER") return <ol className="space-y-2">{q.key.map((o, i) => row(value[i] === o, String(o), <><b>{i + 1}.</b> {q.options[o]}{value[i] !== o && <span className="block text-sm text-slate-600">{value.length ? `You put: ${q.options[value[i]]}` : "You did not put these in order."}</span>}</>))}</ol>;
  if (q.kind === "MATCH") return <ul className="space-y-2">{q.left!.map((l, i) => row(value[i] === q.key[i], l, <><b>{l}</b><span className="block">{q.options[q.key[i]]}</span>{value[i] !== q.key[i] && <span className="block text-sm text-slate-600">{value[i] >= 0 ? `You chose: ${q.options[value[i]]}` : "You did not choose."}</span>}</>))}</ul>;
  return <ul className="space-y-2">{q.options.map((o, i) => {
    const good = q.key.includes(i), mine = value.includes(i);
    return <li key={o} className={`${box} ${good ? "border-[#b9d55c] bg-[#f7fbea]" : mine ? "border-red-200 bg-red-50/60" : "border-slate-200"}`}>
      {good ? <Check size={19} className="mt-0.5 shrink-0 text-[#5f7d00]" aria-label="Right answer" /> : mine ? <X size={19} className="mt-0.5 shrink-0 text-red-700" aria-label="Not right" /> : <span className="w-[19px] shrink-0" />}
      <span className="min-w-0">{o}{mine && !correct && <span className="ml-2 whitespace-nowrap rounded bg-[#101820] px-1.5 py-0.5 text-xs font-medium text-white">Your answer</span>}{q.notes?.[i] && <span className="mt-0.5 block text-sm text-slate-600">{q.notes[i].replace(/^Right\. /, "")}</span>}</span></li>;
  })}</ul>;
}
