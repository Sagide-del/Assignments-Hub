import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceApi, type PersonalDocument } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";

export const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm font-normal";
export const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40";
export const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-[#101820] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

/** The person's documents whose title starts with `prefix`, with saving that returns the document's id. */
export function useOwnDocuments(prefix: string) {
  const me = useAuthStore((s) => s.user?.id), client = useQueryClient();
  const all = useQuery({ queryKey: ["workspace-documents", me], queryFn: workspaceApi.documents });
  const refresh = () => client.invalidateQueries({ queryKey: ["workspace-documents"] });
  const save = useMutation({
    mutationFn: async (d: { id?: string; type_code: string; title: string; body: string }) => {
      const { data } = await workspaceApi.save({ ...d, title: d.title.slice(0, 200) });
      return data as PersonalDocument;
    },
    onSuccess: refresh,
  });
  return { all, list: (all.data ?? []).filter((d) => d.title.startsWith(prefix)), save };
}

/** Unsaved writing survives a change of section or a reload, in this browser tab only. */
export function useDraft<T>(name: string, empty: T) {
  const me = useAuthStore((s) => s.user?.id), key = `trainee-draft:${me}:${name}`;
  const [value, setValue] = useState<T>(() => { try { return { ...empty, ...JSON.parse(sessionStorage.getItem(key) ?? "{}") }; } catch { return empty; } });
  useEffect(() => { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is blocked */ } }, [key, value]);
  return [value, setValue] as const;
}

/** Seconds that keep counting correctly when the tab sleeps. */
export function useStopwatch() {
  const [state, setState] = useState<{ since: number | null; before: number }>({ since: null, before: 0 }), [, tick] = useState(0);
  useEffect(() => {
    if (state.since === null) return;
    const id = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, [state.since]);
  const seconds = Math.floor(state.before + (state.since === null ? 0 : (Date.now() - state.since) / 1000));
  return {
    seconds, running: state.since !== null,
    start: () => setState((s) => (s.since === null ? { ...s, since: Date.now() } : s)),
    pause: () => setState((s) => (s.since === null ? s : { since: null, before: s.before + (Date.now() - s.since) / 1000 })),
    reset: () => setState({ since: null, before: 0 }),
  };
}
export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
