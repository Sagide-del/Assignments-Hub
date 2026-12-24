import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi, type SchoolPeriod } from "../../api/workspace.api";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";

export const KINDS = { TERM: "School term", HOLIDAY: "Holiday", EXAM: "Examinations" } as const;
const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 text-xs font-semibold disabled:opacity-40";
const show = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });

/** Current and coming periods with the next deadlines. It takes no space when there are none. */
export function ComingUp() {
  const me = useAuthStore((s) => s.user), teacher = me?.role === "TEACHER";
  const q = useQuery({ queryKey: ["my-calendar", me?.id], queryFn: workspaceApi.myCalendar, enabled: !!me && !me.isIndependentTrial, retry: false, staleTime: 60_000 });
  const periods = (q.data?.periods ?? []).filter((p) => p.ends_on >= today()).slice(0, 3), deadlines = (q.data?.deadlines ?? []).slice(0, 5);
  if (!periods.length && !deadlines.length) return null;
  return (
    <section aria-label="Coming up" className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">Coming up</h2>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {periods.map((p) => <li key={`p${p.id}`} className="py-3">{p.name} <span className="text-xs text-slate-500">{KINDS[p.kind]} · {show(p.starts_on)} to {show(p.ends_on)}</span></li>)}
        {deadlines.map((d) => (
          <li key={d.id}>
            <Link className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2" to={teacher ? `/teacher/assignments/${d.id}/edit` : `/student/assignments/${d.id}`}>
              <span className="min-w-0 break-words">{d.title}</span>
              <span className="text-xs text-slate-500">{teacher ? `${d.grade} · ` : ""}{d.subject} · due {new Date(d.due).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const empty = { name: "", kind: "TERM" as SchoolPeriod["kind"], starts_on: "", ends_on: "" };
type Form = typeof empty & { id?: number; replaces_id?: number };
/** A school follows the platform calendar until it gives its own dates. */
export function SchoolCalendar() {
  const client = useQueryClient(), key = ["academic-calendar"];
  const calendar = useQuery({ queryKey: key, queryFn: workspaceApi.calendar, retry: false });
  const [form, setForm] = useState<Form>(empty);
  const done = (rows: SchoolPeriod[]) => { client.setQueryData(key, rows); setForm(empty); void client.invalidateQueries({ queryKey: ["my-calendar"] }); };
  const save = useMutation({ mutationFn: () => workspaceApi.savePeriod(form), onSuccess: done });
  const remove = useMutation({ mutationFn: workspaceApi.removePeriod, onSuccess: done });
  const set = (change: Partial<Form>) => setForm({ ...form, ...change }), error = calendar.error ?? save.error ?? remove.error;
  return (
    <div className="space-y-5">
      <PageHeader title="School calendar" meta="Terms, holidays and examinations. Your own dates apply to your school only." />
      {error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(error, "The calendar could not be changed.")}</p>}
      <ul className="divide-y rounded-xl border bg-white text-sm">
        {calendar.data?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
            <span>{p.name}<span className="block text-xs text-slate-500">{KINDS[p.kind]} · {show(p.starts_on)} to {show(p.ends_on)}{p.own ? " · your dates" : ""}</span></span>
            {p.own ? (
              <span className="flex gap-2">
                <button className={button} aria-label={`Edit ${p.name}`} onClick={() => setForm({ id: p.id, name: p.name, kind: p.kind, starts_on: p.starts_on, ends_on: p.ends_on })}>Edit</button>
                <button className={button} aria-label={`Remove ${p.name}`} disabled={remove.isPending} onClick={() => remove.mutate(p.id)}>{p.replaces_id ? "Use platform dates" : "Remove"}</button>
              </span>
            ) : <button className={button} aria-label={`Set our dates for ${p.name}`} onClick={() => setForm({ replaces_id: p.id, name: p.name, kind: p.kind, starts_on: p.starts_on, ends_on: p.ends_on })}>Set our dates</button>}
          </li>
        ))}
        {!calendar.data?.length && <li className="p-3 text-slate-500">{calendar.isLoading ? "Loading…" : "No dates entered."}</li>}
      </ul>
      <form aria-label="School period" className="grid gap-3 rounded-xl border bg-white p-4 text-sm font-medium sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label>Name<input className={input} required minLength={3} maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Kind<select className={input} disabled={!!form.replaces_id} value={form.kind} onChange={(e) => set({ kind: e.target.value as Form["kind"] })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>First day<input className={input} type="date" required value={form.starts_on} onChange={(e) => set({ starts_on: e.target.value })} /></label>
        <label>Last day<input className={input} type="date" required value={form.ends_on} onChange={(e) => set({ ends_on: e.target.value })} /></label>
        <div className="flex gap-2 sm:col-span-2">
          <button className={button} disabled={save.isPending}>{form.id || form.replaces_id ? "Save dates" : "Add dates"}</button>
          {(form.id || form.replaces_id) && <button type="button" className={button} onClick={() => setForm(empty)}>Cancel</button>}
        </div>
      </form>
    </div>
  );
}
