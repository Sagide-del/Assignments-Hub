import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { api, apiErrorMessage } from "../../api/axios";

export type Account = {
  id: number;
  name: string;
  email: string | null;
  admissionNumber: string | null;
  role: string;
  accountType: string;
  contactPhone: string | null;
  expiresAt: string | null;
  entitlement: string;
  subscriptionScope: string;
  isActive: boolean;
  school: { name: string; code: string };
};
export type PaymentRow = {
  id: string;
  user: string;
  email: string | null;
  amount: number;
  currency?: string;
  status: string;
  createdAt: string;
  receipt: string | null;
  reference: string | null;
  payerPhone: string | null;
  contactPhone: string | null;
  expiresAt: string | null;
};
export type PaymentRegister = {
  items: PaymentRow[];
  total: number;
  pageSize: number;
  confirmed: Record<string, { amountKES: number; count: number }>;
  recordedAt: string;
  source: string;
};
export function date(value: string | null) {
  return value
    ? new Date(value).toLocaleDateString("en-KE", {
        timeZone: "Africa/Nairobi",
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "Not recorded";
}
export function Status({ value }: { value: string }) {
  return (
    <span
      className={`inline-flex rounded px-2 py-1 text-xs font-semibold ${["ACTIVE", "CONFIRMED", "SUCCESS"].includes(value) ? "bg-emerald-50 text-emerald-800" : ["FAILED", "EXPIRED", "REJECTED"].includes(value) ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}
export function Pager({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t p-4 text-sm">
      <span>
        {total} records · Page {page}
      </span>
      <div className="flex gap-2">
        <button
          className="rounded border px-3 py-2 disabled:opacity-40"
          disabled={page === 1}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </button>
        <button
          className="rounded border px-3 py-2 disabled:opacity-40"
          disabled={page * 25 >= total}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
export function PlatformAccounts() {
  const [params, setParams] = useSearchParams(), type = params.get("type") ?? "";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [type]);
  const query = useQuery({
    queryKey: ["platform-accounts", page, search, type],
    queryFn: () =>
      api
        .get<{ total: number; items: Account[] }>(
          "/platform/operations/accounts",
          { params: { page, search, ...(type ? { type } : {}) } },
        )
        .then((r) => r.data),
  });
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold">Users & access</h1>
        <p className="mt-1 text-sm text-slate-500">
          Account contacts and current subscription expiry. Payer numbers remain
          in Billing.
        </p>
      </header>
      <label className="block text-sm">
        Account type
        <select className="mt-2 block min-h-11 w-full max-w-lg rounded-lg border bg-white px-3" value={type} onChange={(e) => setParams(e.target.value ? { type: e.target.value } : {})}>
          {[["", "Everyone"], ["school-admins", "School administrators"], ["school-learners", "School learners"], ["independent-learners", "Independent learners"], ["school-teachers", "School teachers"], ["independent-teachers", "Independent teachers"], ["trainees", "Teacher trainees"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="block text-sm">
        Find a user
        <input
          className="mt-2 block w-full max-w-lg rounded-lg border bg-white px-3 py-3"
          placeholder="Name, email, admission number or contact phone"
          maxLength={120}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </label>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        A saved contact is not proof of phone ownership. Password recovery must
        use the account’s registered recovery flow, never a number copied from a
        payment.
      </p>
      {query.isError && (
        <p role="alert">
          {apiErrorMessage(query.error, "Unable to load accounts")}
        </p>
      )}
      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "User",
                  "Account",
                  "Contact phone",
                  "Access",
                  "Current expiry",
                ].map((h) => (
                  <th className="p-4" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {query.data?.items.map((u) => (
                <tr className="border-t" key={u.id}>
                  <td className="p-4">
                    <strong>{u.name}</strong>
                    <div className="text-slate-500">
                      {u.email ?? u.admissionNumber ?? `User ${u.id}`}
                    </div>
                  </td>
                  <td className="p-4">
                    {u.role.replace(/_/g, " ")}
                    <div className="text-xs text-slate-500">
                      {u.accountType} · {u.school.code}
                    </div>
                  </td>
                  <td className="p-4">
                    {u.contactPhone ?? "Not recorded"}
                    <div className="text-xs text-slate-500">
                      Ownership not verified here
                    </div>
                  </td>
                  <td className="p-4">
                    <Status value={u.isActive ? u.entitlement : "DISABLED"} />
                    <div className="mt-1 text-xs text-slate-500">
                      {u.subscriptionScope}
                    </div>
                  </td>
                  <td className="p-4">{date(u.expiresAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {query.isLoading && <p className="p-4">Loading users…</p>}
        {query.data?.total === 0 && <p className="p-4">No matching users.</p>}
        <Pager page={page} total={query.data?.total ?? 0} onChange={setPage} />
      </div>
    </div>
  );
}
const tools = [
  ["Content library", "/platform/cms"],
  ["Question bank", "/platform/question-bank"],
  ["Curriculum registry", "/platform/curriculum-registry"],
  ["Early years", "/platform/early-years"],
  ["Language Lab", "/platform/language-lab"],
  ["STEM content", "/platform/stem-content"],
  ["Skill content", "/platform/skill-studio"],
  ["Resources", "/platform/resources"],
  ["Subject combinations", "/platform/subject-combinations"],
  ["Content analytics", "/platform/analytics"],
  ["Learner administration", "/platform/independent-students"],
  ["Messages", "/platform/messages"],
  ["Live activity", "/platform/activity"],
];
export function PlatformTools() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Workspace tools</h1>
      <p className="mt-2 text-sm text-slate-500">
        Publishing, curriculum and support tools.
      </p>
      <div className="mt-5 divide-y rounded-xl border bg-white">
        {tools.map(([title, to]) => (
          <Link
            className="flex justify-between p-4 hover:bg-slate-50"
            key={to}
            to={to}
          >
            {title}
            <span aria-hidden>→</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
