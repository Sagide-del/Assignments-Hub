import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi, type PublishedDetail, type PublishedDocument } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";

/** One request serves every part of the workspace. */
export function usePublished(component?: string | string[], audience?: "LEARNERS") {
  const me = useAuthStore((s) => s.user?.id);
  const list = useQuery({
    queryKey: ["workspace-library", me, audience ?? "OWN"],
    queryFn: () => workspaceApi.library(audience && { audience }),
    retry: false, staleTime: 60_000,
  });
  const wanted = component && [component].flat();
  const rows = Array.isArray(list.data) ? list.data : [];
  return rows.filter((d) => !wanted || d.places.some((p) => (p.component ? wanted.includes(p.component) : wanted.includes("documents"))));
}

/**
 * Reviewed resources published to this account, all of them or those sent to one part of the workspace.
 * It takes no space when there are none.
 */
export function PublishedDocuments({ component, title = "From Assignment Hub", audience, rows, action }: {
  component?: string | string[]; title?: string; audience?: "LEARNERS"; rows?: PublishedDocument[]; action?: (d: PublishedDocument) => ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const found = usePublished(component, audience);
  const list = rows ?? found;
  if (!list.length) return null;
  return (
    <section aria-label={title} className="mt-6 space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="divide-y rounded-xl border bg-white">
        {list.map((d) => (
          <li key={d.id} className="p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{d.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {d.subject} · {d.type.label}
                  {d.progress?.status === "COMPLETED" ? " · Done" : d.progress ? " · Started" : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {action?.(d)}
                <button className={button} aria-expanded={open === d.id} aria-label={`Read ${d.title}`} onClick={() => setOpen(open === d.id ? null : d.id)}>
                  {open === d.id ? "Close" : "Read"}
                </button>
              </div>
            </div>
            {open === d.id && <Reader id={d.id} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A document as its readers see it. */
export function DocumentText({ body }: { body: string }) {
  return (
    <div className="space-y-1 break-words text-sm">
      {body.split("\n").map((line, i) => {
        const heading = /^#{1,4}\s+(.*)$/.exec(line);
        return heading ? <h3 key={i} className="pt-3 font-semibold">{heading[1]}</h3> : line.trim() ? <p key={i} className="whitespace-pre-wrap">{line}</p> : null;
      })}
    </div>
  );
}

function Reader({ id }: { id: string }) {
  const me = useAuthStore((s) => s.user);
  const doc = useQuery({ queryKey: ["workspace-document", me?.id, id], queryFn: () => workspaceApi.published(id), retry: false });
  if (doc.error) return <p role="alert" className="mt-3 text-sm text-red-700">{apiErrorMessage(doc.error, "This document could not be opened.")}</p>;
  if (!doc.data) return <p role="status" className="mt-3 text-sm">Loading…</p>;
  const d = doc.data, tools = d.places.flatMap((p) => (p.open?.route ? [p.open] : []));
  return (
    <div className="mt-3 space-y-4">
      <DocumentText body={d.body} />
      {!!d.curriculum?.sub_strands.length && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">What this covers</summary>
          <p className="mt-2 text-slate-600">{d.curriculum.sub_strands.map((s) => `${s.strand}: ${s.sub_strand}`).join("; ")}</p>
          <ul className="mt-1 list-disc pl-5 text-slate-600">{d.curriculum.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
        </details>
      )}
      {me?.role === "STUDENT" && tools.map((t) => <Link key={t.route} className={button} to={t.route!}>Open {t.label}</Link>)}
      {(me?.role === "STUDENT" || me?.role === "TEACHER_TRAINEE") && <Finish doc={d} />}
    </div>
  );
}

const PRACTICAL = ["LABORATORY_ACTIVITY", "PRACTICAL_ACTIVITY"];
/** The reader's own record. Practical work also asks what was found. */
function Finish({ doc }: { doc: PublishedDetail }) {
  const client = useQueryClient();
  const [evidence, setEvidence] = useState(doc.progress?.evidence ?? "");
  const practical = PRACTICAL.includes(doc.type_code), done = doc.progress?.status === "COMPLETED";
  const save = useMutation({
    mutationFn: (status: "STARTED" | "COMPLETED") => workspaceApi.progress(doc.id, { status, ...(practical && evidence.trim() ? { evidence: evidence.trim() } : {}) }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["workspace-library"] });
      void client.invalidateQueries({ queryKey: ["workspace-document"] });
      void client.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });
  return (
    <div className="space-y-2">
      {practical && (
        <label className="block text-sm font-medium">
          What I did and found
          <textarea className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm font-normal" rows={4} maxLength={5000} value={evidence} onChange={(e) => setEvidence(e.target.value)} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {practical && <button className={button} disabled={save.isPending || !evidence.trim()} onClick={() => save.mutate("STARTED")}>Save my notes</button>}
        {done ? <span className="text-sm">Done</span> : (
          <button className={button} disabled={save.isPending || (practical && !evidence.trim())} onClick={() => save.mutate("COMPLETED")}>Mark as done</button>
        )}
        {save.isSuccess && <span role="status" className="text-xs text-slate-500">Saved.</span>}
      </div>
      {save.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "This could not be saved.")}</p>}
    </div>
  );
}
