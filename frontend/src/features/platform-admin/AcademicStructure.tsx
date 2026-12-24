import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { academicApi } from "../../api/academic.api";
import { apiErrorMessage } from "../../api/axios";
import { PageHeader } from "../../components/ui/Saas";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";

/** Levels, grades, pathways, tracks and subjects as customers see them. */
export function AcademicStructure() {
  const client = useQueryClient(), query = useQuery({ queryKey: ["academic", "structure"], queryFn: academicApi.structure });
  const show = useMutation({ mutationFn: (t: { id: number; on: boolean }) => academicApi.showTrack(t.id, t.on), onSuccess: () => void client.invalidateQueries({ queryKey: ["academic"] }) });
  const d = query.data, error = query.error ?? show.error;
  return (
    <div className="space-y-5">
      <PageHeader title="Levels, pathways & tracks" meta="What people can choose when they register or set up their subjects." />
      {error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, "The academic structure could not be loaded.")}</p>}
      {query.isLoading && <p role="status" className="text-sm">Loading…</p>}
      {d && (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Pathways and tracks</h2>
            {!d.pathways.length && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No pathways are set up, so senior learners cannot choose one.</p>}
            <div className="grid gap-3 lg:grid-cols-3">
              {d.pathways.map((p) => (
                <article key={p.name} className="rounded-xl border bg-white p-4 text-sm">
                  <h3 className="font-semibold">{p.name}</h3>
                  {!p.tracks.some((t) => t.isPublished) && <p role="alert" className="mt-2 text-amber-900">No track is shown, so learners cannot finish choosing this pathway.</p>}
                  <ul className="divide-y">
                    {p.tracks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                        <span>{t.name}{!t.isPublished && <span className="block text-xs text-slate-500">Hidden from learners</span>}</span>
                        <button className={button} disabled={show.isPending} aria-label={`${t.isPublished ? "Hide" : "Show"} ${t.name}`} onClick={() => show.mutate({ id: t.id, on: !t.isPublished })}>{t.isPublished ? "Hide" : "Show"}</button>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="text-sm text-slate-600">
              <Link className="underline" to="/platform/subject-combinations">Ministry subject combinations</Link> · <Link className="underline" to="/platform/curriculum-registry?tab=placements">Record a subject's track</Link>
            </p>
          </section>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Levels and subjects</h2>
            <div className="divide-y rounded-xl border bg-white text-sm">
              {d.levels.map((l) => (
                <details key={l.code} className="px-4">
                  <summary className="min-h-11 cursor-pointer py-3">
                    <b>{l.label}</b> <span className="text-slate-500">· {l.stage} · {l.subjects.length ? `${l.subjects.length} subjects` : "no subjects loaded"}{l.combinations ? ` · ${l.combinations} ministry combinations` : ""}</span>
                  </summary>
                  <p className="pb-3 text-slate-700">{l.subjects.join(", ") || "Import the curriculum to load this level's subjects."}</p>
                </details>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
