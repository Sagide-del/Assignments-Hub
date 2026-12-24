import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";
import { PublishedDocuments } from "./PublishedDocuments";
import { PageHeader } from "../../components/ui/Saas";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
type Draft = { id?: string; type_code: string; title: string; body: string };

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
  const me = useAuthStore((s) => s.user?.id);
  const [draft, setDraft] = useState<Draft | null>(null);
  const types = useQuery({ queryKey: ["workspace-types", me], queryFn: workspaceApi.types });
  const documents = useQuery({ queryKey: ["workspace-documents", me], queryFn: workspaceApi.documents });
  const done = () => {
    void client.invalidateQueries({ queryKey: ["workspace-documents"] });
    setDraft(null);
  };
  const open = useMutation({
    mutationFn: workspaceApi.document,
    onSuccess: ({ id, type_code, title, body }) => setDraft({ id, type_code, title, body }),
  });
  const save = useMutation({ mutationFn: workspaceApi.save, onSuccess: done });
  const remove = useMutation({ mutationFn: workspaceApi.remove, onSuccess: done });
  const error = documents.error ?? types.error ?? open.error ?? save.error ?? remove.error;
  return (
    <section className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {apiErrorMessage(error, "Your documents could not be updated.")}
        </p>
      )}
      {draft ? (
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
            <button type="button" className={button} onClick={() => setDraft(null)}>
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
          <button className={button} onClick={() => setDraft({ type_code: "", title: "", body: "" })}>
            New document
          </button>
          <GuidedWriting onWritten={(d) => { void client.invalidateQueries({ queryKey: ["workspace-documents"] }); setDraft(d); }} />
          {documents.data?.length ? (
            <ul className="divide-y rounded-xl border bg-white">
              {documents.data.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{d.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {d.type?.label} · {new Date(d.updated_at).toLocaleDateString("en-KE")}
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
            <p className="text-sm text-slate-500">{documents.isLoading ? "Loading…" : "No documents yet."}</p>
          )}
          <PublishedDocuments />
        </>
      )}
    </section>
  );
}

/** Shown only when the platform has switched guided writing on. The result is a private draft to edit. */
function GuidedWriting({ onWritten }: { onWritten: (draft: Draft) => void }) {
  const me = useAuthStore((s) => s.user);
  const trainee = me?.role === "TEACHER_TRAINEE";
  const [form, setForm] = useState({ type_code: "", grade: trainee ? "DTE" : "Grade 10", subject: "", topic: "", difficulty: "MIXED", method_area: "" });
  const choices = useQuery({ queryKey: ["trainee-choices", me?.id], queryFn: workspaceApi.choices, enabled: trainee });
  const options = useQuery({ queryKey: ["workspace-writing", me?.id], queryFn: workspaceApi.writing });
  const write = useMutation({
    mutationFn: () => workspaceApi.write({ ...form, method_area: (trainee && form.grade !== "DTE" && form.method_area) || undefined }),
    onSuccess: ({ id, type_code, title, body }) => onWritten({ id, type_code, title, body }),
  });
  if (!options.data?.types?.length) return null;
  const grades = trainee ? ["PP1", "PP2", ...Array.from({ length: 6 }, (_, i) => `Grade ${i + 1}`)] : Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`);
  return (
    <form
      aria-label="Write from the curriculum"
      className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        write.mutate();
      }}
    >
      <h2 className="font-semibold sm:col-span-2">Write from the curriculum</h2>
      <label className="block text-sm">
        Document type
        <select className={input} required value={form.type_code} onChange={(e) => setForm({ ...form, type_code: e.target.value })}>
          <option value="">Choose a type</option>
          {options.data.types.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Grade
        <select className={input} value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
          {trainee && <option value="DTE">Diploma course</option>}
          {grades.map((g) => <option key={g}>{g}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Subject
        <input className={input} required maxLength={120} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
      </label>
      <label className="block text-sm">
        Sub-strand or topic
        <input className={input} required maxLength={200} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
      </label>
      {trainee && form.grade !== "DTE" && !!choices.data?.chosen.learning_areas.length && (
        <label className="block text-sm sm:col-span-2">
          Teaching methods from (optional)
          <select className={input} value={form.method_area} onChange={(e) => setForm({ ...form, method_area: e.target.value })}>
            <option value="">None</option>
            {choices.data.chosen.learning_areas.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
      )}
      <button className={button} disabled={write.isPending}>{write.isPending ? "Writing…" : "Write a draft"}</button>
      {write.error && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">{apiErrorMessage(write.error, "The draft could not be written.")}</p>
      )}
    </form>
  );
}
