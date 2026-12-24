import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi, type CoachTopic, type TraineeCoachData } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";

const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
const RATINGS = [["HELP", "I need help"], ["PARTLY", "Partly sure"], ["SURE", "I am sure"]] as const;
const keyOf = (t: { area: string; topic: string }) => `${t.area}|${t.topic}`;

/** The learning coach for a diploma. Ratings, plans and answers stay private to the trainee. */
export function TraineeCoach({ onSaved }: { onSaved: () => void }) {
  const me = useAuthStore((s) => s.user?.id), client = useQueryClient(), key = ["trainee-coach", me];
  const coach = useQuery({ queryKey: key, queryFn: workspaceApi.coach, retry: false });
  const rate = useMutation({ mutationFn: workspaceApi.rate, onSuccess: (d) => client.setQueryData(key, d) });
  const [area, setArea] = useState("");
  if (coach.error) return <p role="alert" className="text-sm text-red-700">{apiErrorMessage(coach.error, "Your coach could not be loaded.")}</p>;
  if (!coach.data) return <p role="status" className="text-sm">Loading…</p>;
  const { areas, topics, priorities } = coach.data, current = area || areas[0];
  if (!areas.length) return <p className="rounded-xl border bg-white p-4 text-sm">Choose your diploma learning areas in <Link className="underline" to="?section=choices">My learning areas</Link> to start.</p>;
  if (!topics.length) return <p className="rounded-xl border bg-white p-4 text-sm">The curriculum for your learning areas is not confirmed yet.</p>;
  const rating = (t: CoachTopic) => (
    <select className={`${input} sm:w-44`} aria-label={`How sure you are about ${t.topic}`} value={t.rating ?? ""} disabled={rate.isPending} onChange={(e) => rate.mutate({ area: t.area, topic: t.topic, rating: e.target.value || undefined })}>
      <option value="">Not rated</option>
      {RATINGS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
    </select>
  );
  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">Rate each topic honestly. Only you can see this.</p>
      {rate.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(rate.error, "Your rating could not be saved.")}</p>}
      <section aria-label="Work on next" className="rounded-xl border bg-white p-4">
        <h2 className="font-semibold">Work on next</h2>
        <ol className="mt-2 divide-y text-sm">
          {priorities.map((t) => (
            <li key={keyOf(t)} className="py-3">
              <p className="font-medium">{t.topic}</p>
              <p className="text-xs text-slate-500">{t.area}{t.rating ? ` · ${RATINGS.find(([k]) => k === t.rating)![1]}` : t.studied ? " · studied, not rated" : " · new"}</p>
              {t.resources.map((r) => <Link key={r.id} to="?section=study" className="mr-3 inline-flex min-h-11 items-center text-xs underline">{r.title}</Link>)}
            </li>
          ))}
          {!priorities.length && <li className="py-3 text-slate-600">You are sure of every topic.</li>}
        </ol>
      </section>
      {coach.data.enabled ? <AskCoach data={coach.data} onSaved={() => { void client.invalidateQueries({ queryKey: key }); onSaved(); }} /> : <p className="text-sm text-slate-600">Writing help from the coach is switched off for now.</p>}
      <section aria-label="My topics" className="rounded-xl border bg-white p-4">
        <label className="block text-sm font-medium">Learning area<select className={input} value={current} onChange={(e) => setArea(e.target.value)}>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
        <ul className="mt-3 divide-y text-sm">
          {topics.filter((t) => t.area === current).map((t) => (
            <li key={keyOf(t)} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <details className="min-w-0 flex-1"><summary className="cursor-pointer">{t.topic}</summary><ul className="mt-1 list-disc pl-5 text-xs text-slate-600">{t.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></details>
              {rating(t)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function AskCoach({ data, onSaved }: { data: TraineeCoachData; onSaved: () => void }) {
  const me = useAuthStore((s) => s.user?.id);
  const [f, setF] = useState({ help: data.help[0].key, area: data.areas[0], topic: "", lesson: "", practice_topic: "", document_id: "" });
  const choices = useQuery({ queryKey: ["trainee-choices", me], queryFn: workspaceApi.choices });
  const mine = useQuery({ queryKey: ["workspace-documents", me], queryFn: workspaceApi.documents });
  const help = data.help.find((h) => h.key === f.help)!, chosen = choices.data?.chosen;
  const lessons = (choices.data?.practice_subjects ?? []).filter((s) => chosen?.practice_levels.includes(s.level) && chosen.practice_subjects.includes(s.subject));
  const ask = useMutation({
    mutationFn: () => {
      const [practice_level, practice_subject] = f.lesson.split("|");
      return workspaceApi.askCoach({
        help: f.help, area: f.area, ...(f.topic ? { topic: f.topic } : {}),
        ...(help.practice ? { practice_level, practice_subject, ...(f.practice_topic.trim() ? { practice_topic: f.practice_topic.trim() } : {}) } : {}), ...(help.reads ? { document_id: f.document_id } : {}),
      });
    }, onSuccess: onSaved,
  });
  return (
    <form aria-label="Ask the coach" className="grid gap-4 rounded-xl border bg-white p-4 text-sm font-medium sm:grid-cols-2" onSubmit={(e: FormEvent) => { e.preventDefault(); ask.mutate(); }}>
      <h2 className="font-semibold sm:col-span-2">Ask the coach</h2>
      <label>Help with<select className={input} value={f.help} onChange={(e) => setF({ ...f, help: e.target.value })}>{data.help.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}</select></label>
      <label>Learning area<select className={input} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value, topic: "" })}>{data.areas.map((a) => <option key={a}>{a}</option>)}</select></label>
      <label>Topic{help.practice ? " (optional)" : ""}<select className={input} required={!help.practice} value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}><option value="">Choose a topic</option>{data.topics.filter((t) => t.area === f.area).map((t) => <option key={t.topic}>{t.topic}</option>)}</select></label>
      {help.practice && (
        <>
          <label>Class and subject<select className={input} required value={f.lesson} onChange={(e) => setF({ ...f, lesson: e.target.value })}><option value="">Choose what you will teach</option>{lessons.map((s) => <option key={s.level + s.subject} value={`${s.level}|${s.subject}`}>{s.level.replace(/^G/, "Grade ")} {s.subject}</option>)}</select></label>
          <label>Classroom topic (optional)<input className={input} maxLength={300} value={f.practice_topic} onChange={(e) => setF({ ...f, practice_topic: e.target.value })} /></label>
        </>
      )}
      {help.reads && <label>My plan<select className={input} required value={f.document_id} onChange={(e) => setF({ ...f, document_id: e.target.value })}><option value="">Choose a document</option>{mine.data?.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></label>}
      <div className="sm:col-span-2">
        <button className="min-h-11 rounded-lg bg-[#101820] px-4 text-sm text-white disabled:opacity-50" disabled={ask.isPending}>{ask.isPending ? "Writing…" : "Ask"}</button>
        <p className="mt-2 text-xs font-normal text-slate-500">The answer is saved in My documents. It is coaching, not an official grade.</p>
        {ask.error && <p role="alert" className="mt-2 font-normal text-red-700">{apiErrorMessage(ask.error, "The coach could not answer.")}</p>}
      </div>
    </form>
  );
}
