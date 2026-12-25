import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { LESSON, LESSON_FIELDS, SCORES, SKILLS, compose, parse, scoreText } from "./own-documents";
import { button, clock, field, primary, useOwnDocuments, useStopwatch } from "./use-own-documents";

const STAGES = ["Introduction", "Development", "Conclusion"];

/** Practise a short lesson against the clock, then score it with a classmate. */
export function MicroteachingStudio() {
  const { list, save } = useOwnDocuments(LESSON), watch = useStopwatch();
  const [plan, setPlan] = useState([2, 6, 2]), [scores, setScores] = useState<Record<number, number>>({}), [by, setBy] = useState(""), [comment, setComment] = useState(""), [target, setTarget] = useState(""), [topic, setTopic] = useState("");
  const ends = plan.map((_, i) => plan.slice(0, i + 1).reduce((a, b) => a + b, 0) * 60), total = ends[2];
  const at = ends.findIndex((e) => watch.seconds < e), over = at === -1, left = over ? watch.seconds - total : ends[at] - watch.seconds;
  const keep = useMutation({
    mutationFn: async () => {
      const text = scoreText(by.trim() || "myself", scores, watch.seconds ? clock(watch.seconds) : "", comment);
      if (!target) return save.mutateAsync({ type_code: "REFLECTION_JOURNALS", title: LESSON + topic.trim(), body: compose(LESSON_FIELDS, { scores: text }) });
      const doc = await workspaceApi.document(target), values = parse(LESSON_FIELDS, doc.body);
      return save.mutateAsync({ id: target, type_code: doc.type_code, title: doc.title, body: compose(LESSON_FIELDS, { ...values, scores: [values.scores, text].filter(Boolean).join("\n\n") }) });
    },
    // Ready for the next person to score the same lesson.
    onSuccess: (d) => { setTarget(d.id); setScores({}); setBy(""); setComment(""); },
  });
  return (
    <div className="space-y-4">
      <section aria-label="Lesson timer" className="rounded-xl border bg-white p-4">
        <h2 className="text-lg font-semibold">Microteaching studio</h2>
        <p className="mt-1 text-sm text-slate-600">Teach a short lesson to classmates, family or a mirror. The timer shows when to move on.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {STAGES.map((s, i) => (
            <label key={s} className="text-sm font-medium">{s}
              <input type="number" min={1} max={40} aria-label={`${s} minutes`} disabled={watch.seconds > 0} className={field} value={plan[i]} onChange={(e) => setPlan(plan.map((p, j) => (j === i ? Math.min(40, Math.max(1, Math.round(Number(e.target.value)) || 1)) : p)))} />
            </label>
          ))}
        </div>
        <div className={`mt-4 rounded-lg p-4 text-center ${over ? "bg-red-50" : left <= 30 && watch.seconds > 0 ? "bg-amber-50" : "bg-slate-50"}`}>
          <p role="status" className="text-sm font-semibold">{over ? "Time is up" : STAGES[at]}</p>
          <p role="timer" className="mt-1 text-4xl font-semibold tabular-nums">{over ? "+" : ""}{clock(left)}</p>
          <p className="mt-1 text-xs text-slate-600">{clock(watch.seconds)} of {clock(total)}</p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {watch.running ? <button className={primary} onClick={watch.pause}>Pause</button> : <button className={primary} onClick={watch.start}>{watch.seconds ? "Continue" : "Start teaching"}</button>}
          {watch.seconds > 0 && !watch.running && <button className={button} onClick={watch.reset}>Start again</button>}
        </div>
      </section>
      <form aria-label="Score the lesson" className="space-y-4 rounded-xl border bg-white p-4" onSubmit={(e) => { e.preventDefault(); keep.mutate(); }}>
        <h2 className="text-lg font-semibold">Score the lesson</h2>
        <p className="text-sm text-slate-600">Score yourself, then pass the device to a classmate. This is for learning; it is not an official grade.</p>
        <label className="block text-sm font-medium">Scored by<input className={field} maxLength={80} placeholder="Leave empty if it is you" value={by} onChange={(e) => setBy(e.target.value)} /></label>
        {SKILLS.map((s, i) => (
          <fieldset key={s} className="border-t pt-3">
            <legend className="float-left mb-2 w-full text-sm font-medium">{s}</legend>
            <div className="clear-both grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SCORES.map((label, n) => (
                <label key={label} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${scores[i] === n ? "border-[#101820] bg-slate-100 font-semibold" : ""}`}>
                  <input type="radio" name={`skill-${i}`} checked={scores[i] === n} onChange={() => setScores({ ...scores, [i]: n })} />{label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label className="block text-sm font-medium">One thing to keep, one thing to improve<textarea className={field} rows={3} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        <label className="block text-sm font-medium">Save to
          <select className={field} value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">A new practice lesson</option>
            {list.map((d) => <option key={d.id} value={d.id}>{d.title.slice(LESSON.length)}</option>)}
          </select>
        </label>
        {!target && <label className="block text-sm font-medium">Lesson topic<input className={field} required maxLength={150} value={topic} onChange={(e) => setTopic(e.target.value)} /></label>}
        {keep.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(keep.error, "The scores could not be saved.")}</p>}
        <button className={primary} disabled={keep.isPending || !Object.keys(scores).length}>{keep.isPending ? "Saving…" : "Save scores"}</button>
        {keep.isSuccess && <p role="status" className="text-sm">Saved to your practice lesson. Someone else can score it now.</p>}
      </form>
    </div>
  );
}
