import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";

/** Reviewed platform documents published to this account. It takes no space when there are none. */
export function PublishedDocuments() {
  const me = useAuthStore((s) => s.user?.id);
  const [open, setOpen] = useState<string | null>(null);
  const list = useQuery({ queryKey: ["workspace-library", me], queryFn: workspaceApi.library, retry: false });
  const doc = useQuery({ queryKey: ["workspace-library", me, open], queryFn: () => workspaceApi.published(open!), enabled: !!open, retry: false });
  if (!Array.isArray(list.data) || !list.data.length) return null;
  return (
    <section aria-label="From Assignment Hub" className="mt-6 space-y-3">
      <h2 className="text-lg font-semibold">From Assignment Hub</h2>
      <ul className="divide-y rounded-xl border bg-white">
        {list.data.map((d) => (
          <li key={d.id} className="p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-medium">{d.title}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {d.subject} · {d.type.label}
                </p>
              </div>
              <button className={button} aria-expanded={open === d.id} aria-label={`Read ${d.title}`} onClick={() => setOpen(open === d.id ? null : d.id)}>
                {open === d.id ? "Close" : "Read"}
              </button>
            </div>
            {open === d.id &&
              (doc.error ? (
                <p role="alert" className="mt-3 text-sm text-red-700">{apiErrorMessage(doc.error, "This document could not be opened.")}</p>
              ) : (
                <div className="mt-3 whitespace-pre-wrap break-words text-sm">{doc.data?.body.replace(/^#{1,4}\s*/gm, "") ?? "Loading…"}</div>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}
