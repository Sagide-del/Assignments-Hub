import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { registryApi } from "../../api/curriculum-registry.api";
import { operationsApi } from "../../api/operations.api";

const n = (v: number) => v.toLocaleString("en-KE");
/** The owner's one decision on every KICD document held. Each grade is its own request, so it can stop and continue. */
export function ApproveHeld() {
  const client = useQueryClient();
  const totals = useQuery({ queryKey: ["platform-overview"], queryFn: operationsApi.overview });
  const [at, setAt] = useState(""), [done, setDone] = useState<{ approved: number; checking: number; older: number } | null>(null), [error, setError] = useState<unknown>(null);
  if (!totals.data?.outcomes) return null;
  const { outcomes, approved_outcomes: approved } = totals.data;
  if (!done && !at && !error && approved > outcomes * 0.9) return null;
  const run = async () => {
    setError(null);
    setDone(null);
    const sum = { approved: 0, checking: 0, older: 0 };
    try {
      for (const { fingerprint, level } of await registryApi.coverage()) {
        setAt(level);
        const scope = { fingerprint, level, action: "APPROVE" as const, sources: "yes" as const, held: "yes" as const };
        const { ready, excluded } = await registryApi.subjectCount(scope);
        if (ready) sum.approved += (await registryApi.reviewSubject({ ...scope, expected: ready, reason: "The platform owner approved every KICD document held here." })).outcomes;
        sum.checking += excluded.NEEDS_CHECKING ?? 0;
        sum.older += excluded.SOURCE_NOT_APPROVED ?? 0;
      }
      setDone(sum);
    } catch (e) {
      setError(e);
    }
    setAt("");
    for (const key of ["platform-overview", "curriculum-registry", "curriculum-status", "academic"]) void client.invalidateQueries({ queryKey: [key] });
  };
  return (
    <section aria-label="KICD curriculum" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
      {done ? (
        <p role="status">
          <b>{n(done.approved)} learning outcomes approved.</b> Teachers, learners and the generator can use them now.
          {!!done.checking && ` ${n(done.checking)} were left out because two readings of the document differ.`}
          {!!done.older && ` ${n(done.older)} belong to an older edition that KICD has replaced.`}
        </p>
      ) : (
        <>
          <p><b>{n(approved)} of {n(outcomes)} KICD learning outcomes are approved.</b> Until they are, schemes, notes and questions cannot follow the curriculum.</p>
          <button className="inline-flex min-h-11 items-center rounded-lg bg-[#101820] px-5 font-semibold text-white disabled:opacity-60" disabled={!!at} onClick={() => void run()}>
            {at ? `Approving ${at}…` : "Approve all KICD documents"}
          </button>
          <p className="text-xs text-slate-600">Recorded in your name. It takes about a minute; keep this page open.</p>
        </>
      )}
      {!!error && <p role="alert" className="text-red-700">{apiErrorMessage(error, "The approval stopped.")} What was approved is kept. Press the button to continue.</p>}
    </section>
  );
}
