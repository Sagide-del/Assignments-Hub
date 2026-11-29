import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiErrorMessage } from "../../api/axios";
import { PlatformBilling as SchoolBilling } from "./SchoolBilling";
import { date, Pager, Status, type PaymentRegister } from "./Operations";
export function PlatformBilling() {
  const [kind, setKind] = useState("learner");
  const [page, setPage] = useState(1);
  const [manual, setManual] = useState(false);
  const query = useQuery({
    queryKey: ["operations-payments", kind, page],
    queryFn: () =>
      api
        .get<PaymentRegister>("/platform/operations/payments", {
          params: { kind, page },
        })
        .then((r) => r.data),
  });
  if (manual)
    return (
      <div>
        <button
          className="mb-4 rounded border px-4 py-2"
          onClick={() => setManual(false)}
        >
          ← Payment register
        </button>
        <SchoolBilling />
      </div>
    );
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Payments & subscriptions</h1>
          <p className="mt-1 text-sm text-slate-500">
            Recorded collections, payment references and current access expiry.
          </p>
        </div>
        <button
          className="rounded-lg border bg-white px-4 py-2 text-sm"
          onClick={() => setManual(true)}
        >
          School invoices & verification
        </button>
      </header>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {["learner", "teacher", "school"].map((key) => (
          <div key={key} className="rounded-xl border bg-white p-4">
            <p className="text-sm capitalize text-slate-500">
              {key} · confirmed collections
            </p>
            <p className="mt-2 text-2xl font-semibold">
              {query.data
                ? `KES ${query.data.confirmed[key].amountKES.toLocaleString()}`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {query.data
                ? `${query.data.confirmed[key].count} confirmed payments`
                : "Loading…"}
            </p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="text-sm">
          Payment ledger
          <select
            className="ml-3 rounded-lg border bg-white p-3"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPage(1);
            }}
          >
            {[
              ["learner", "Learners · IntaSend"],
              ["teacher", "Teachers · IntaSend"],
              ["school", "Schools"],
              ["legacy", "Historical M-Pesa"],
            ].map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <button
          className="rounded border px-3 py-2 text-sm"
          onClick={() => void query.refetch()}
        >
          Refresh records
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Verified local ledgers, not the provider’s settlement balance.
        Historical M-Pesa totals are kept separate to avoid double counting.
        Expiry is current account access, not the duration purchased by each
        row.
      </p>
      {query.isError && (
        <p
          role="alert"
          className="rounded border border-red-200 p-4 text-red-700"
        >
          {apiErrorMessage(
            query.error,
            "Unable to load payment records. No totals can be confirmed.",
          )}
        </p>
      )}
      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "Account",
                  "Amount",
                  "Status",
                  "Payer phone",
                  "Receipt / provider reference",
                  "Date",
                  "Current expiry",
                ].map((h) => (
                  <th className="p-4" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {query.data?.items.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="p-4">
                    <strong>{p.user}</strong>
                    <div className="text-xs text-slate-500">
                      {p.email ?? "Email not recorded"}
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-4">
                    {p.currency ?? "KES"} {p.amount.toLocaleString()}
                  </td>
                  <td className="p-4">
                    <Status value={p.status} />
                  </td>
                  <td className="p-4">
                    {p.payerPhone ?? "Not stored in this ledger"}
                  </td>
                  <td className="max-w-xs break-all p-4 text-xs">
                    {p.receipt ?? p.reference ?? "Not recorded"}
                    <div className="mt-1 text-slate-500">Record: {p.id}</div>
                  </td>
                  <td className="whitespace-nowrap p-4">{date(p.createdAt)}</td>
                  <td className="whitespace-nowrap p-4">{date(p.expiresAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {query.isLoading && <p className="p-4">Loading payment records…</p>}
        {query.data?.total === 0 && (
          <p className="p-4">No records in this ledger.</p>
        )}
        <Pager page={page} total={query.data?.total ?? 0} onChange={setPage} />
      </div>
    </div>
  );
}
