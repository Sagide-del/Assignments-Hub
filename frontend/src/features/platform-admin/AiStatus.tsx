import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { operationsApi } from "../../api/operations.api";
import { apiErrorMessage } from "../../api/axios";
import { PageHeader } from "../../components/ui/Saas";

/** What the server is set to. Opening this page sends nothing to the provider and costs nothing. */
export function AiStatus() {
  const query = useQuery({ queryKey: ["platform-ai-status"], queryFn: operationsApi.aiStatus }), d = query.data;
  return (
    <div className="space-y-5">
      <PageHeader title="AI provider status" meta="Read from the server's settings. Opening this page makes no AI request." />
      {query.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(query.error, "The AI status could not be loaded.")}</p>}
      {d && (
        <>
          <p role="status" className={`rounded-xl border p-4 text-sm ${d.ready ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
            {d.ready ? "Ready. Each generation still needs a budget and your confirmation." : `Not ready. Set these on the backend service in Railway, under Variables: ${d.missing.join(", ")}.`}
          </p>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {[["Provider", d.provider], ["Model", d.model], ["API key", d.key_present ? "Stored on the server" : "Missing"],
              ["Price per million tokens", `$${d.prices.input} in, $${d.prices.output} out${d.prices.confirmed ? "" : " (not confirmed)"}`]].map(([k, v]) => (
              <div key={k} className="rounded-xl border bg-white p-4"><dt className="text-slate-500">{k}</dt><dd className="mt-1 font-semibold">{v}</dd></div>
            ))}
          </dl>
          <ul className="divide-y rounded-xl border bg-white text-sm">
            {d.switches.map((s) => <li key={s.name} className="flex flex-wrap justify-between gap-2 p-4"><span>{s.label}<span className="block text-xs text-slate-500">{s.name}</span></span><b>{s.on ? "On" : "Off"}</b></li>)}
          </ul>
          <p className="text-sm"><Link className="underline" to="/platform/curriculum-registry?tab=generate">Open the AI Content Generator</Link> · <Link className="underline" to="/platform/curriculum-registry?tab=spending">See spending</Link></p>
        </>
      )}
    </div>
  );
}
