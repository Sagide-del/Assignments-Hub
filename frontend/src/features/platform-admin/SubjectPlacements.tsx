import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { academicApi } from "../../api/academic.api";
import { apiErrorMessage } from "../../api/axios";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";

/** Records which track a senior subject belongs to, where the KICD and ministry sources name only its pathway. */
export function SubjectPlacements() {
  const client = useQueryClient();
  const [grade, setGrade] = useState(10), [f, setF] = useState({ subject: "", pathway: "", track: "" });
  const rows = useQuery({ queryKey: ["academic", "placements", grade], queryFn: () => academicApi.placements(grade) });
  const refresh = () => { setF({ subject: "", pathway: "", track: "" }); void client.invalidateQueries({ queryKey: ["academic"] }); };
  const add = useMutation({ mutationFn: () => academicApi.place({ grade, ...f }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: academicApi.unplace, onSuccess: refresh });
  const d = rows.data, error = rows.error ?? add.error ?? remove.error, waiting = d?.subjects.filter((s) => s.needs_track) ?? [];
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">The KICD designs give a senior subject its pathway but rarely its track. Record a track here once your school or the ministry confirms it. Until then the subject is offered across its whole pathway.</p>
      <label className="block max-w-xs text-sm">Grade<select className={input} value={grade} onChange={(e) => { setGrade(Number(e.target.value)); setF({ subject: "", pathway: "", track: "" }); }}>{[10, 11, 12].map((g) => <option key={g} value={g}>Grade {g}</option>)}</select></label>
      {error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, "The subject tracks could not be changed.")}</p>}
      {d && (
        <>
          <form aria-label="Record a track" className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
            <label className="text-sm">Subject<select className={input} required value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}><option value="">Choose a subject</option>{d.subjects.map((s) => <option key={s.subject} value={s.subject}>{s.subject}{s.needs_track ? " (no track yet)" : ""}</option>)}</select></label>
            <label className="text-sm">Pathway<select className={input} required value={f.pathway} onChange={(e) => setF({ ...f, pathway: e.target.value, track: "" })}><option value="">Choose a pathway</option>{d.pathways.map((p) => <option key={p.pathway}>{p.pathway}</option>)}</select></label>
            <label className="text-sm">Track<select className={input} required value={f.track} onChange={(e) => setF({ ...f, track: e.target.value })}><option value="">Choose a track</option>{d.pathways.find((p) => p.pathway === f.pathway)?.tracks.map((t) => <option key={t.id}>{t.name}</option>)}</select></label>
            <button className={button} disabled={add.isPending}>Record this track</button>
          </form>
          <section className="rounded-xl border bg-white p-4 text-sm">
            <h2 className="font-semibold">Recorded here</h2>
            <ul className="divide-y">
              {d.configured.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{c.subject} · {c.pathway} · {c.track}</span><button className={button} aria-label={`Remove ${c.subject} from ${c.track}`} disabled={remove.isPending} onClick={() => remove.mutate(c.id)}>Remove</button></li>)}
              {!d.configured.length && <li className="py-2 text-slate-500">Nothing yet.</li>}
            </ul>
          </section>
          {!!waiting.length && <p className="text-sm text-slate-600">{waiting.length} subject(s) without a track: {waiting.map((s) => s.subject).join(", ")}.</p>}
        </>
      )}
    </div>
  );
}
