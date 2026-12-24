import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import {
  mathematicsApi,
  mathematicsLabel,
  type MathematicsIssue,
  type MathematicsRow,
  type MathematicsSelection,
} from "../../api/mathematics.api";
import { useAuthStore } from "../../store/auth.store";
import { SchoolLearnerSubjects } from "../student/SubjectSelection";
import { PageHeader } from "../../components/ui/Saas";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const MAX_BULK = 200;
const issueText: Record<MathematicsIssue, string> = {
  UNRESOLVED: "No choice recorded",
  STEM_WITH_ESSENTIAL: "STEM with Essential, please check",
  NOT_CONFIRMED: "Chosen by learner, not confirmed",
  NONE: "Confirmed",
};

export function MathematicsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Senior subjects" meta="The mathematics subject, track and electives each Grade 10–12 learner takes." />
      <MathematicsReconciliation />
    </div>
  );
}

/** Viewing changes nothing. Each correction needs a reason and is recorded. */
export function MathematicsReconciliation({ showSchool = false }: { showSchool?: boolean }) {
  const client = useQueryClient();
  const me = useAuthStore((s) => s.user?.id);
  const [issue, setIssue] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<MathematicsRow | "SELECTED" | null>(null);
  // Kept across pages and searches, so a whole class can be gathered first.
  const [picked, setPicked] = useState<Map<number, MathematicsRow>>(new Map());
  const [selection, setSelection] = useState<MathematicsSelection>("CORE_MATHEMATICS");
  const [reason, setReason] = useState("");
  const [subjectsOf, setSubjectsOf] = useState<MathematicsRow | null>(null);
  const params = { page, ...(issue ? { issue } : {}), ...(search.trim() ? { search: search.trim() } : {}) };
  const report = useQuery({ queryKey: ["mathematics-report", me, params], queryFn: () => mathematicsApi.report(params) });
  const save = useMutation({
    mutationFn: (row: MathematicsRow) =>
      mathematicsApi.correct(row.student_id, { selection, expectedVersion: row.version, reason: reason.trim() }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["mathematics-report"] });
      setEditing(null);
    },
  });
  const bulk = useMutation({
    mutationFn: async (rows: MathematicsRow[]) => ({
      rows,
      ...(await mathematicsApi.correctMany({
        selection,
        reason: reason.trim(),
        learners: rows.map((r) => ({ student_id: r.student_id, expectedVersion: r.version })),
      })),
    }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["mathematics-report"] });
      setPicked(new Map());
      setEditing(null);
    },
  });
  const pick = (rows: MathematicsRow[], on: boolean) => {
    const next = new Map(picked);
    for (const r of rows)
      if (!on) next.delete(r.student_id);
      else if (next.size < MAX_BULK) next.set(r.student_id, r);
    setPicked(next);
  };
  const items = report.data?.items ?? [];
  const allPicked = items.length > 0 && items.every((r) => picked.has(r.student_id));
  const saving = editing === "SELECTED" ? bulk : save;
  const heading = editing === "SELECTED" ? `${picked.size} selected learner(s)` : editing?.name;
  const count = (i: MathematicsIssue) =>
    (report.data?.summary ?? []).filter((s) => s.issue === i).reduce((n, s) => n + s.learners, 0);
  const unlabelled = report.data?.assignments.find((a) => a.form === "UNSPECIFIED")?.assignments ?? 0;
  return (
    <div className="space-y-4">
      {report.data && (
        <p className="text-sm text-slate-600">
          {(Object.keys(issueText) as MathematicsIssue[]).map((i) => `${issueText[i]}: ${count(i)}`).join(" · ")}
          {unlabelled > 0 && ` · ${unlabelled} senior assignment(s) say only “Mathematics” and were left as they are`}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <label className="text-xs font-medium">
          Show
          <select
            className={input}
            value={issue}
            onChange={(e) => {
              setIssue(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All senior learners</option>
            {Object.entries(issueText).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Search name or admission number
          <input
            type="search"
            className={input}
            maxLength={100}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button
          className={button}
          disabled={!picked.size}
          onClick={() => {
            bulk.reset();
            setEditing("SELECTED");
            setReason("");
            setSelection("CORE_MATHEMATICS");
          }}
        >
          Set mathematics for {picked.size} selected
        </button>
        {picked.size > 0 && (
          <button className={button} onClick={() => setPicked(new Map())}>
            Clear selection
          </button>
        )}
        {picked.size >= MAX_BULK && <span>Up to {MAX_BULK} learners at a time.</span>}
        {bulk.data && (
          <div role="status">
            Updated {bulk.data.updated.length}.
            {bulk.data.skipped.length > 0 && (
              <ul className="list-disc pl-5 text-red-700">
                {bulk.data.skipped.map((s) => (
                  <li key={s.student_id}>
                    {bulk.data.rows.find((r) => r.student_id === s.student_id)?.name}: {s.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        {report.isLoading ? (
          <p className="p-4 text-sm">Loading…</p>
        ) : report.error ? (
          <p role="alert" className="p-4 text-sm text-red-700">
            {apiErrorMessage(report.error, "Could not load the mathematics report.")}
          </p>
        ) : !report.data?.items.length ? (
          <p className="p-4 text-sm text-slate-500">No matching learners.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th scope="col" className="p-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    aria-label="Select everyone on this page"
                    checked={allPicked}
                    onChange={(e) => pick(items, e.target.checked)}
                  />
                </th>
                {["Learner", "Pathway", "Mathematics", "State", "Change"].map((h) => (
                  <th key={h} scope="col" className="p-3 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.data.items.map((row) => (
                <tr key={row.student_id} className="border-t align-top">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      aria-label={`Select ${row.name}`}
                      checked={picked.has(row.student_id)}
                      onChange={(e) => pick([row], e.target.checked)}
                    />
                  </td>
                  <td className="p-3">
                    <p className="font-medium">{row.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {[row.grade, row.admission_number, showSchool ? row.school : null].filter(Boolean).join(" · ")}
                    </p>
                  </td>
                  <td className="p-3">{row.pathway ?? "Not set"}</td>
                  <td className="p-3">{mathematicsLabel[row.selection]}</td>
                  <td className="p-3">{issueText[row.issue]}</td>
                  <td className="p-3">
                    <button
                      className={button}
                      aria-label={`Set mathematics for ${row.name}`}
                      onClick={() => {
                        save.reset();
                        setEditing(row);
                        setReason("");
                        setSelection(row.selection === "PENDING_SELECTION" ? "CORE_MATHEMATICS" : row.selection);
                      }}
                    >
                      Set
                    </button>
                    {!showSchool && (
                      <button className={`${button} ml-2`} aria-label={`Set electives for ${row.name}`} onClick={() => setSubjectsOf(row)}>Electives</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {report.data && (page > 1 || report.data.total > report.data.pageSize) && (
        <div className="flex items-center gap-3 text-sm">
          <button className={button} disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          Page {page}
          <button
            className={button}
            disabled={page * report.data.pageSize >= report.data.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {subjectsOf && <SchoolLearnerSubjects key={subjectsOf.student_id} learner={{ id: subjectsOf.student_id, name: subjectsOf.name, grade: Number(/\d+/.exec(subjectsOf.grade ?? "")?.[0]) }} onDone={() => { setSubjectsOf(null); void client.invalidateQueries({ queryKey: ["mathematics-report"] }); }} />}
      {editing && (
        <form
          aria-label={`Set mathematics for ${heading}`}
          className="space-y-3 rounded-xl border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (editing === "SELECTED") bulk.mutate([...picked.values()]);
            else save.mutate(editing);
          }}
        >
          <h2 className="text-lg font-semibold">{heading}</h2>
          <label className="block text-sm">
            Mathematics subject
            <select
              className={input}
              value={selection}
              onChange={(e) => setSelection(e.target.value as MathematicsSelection)}
            >
              {Object.entries(mathematicsLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Reason
            <input className={input} required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          {saving.isError && (
            <p role="alert" className="text-sm text-red-700">
              {apiErrorMessage(saving.error, "Could not save this change.")}
            </p>
          )}
          <div className="flex gap-2">
            <button className={button} disabled={saving.isPending || (editing === "SELECTED" && !picked.size) || reason.trim().length < 5}>
              Save
            </button>
            <button type="button" className={button} onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
