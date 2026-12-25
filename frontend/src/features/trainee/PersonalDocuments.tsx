import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";
import { DocumentText, PublishedDocuments } from "./PublishedDocuments";
import { isPersonal, kindOf } from "./own-documents";
import { GuidedWriting } from "./GuidedWriting";
import { PageHeader } from "../../components/ui/Saas";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
export type Draft = { id?: string; type_code: string; title: string; body: string };
/** Work for learners. A lesson plan or a scheme is for the teacher. */
const FOR_LEARNERS = /WORKSHEET|ACTIVIT|ASSIGNMENT|EXAM|ASSESSMENT|QUESTION|REMEDIAL|ENRICHMENT|NOTES|GUIDE/;

export function PersonalDocumentsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My documents" meta="Private to you." />
      <PersonalDocuments />
    </div>
  );
}

export function PersonalDocuments() {
  const client = useQueryClient();
  // Keyed by person, so a shared device never shows the previous user's list.
  const me = useAuthStore((s) => s.user?.id), teacher = useAuthStore((s) => s.user?.role === "TEACHER" && !s.user.isIndependentTeacher);
  const [view, setView] = useState<"read" | "edit">("edit"), [search, setSearch] = useState("");
  const saved = useRef("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const types = useQuery({ queryKey: ["workspace-types", me], queryFn: workspaceApi.types });
  const documents = useQuery({ queryKey: ["workspace-documents", me], queryFn: workspaceApi.documents });
  const done = () => {
    void client.invalidateQueries({ queryKey: ["workspace-documents"] });
    setDraft(null);
  };
  const open = useMutation({
    mutationFn: workspaceApi.document,
    onSuccess: ({ id, type_code, title, body }) => show({ id, type_code, title, body }),
  });
  const show = (d: Draft) => { saved.current = JSON.stringify([d.title, d.body]); setView("read"); setDraft(d); };
  const save = useMutation({ mutationFn: workspaceApi.save, onSuccess: done });
  const download = useMutation({ mutationFn: ({ id, format, title }: { id: string; format: "pdf" | "word"; title: string }) => workspaceApi.downloadOwn(id, format, title, isPersonal(title)) });
  const source = useQuery({ queryKey: ["workspace-documents", me, draft?.id], queryFn: () => workspaceApi.document(draft!.id!), enabled: !!draft?.id, retry: false });
  const again = useMutation({
    mutationFn: () => {
      const c = source.data!.curriculum!;
      return workspaceApi.write({ type_code: draft!.type_code, grade: c.level === "DTE" || c.level.startsWith("PP") ? c.level : `Grade ${c.level.slice(1)}`, subject: c.subject, version: c.version ?? undefined, outcomes: c.outcomes.slice(0, 60), difficulty: "MIXED" });
    },
    onSuccess: (d) => { void client.invalidateQueries({ queryKey: ["workspace-documents"] }); show(d); },
  });
  const unsaved = !!draft && saved.current !== JSON.stringify([draft.title, draft.body]);
  const listed = (documents.data ?? []).filter((d) => `${d.title} ${d.type?.label}`.toLowerCase().includes(search.trim().toLowerCase()));
  const remove = useMutation({ mutationFn: workspaceApi.remove, onSuccess: done });
  const error = documents.error ?? types.error ?? open.error ?? save.error ?? remove.error ?? download.error ?? again.error;
  return (
    <section className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {apiErrorMessage(error, "Your documents could not be updated.")}
        </p>
      )}
      {draft?.id && view === "read" ? (
        <article aria-label="Document" className="space-y-3 rounded-xl border bg-white p-4">
          <h2 className="break-words text-lg font-semibold">{draft.title}</h2>
          {!!source.data?.curriculum && (
            <p className="text-xs text-slate-500">{source.data.curriculum.subject} · {source.data.curriculum.sub_strands.map((s) => s.sub_strand).join(", ")} · {source.data.curriculum.outcomes.length} outcome(s)</p>
          )}
          <DocumentText body={draft.body} />
          <div className="flex flex-wrap gap-2 border-t pt-3">
            <button className={button} onClick={() => setView("edit")}>Edit</button>
            <button className={button} disabled={download.isPending} onClick={() => download.mutate({ id: draft.id!, format: "pdf", title: draft.title })}>PDF to print</button>
            <button className={button} disabled={download.isPending} onClick={() => download.mutate({ id: draft.id!, format: "word", title: draft.title })}>Word</button>
            {teacher && FOR_LEARNERS.test(draft.type_code) && <Link className={button} to={`/teacher/assignments/new?from=${draft.id}`}>Give to a class</Link>}
            <button className={button} onClick={() => { setView("edit"); setDraft({ type_code: draft.type_code, title: `${draft.title} (copy)`.slice(0, 200), body: draft.body }); }}>Make a copy</button>
            {!!source.data?.curriculum && <button className={button} disabled={again.isPending} onClick={() => again.mutate()}>{again.isPending ? "Writing…" : "Write a new version"}</button>}
            <button className={button} onClick={() => setDraft(null)}>Close</button>
          </div>
        </article>
      ) : draft ? (
        <form
          aria-label="Document"
          className="space-y-3 rounded-xl border bg-white p-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(draft);
          }}
        >
          {!draft.id && (
            <label className="block text-sm">
              Type
              <select
                className={input}
                required
                value={draft.type_code}
                onChange={(e) => setDraft({ ...draft, type_code: e.target.value })}
              >
                <option value="">Choose a type</option>
                {types.data?.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-sm">
            Title
            <input
              className={input}
              required
              maxLength={200}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Text
            <textarea
              className={input}
              rows={12}
              maxLength={50000}
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button className={button} disabled={save.isPending || !draft.title.trim()}>
              {save.isPending ? "Saving…" : "Save"}
            </button>
            <button type="button" className={button} onClick={() => (!unsaved || window.confirm("Leave without saving?")) && setDraft(null)}>
              Cancel
            </button>
            {draft.id && (
              <button
                type="button"
                className={button}
                disabled={remove.isPending}
                onClick={() => window.confirm("Delete this document permanently?") && remove.mutate(draft.id!)}
              >
                Delete
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <button className={button} onClick={() => { setView("edit"); saved.current = JSON.stringify(["", ""]); setDraft({ type_code: "", title: "", body: "" }); }}>
            New document
          </button>
          <GuidedWriting onWritten={(d) => { void client.invalidateQueries({ queryKey: ["workspace-documents"] }); show(d); }} />
          {(documents.data?.length ?? 0) > 5 && <input type="search" aria-label="Search my documents" placeholder="Search my documents" className={input} value={search} onChange={(e) => setSearch(e.target.value)} />}
          {listed.length ? (
            <ul className="divide-y rounded-xl border bg-white">
              {listed.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{d.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {kindOf(d.title) ?? d.type?.label} · {new Date(d.updated_at).toLocaleDateString("en-KE")}
                    </p>
                  </div>
                  <button
                    className={button}
                    aria-label={`Open ${d.title}`}
                    disabled={open.isPending}
                    onClick={() => open.mutate(d.id)}
                  >
                    Open
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{documents.isLoading ? "Loading…" : search ? "No document matches." : "No documents yet."}</p>
          )}
          <PublishedDocuments />
        </>
      )}
    </section>
  );
}
