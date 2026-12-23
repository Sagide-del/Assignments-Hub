import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { PageHeader } from "../../components/ui/Saas";
import {
  registryApi,
  type RegistryRecord,
  type ReviewAction,
  type ReviewEntity,
  type ReviewStatus,
} from "../../api/curriculum-registry.api";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const tabs = [
  ["coverage", "Coverage"],
  ["COURSE", "Subjects"],
  ["EDITION", "Source documents"],
  ["CANDIDATE", "Outcome candidates"],
  ["gaps", "Gaps & issues"],
] as const;
type Tab = (typeof tabs)[number][0];
const statusText: Record<ReviewStatus, string> = {
  PENDING: "Not approved",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
const actionText: Record<ReviewAction, string> = {
  APPROVE: "Approve",
  REJECT: "Reject",
  CORRECT: "Save corrections",
  WITHDRAW: "Withdraw",
  REOPEN: "Reopen",
};
const actionsFor: Record<ReviewStatus, ReviewAction[]> = {
  PENDING: ["APPROVE", "REJECT"],
  APPROVED: ["WITHDRAW"],
  REJECTED: ["REOPEN"],
  WITHDRAWN: ["REOPEN"],
};
const fields: Record<ReviewEntity, [string, string][]> = {
  COURSE: [["label", "Corrected subject name"], ["pathway", "Pathway"], ["notes", "Notes"]],
  EDITION: [["title", "Corrected title"], ["year", "Edition year"], ["notes", "Notes"]],
  CANDIDATE: [["strand", "Strand"], ["subStrand", "Sub-strand"], ["outcome", "Learning outcome"], ["notes", "Notes"]],
};
const gapText: Record<string, string> = {
  COURSE_WITHOUT_SOURCE: "Subject has no source document",
  COURSE_WITHOUT_CANDIDATES: "Subject has no outcome candidates",
  EDITION_INCOMPLETE: "Document could not be fully read",
  PAGE_COUNT_MISMATCH: "Page counts differ",
  SHARED_DOCUMENT: "Several listings share one document",
  DOCUMENT_NOT_LISTED: "Document has no listing",
};
// Source links come from imported data, so only web addresses become links.
const webUrl = (value: string) => (/^https?:\/\//i.test(value) ? value : undefined);

interface Row {
  record: RegistryRecord;
  title: string;
  meta: string;
  source?: string;
}

export function CurriculumRegistry() {
  const [tab, setTab] = useState<Tab>("coverage");
  const [level, setLevel] = useState("");
  const [open, setOpen] = useState<{ type: ReviewEntity; row: Row } | null>(null);
  const coverage = useQuery({ queryKey: ["curriculum-registry", "coverage"], queryFn: registryApi.coverage });
  const levels = [...new Set((coverage.data ?? []).map((c) => c.level))];
  return (
    <div className="space-y-5">
      <PageHeader
        title="Curriculum registry"
        meta="Imported source records. Nothing here reaches learners or AI generation until it is approved."
      />
      <nav className="flex flex-wrap gap-2" aria-label="Registry sections">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={`${button} ${tab === id ? "border-[#101820] bg-[#101820] text-white" : "bg-white"}`}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "coverage" ? (
        <Panel query={coverage} empty={!coverage.data?.length} emptyText="No curriculum has been imported yet.">
          <Table head={["Level", "Stage", "Subjects", "With a source", "Approved"]}>
            {coverage.data?.map((c) => (
              <tr key={c.fingerprint + c.level} className="border-t">
                <td className="p-3">
                  <button
                    className="min-h-11 font-semibold underline"
                    onClick={() => {
                      setLevel(c.level);
                      setTab("COURSE");
                    }}
                  >
                    {c.level}
                  </button>
                </td>
                <td className="p-3">{c.stage}</td>
                <td className="p-3">{c.courses}</td>
                <td className="p-3">{c.with_source}</td>
                <td className="p-3">{c.approved}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : tab === "gaps" ? (
        <Gaps />
      ) : (
        <Records
          key={tab}
          type={tab}
          level={level}
          levels={levels}
          onLevel={setLevel}
          onOpen={(row) => setOpen({ type: tab, row })}
        />
      )}
      {open && <Review type={open.type} row={open.row} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Panel({
  query,
  empty,
  emptyText,
  children,
}: {
  query: { isLoading: boolean; error: unknown };
  empty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      {query.isLoading ? (
        <p className="p-4 text-sm">Loading…</p>
      ) : query.error ? (
        <p role="alert" className="p-4 text-sm text-red-700">
          {apiErrorMessage(query.error, "Could not load the curriculum registry.")}
        </p>
      ) : empty ? (
        <p className="p-4 text-sm text-slate-500">{emptyText}</p>
      ) : (
        children
      )}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs text-slate-500">
        <tr>
          {head.map((h) => (
            <th key={h} scope="col" className="p-3 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Pages({ page, last, onChange }: { page: number; last: boolean; onChange: (page: number) => void }) {
  if (page === 1 && last) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <button className={`${button} bg-white`} disabled={page === 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      Page {page}
      <button className={`${button} bg-white`} disabled={last} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
}

function Records({
  type,
  level,
  levels,
  onLevel,
  onOpen,
}: {
  type: ReviewEntity;
  level: string;
  levels: string[];
  onLevel: (level: string) => void;
  onOpen: (row: Row) => void;
}) {
  const [status, setStatus] = useState("");
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(1);
  const byLevel = type !== "EDITION";
  const subjects = useQuery({
    queryKey: ["curriculum-registry", "subjects", level],
    queryFn: () => registryApi.subjects({ level }),
    enabled: byLevel && !!level,
  });
  const names = new Map((subjects.data ?? []).map((s) => [s.id, s.label]));
  const filters = {
    page,
    ...(status ? { status } : {}),
    ...(byLevel && level ? { level } : {}),
    ...(byLevel && level && subject ? { subject } : {}),
  };
  const query = useQuery({
    queryKey: ["curriculum-registry", type, filters],
    queryFn: async (): Promise<{ total: number; pageSize: number; rows: Row[] }> => {
      if (type === "COURSE") {
        const r = await registryApi.courses(filters);
        return {
          ...r,
          rows: r.items.map((c) => ({
            record: c,
            title: `${c.level} · ${c.details.label ?? c.subject}`,
            meta: `${c.sources.length} source document(s) · ${c.candidates} candidate(s)`,
          })),
        };
      }
      if (type === "EDITION") {
        const r = await registryApi.editions(filters);
        return {
          ...r,
          rows: r.items.map((e) => ({
            record: e,
            title: e.details.title ?? e.title ?? e.listings[0]?.label ?? e.id,
            meta: `${e.pages ? `${e.pages} pages` : "Page count unknown"} · source ${e.source_state}`,
            source: webUrl(e.preview_url),
          })),
        };
      }
      const r = await registryApi.candidates(filters);
      return {
        ...r,
        rows: r.items.map((c) => ({
          record: c,
          title: c.details.outcome ?? `Extracted cue: ${c.action_hint}`,
          meta: `${c.level} · ${c.subject} · page ${c.page_no}`,
          source: webUrl(c.preview_url),
        })),
      };
    },
  });
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {byLevel && (
          <label className="text-xs font-medium">
            Level
            <select
              className={input}
              value={level}
              onChange={(e) => {
                onLevel(e.target.value);
                setSubject("");
                setPage(1);
              }}
            >
              <option value="">All levels</option>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        )}
        {byLevel && level && (
          <label className="text-xs font-medium">
            Subject
            <select
              className={input}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All subjects</option>
              {[...names].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-xs font-medium">
          Status
          <select
            className={input}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(statusText).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Panel query={query} empty={!query.data?.rows.length} emptyText="No matching records.">
        <Table head={["Record", "Status", "Review"]}>
          {query.data?.rows.map((row) => (
            <tr key={row.record.fingerprint + row.record.id} className="border-t align-top">
              <td className="p-3">
                <p className="break-words font-medium">{row.title}</p>
                <p className="mt-1 text-xs text-slate-500">{row.meta}</p>
              </td>
              <td className="p-3">{statusText[row.record.status]}</td>
              <td className="p-3">
                <button className={button} aria-label={`Review ${row.title}`} onClick={() => onOpen(row)}>
                  Review
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && (
        <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />
      )}
    </>
  );
}

function Gaps() {
  const [page, setPage] = useState(1);
  const [issuePage, setIssuePage] = useState(1);
  const gaps = useQuery({ queryKey: ["curriculum-registry", "gaps", page], queryFn: () => registryApi.gaps(page) });
  const issues = useQuery({
    queryKey: ["curriculum-registry", "issues", issuePage],
    queryFn: () => registryApi.issues(issuePage),
  });
  return (
    <>
      <h2 className="text-lg font-semibold">Found in the imported records</h2>
      <Panel query={gaps} empty={!gaps.data?.items.length} emptyText="No gaps found.">
        <Table head={["Problem", "Record"]}>
          {gaps.data?.items.map((g) => (
            <tr key={g.fingerprint + g.kind + g.id} className="border-t">
              <td className="p-3">{gapText[g.kind] ?? g.kind}</td>
              <td className="break-words p-3">{g.label}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {gaps.data && <Pages page={page} last={page * gaps.data.pageSize >= gaps.data.total} onChange={setPage} />}
      <h2 className="text-lg font-semibold">Noted by the source package</h2>
      <Panel query={issues} empty={!issues.data?.items.length} emptyText="No issues recorded.">
        <Table head={["Area", "Concern", "Suggested resolution"]}>
          {issues.data?.items.map((i) => (
            <tr key={i.fingerprint + i.id} className="border-t align-top">
              <td className="p-3">{i.source_area}</td>
              <td className="p-3">{i.concern}</td>
              <td className="p-3">{i.resolution}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {issues.data && (
        <Pages page={issuePage} last={issues.data.items.length < issues.data.pageSize} onChange={setIssuePage} />
      )}
    </>
  );
}

function Review({ type, row, onClose }: { type: ReviewEntity; row: Row; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const { record } = row;
  const client = useQueryClient();
  const [details, setDetails] = useState<Record<string, string>>(record.details);
  const [reason, setReason] = useState("");
  const [rights, setRights] = useState(false);
  const history = useQuery({
    queryKey: ["curriculum-registry", "history", type, record.fingerprint, record.id],
    queryFn: () => registryApi.history(type, record.fingerprint, record.id),
  });
  const changed = Object.fromEntries(
    fields[type]
      .map(([k]) => [k, details[k] ?? ""] as const)
      .filter(([k, v]) => v.trim() !== (record.details[k] ?? "")),
  );
  const dirty = Object.keys(changed).length > 0;
  const decide = useMutation({
    mutationFn: (action: ReviewAction) =>
      registryApi.review({
        type,
        fingerprint: record.fingerprint,
        id: record.id,
        action,
        expectedVersion: record.version,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(action === "CORRECT" ? { corrections: changed } : {}),
        ...(type === "EDITION" && action === "APPROVE" ? { rightsConfirmed: rights } : {}),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["curriculum-registry"] });
      onClose();
    },
  });
  const editable = record.status === "PENDING" || record.status === "APPROVED";
  const blocked = (action: ReviewAction) => {
    if (decide.isPending || dirty) return true;
    if (action !== "APPROVE") return !reason.trim();
    return type === "EDITION" && (!rights || !reason.trim());
  };
  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-label="Curriculum review"
      className="max-h-[90vh] w-[min(760px,95vw)] rounded-xl p-0 backdrop:bg-slate-900/50"
    >
      <section className="space-y-4 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold">{row.title}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {row.meta} · {statusText[record.status]}
            </p>
            {record.reason && <p className="mt-1 text-sm">Last reason: {record.reason}</p>}
          </div>
          <button className={button} onClick={onClose}>
            Close
          </button>
        </div>
        {row.source && (
          <a className="text-sm font-semibold underline" href={row.source} target="_blank" rel="noopener noreferrer">
            Open source document
          </a>
        )}
        {fields[type].map(([k, label]) => (
          <label key={k} className="block text-sm">
            {label}
            <textarea
              className={input}
              rows={k === "outcome" ? 3 : 1}
              maxLength={4000}
              disabled={!editable}
              value={details[k] ?? ""}
              onChange={(e) => setDetails({ ...details, [k]: e.target.value })}
            />
          </label>
        ))}
        {editable && (
          <button
            className={button}
            disabled={!dirty || decide.isPending}
            onClick={() => decide.mutate("CORRECT")}
          >
            {actionText.CORRECT}
          </button>
        )}
        {record.status === "APPROVED" && (
          <p className="text-xs text-slate-500">Saving corrections removes approval until it is approved again.</p>
        )}
        <label className="block text-sm">
          {type === "EDITION" && record.status === "PENDING" ? "Reason or basis for usage rights" : "Reason"}
          <textarea className={input} rows={2} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {type === "EDITION" && record.status === "PENDING" && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
            I have confirmed that we may use this document
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {actionsFor[record.status].map((action) => (
            <button key={action} className={button} disabled={blocked(action)} onClick={() => decide.mutate(action)}>
              {actionText[action]}
            </button>
          ))}
        </div>
        {dirty && <p className="text-xs text-slate-500">Save your corrections before making a decision.</p>}
        {decide.error && (
          <p role="alert" className="text-sm text-red-700">
            {apiErrorMessage(decide.error, "Could not save this decision.")}
          </p>
        )}
        <h3 className="font-semibold">Review history</h3>
        {history.error ? (
          <p role="alert" className="text-sm text-red-700">
            {apiErrorMessage(history.error, "Could not load the history.")}
          </p>
        ) : history.data?.events.length ? (
          <ol className="divide-y rounded-lg border text-sm">
            {history.data.events.map((e) => (
              <li key={e.id} className="p-3">
                <p>
                  {statusText[e.from_status]} → {statusText[e.to_status]} · {e.actor_name} ·{" "}
                  {new Date(e.created_at).toLocaleString("en-KE")}
                </p>
                {e.reason && <p className="mt-1 text-slate-500">{e.reason}</p>}
                {Object.entries(e.changes).map(([k, v]) =>
                  typeof v === "boolean" ? null : (
                    <p key={k} className="mt-1 break-words text-xs text-slate-500">
                      {k}: {v.from ?? "empty"} → {v.to ?? "empty"}
                    </p>
                  ),
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">{history.isLoading ? "Loading…" : "No decisions yet."}</p>
        )}
      </section>
    </dialog>
  );
}
