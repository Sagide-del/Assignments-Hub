import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Cloud, CloudOff, Flag, LayoutGrid, Timer } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeExamApi, type Answer, type Answers, type OpenPaper, type PaperQuestion } from "../../../api/trainee-exam.api";
import { button, clock, primary } from "../use-own-documents";
import { QuestionInput } from "./QuestionView";
import { SURE } from "./words";

const done = (q: PaperQuestion, a?: Answer) => (q.kind === "WRITTEN" ? !!a?.text?.trim() : !!a?.value?.some((n) => n >= 0));
const store = (id: string) => `trainee-exam:${id}`;
const kept = (id: string): Answers => { try { return JSON.parse(localStorage.getItem(store(id)) ?? "{}"); } catch { return {}; } };

/** The open paper. Answers are kept on this device at once and sent to the server as the trainee works. */
export function Player({ paper, onLeave }: { paper: OpenPaper; onLeave: () => void }) {
  const client = useQueryClient(), [answers, setAnswers] = useState<Answers>(() => ({ ...paper.answers, ...kept(paper.id) })), [at, setAt] = useState(() => Math.max(0, paper.questions.findIndex((q) => !done(q, paper.answers[q.code] ?? kept(paper.id)[q.code]))));
  const [map, setMap] = useState(false), [ending, setEnding] = useState(false), [saving, setSaving] = useState<"saved" | "saving" | "failed">("saved"), [left, setLeft] = useState<number | null>(null);
  const latest = useRef(answers), sent = useRef(answers), busy = useRef<Promise<void> | null>(null), heading = useRef<HTMLHeadingElement>(null), offset = useRef(paper.now - Date.now());
  const show = useCallback((marked: unknown) => { try { localStorage.removeItem(store(paper.id)); } catch { /* storage is blocked */ } client.setQueryData(["trainee-exam", paper.id], marked); void client.invalidateQueries({ queryKey: ["trainee-exams"] }); window.scrollTo(0, 0); }, [client, paper.id]);
  const submit = useMutation({ mutationFn: () => traineeExamApi.submit(paper.id, latest.current), onSuccess: show });

  const push = useCallback(async () => {
    // One save at a time; a call made during a save waits for it, then sends what has changed since.
    while (busy.current) await busy.current;
    if (sent.current === latest.current) return;
    const now = latest.current;
    setSaving("saving");
    busy.current = traineeExamApi.save(paper.id, now)
      .then((r) => { sent.current = now; setSaving("saved"); if (r.finished) void client.invalidateQueries({ queryKey: ["trainee-exam", paper.id] }); }, () => setSaving("failed"))
      .finally(() => { busy.current = null; });
    await busy.current;
  }, [client, paper.id]);
  useEffect(() => { const id = window.setInterval(() => void push(), 2500); return () => { window.clearInterval(id); void push(); }; }, [push]);
  const change = (code: string, a: Answer) => setAnswers((old) => { const next = { ...old, [code]: a }; latest.current = next; try { localStorage.setItem(store(paper.id), JSON.stringify(next)); } catch { /* storage is blocked */ } return next; });

  const { mutate: finish, isPending, isError } = submit, over = left === 0;
  useEffect(() => {
    if (!paper.ends_at) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((paper.ends_at! - (Date.now() + offset.current)) / 1000)));
    tick(); const id = window.setInterval(tick, 500); return () => window.clearInterval(id);
  }, [paper.ends_at]);
  useEffect(() => { if (over) finish(); }, [over, finish]);

  const q = paper.questions[at], a = answers[q.code], total = paper.questions.length, count = paper.questions.filter((x) => done(x, answers[x.code])).length, flagged = paper.questions.filter((x) => answers[x.code]?.flag).length;
  const go = (n: number) => { setAt(n); setMap(false); setEnding(false); window.scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); };
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10">
      <div className="sticky top-[72px] z-10 -mx-1 rounded-xl border bg-white/95 px-4 py-3 shadow-sm backdrop-blur lg:top-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">{at + 1}<span className="font-normal text-slate-500"> of {total}</span></p>
          {left !== null && <p role="timer" className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums ${left <= 300 ? "bg-amber-100 text-amber-900" : "bg-slate-100"}`}><Timer size={16} aria-hidden />{clock(left)}<span className="sr-only"> left</span></p>}
          <div className="flex items-center gap-1">
            <span className="flex items-center gap-1.5 text-xs text-slate-500" role="status">{saving === "failed" ? <><CloudOff size={16} className="text-amber-700" /><span>Kept on this device</span></> : <><Cloud size={16} /><span className="max-sm:sr-only">{saving === "saving" ? "Saving" : "Saved"}</span></>}</span>
            <button className="grid h-11 w-11 place-items-center rounded-lg hover:bg-slate-100" aria-expanded={map} aria-label="All questions" onClick={() => setMap(!map)}><LayoutGrid size={19} /></button>
          </div>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={count} aria-label="Questions answered"><div className="h-full bg-[#B5E61D] transition-all" style={{ width: `${(count / total) * 100}%` }} /></div>
        {map && <ol className="mt-3 grid grid-cols-6 gap-2 sm:grid-cols-9" aria-label="Go to a question">{paper.questions.map((x, i) => { const on = done(x, answers[x.code]), f = answers[x.code]?.flag; return <li key={x.code}><button onClick={() => go(i)} aria-label={`Question ${i + 1}, ${on ? "answered" : "not answered"}${f ? ", marked to check" : ""}`} className={`relative h-11 w-full rounded-lg border text-sm font-semibold ${i === at ? "ring-2 ring-[#101820]" : ""} ${on ? "border-[#b9d55c] bg-[#eef7d3]" : "bg-white"}`}>{i + 1}{f && <Flag size={12} className="absolute right-1 top-1 fill-amber-500 text-amber-600" />}</button></li>; })}</ol>}
      </div>

      {ending ? (
        <section className="rounded-2xl border bg-white p-6" aria-label="Finish">
          <h2 className="text-xl font-semibold">Finish and see your results?</h2>
          <p className="mt-2 text-slate-600">{count === total ? "You have answered every question." : `${total - count} ${total - count === 1 ? "question has" : "questions have"} no answer yet.`}{flagged ? ` You marked ${flagged} to check.` : ""} You cannot change your answers after this.</p>
          {isError && <p role="alert" className="mt-3 text-sm text-red-700">{apiErrorMessage(submit.error, "Your paper could not be sent. Your answers are safe on this device. Please try again.")}</p>}
          <div className="mt-5 flex flex-wrap gap-2"><button className={primary} disabled={isPending} onClick={() => finish()}>{isPending ? "Marking…" : "Finish and mark"}</button><button className={button} onClick={() => { const n = paper.questions.findIndex((x) => !done(x, answers[x.code]) || answers[x.code]?.flag); go(n < 0 ? at : n); }}>{count === total && !flagged ? "Go back" : "Check those questions"}</button></div>
        </section>
      ) : (
        <section aria-label={`Question ${at + 1}`} className="overflow-hidden rounded-2xl border bg-white">
          {q.case && <div className="border-b bg-slate-50 p-5 sm:p-6"><p className="text-sm font-semibold text-[#476000]">The case</p><p className="mt-1.5 text-[16px] leading-7">{q.case}</p></div>}
          <div className="space-y-5 p-5 sm:p-6">
            <h2 ref={heading} tabIndex={-1} className="text-lg font-semibold leading-7 outline-none sm:text-xl">{q.text}</h2>
            {(q.kind === "MANY" || q.kind === "ORDER") && <p className="!mt-1 text-sm text-slate-600">{q.kind === "MANY" ? `Choose ${q.choose}.` : "Use the arrows. The first step goes at the top."}</p>}
            {q.kind === "WRITTEN" && <p className="!mt-1 text-sm text-slate-600">This answer is not scored by the computer. Afterwards you compare it with a guide, or show it to your tutor.</p>}
            <QuestionInput q={q} answer={a} onChange={(v) => change(q.code, v)} />
            {q.kind !== "WRITTEN" && done(q, a) && (
              <fieldset className="rounded-xl bg-slate-50 p-4"><legend className="sr-only">How sure are you?</legend><p aria-hidden className="text-sm font-semibold">How sure are you?</p>
                <div className="mt-2 grid grid-cols-3 gap-2">{SURE.map(([k, l]) => <label key={k} className={`grid min-h-11 cursor-pointer place-items-center rounded-lg border px-1 text-center text-sm font-medium focus-within:ring-2 focus-within:ring-[#101820] ${a?.sure === k ? "border-[#101820] bg-[#101820] text-white" : "bg-white"}`}><input type="radio" className="sr-only" name={`sure-${q.code}`} checked={a?.sure === k} onChange={() => change(q.code, { ...a, sure: k })} />{l}</label>)}</div></fieldset>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t p-4">
            <button className={button} disabled={!at} onClick={() => go(at - 1)}><ChevronLeft size={18} /><span className="max-sm:sr-only">Back</span></button>
            <button className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium ${a?.flag ? "bg-amber-100 text-amber-900" : "text-slate-600 hover:bg-slate-100"}`} aria-pressed={!!a?.flag} onClick={() => change(q.code, { ...a, flag: !a?.flag })}><Flag size={17} />Check later</button>
            {at + 1 < total ? <button className={primary} onClick={() => go(at + 1)}>Next<ChevronRight size={18} /></button> : <button className={primary} onClick={() => setEnding(true)}>Finish</button>}
          </div>
        </section>
      )}
      {over && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm">{isError ? "Time has ended, but your paper could not be sent." : "Time has ended. Your paper is being marked."}{isError && <button className="ml-2 font-semibold underline" onClick={() => finish()}>Try again</button>}</p>}
      <div className="flex justify-between text-sm">{paper.kind === "FOCUS" || !paper.ends_at ? <button className="min-h-11 font-medium text-slate-600 underline" onClick={() => void push().then(onLeave)}>Save and leave</button> : <span className="text-slate-500">The clock keeps running if you leave.</span>}{!ending && at + 1 < total && <button className="min-h-11 font-medium text-slate-600 underline" onClick={() => setEnding(true)}>Finish now</button>}</div>
    </div>
  );
}
