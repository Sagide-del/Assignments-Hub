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
import { PageHeader } from "../../components/ui/Saas";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const issueText: Record<MathematicsIssue, string> = {
  UNRESOLVED: "No choice recorded",
  STEM_WITH_ESSENTIAL: "STEM learner with Essential",
  NOT_CONFIRMED: "Chosen by learner, not confirmed",
  NONE: "Confirmed",
};

export function MathematicsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Senior mathematics" meta="Which mathematics subject each Grade 10–12 learner takes." />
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
  const [editing, setEditing] = useState<MathematicsRow | null>(null);
  const [selection, setSelection] = useState<MathematicsSelection>("CORE_MATHEMATICS");
  const [reason, setReason] = useState("");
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
      {editing && (
        <form
          aria-label={`Set mathematics for ${editing.name}`}
          className="space-y-3 rounded-xl border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(editing);
          }}
        >
          <h2 className="text-lg font-semibold">{editing.name}</h2>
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
          {save.isError && (
            <p role="alert" className="text-sm text-red-700">
              {apiErrorMessage(save.error, "Could not save this change.")}
            </p>
          )}
          <div className="flex gap-2">
            <button className={button} disabled={save.isPending || reason.trim().length < 5}>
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
