import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { operationsApi, type PlatformTotals } from "../../api/operations.api";
import { ApproveHeld } from "./ApproveHeld";
import { PageHeader } from "../../components/ui/Saas";

const n = (v: number) => v.toLocaleString("en-KE"), registry = "/platform/curriculum-registry?tab=";
const groups = (d: PlatformTotals): [string, [string, string, string][]][] => [
  ["Customers", [
    ["Registered users", n(d.users), "/platform/accounts"], ["Active learners", n(d.active_learners), "/platform/accounts?type=school-learners"], ["Schools", n(d.schools), "/platform/schools"],
    ["Independent learners", n(d.independent_learners), "/platform/independent-students"], ["Teachers", n(d.teachers), "/platform/accounts?type=school-teachers"], ["Teacher trainees", n(d.trainees), "/platform/accounts?type=trainees"],
  ]],
  ["Business", [
    ["Schools subscribed", n(d.school_subscriptions), "/platform/billing"], ["Teachers subscribed", n(d.teacher_subscriptions), "/platform/billing"], ["Independent learners subscribed", n(d.learner_subscriptions), "/platform/billing"],
    ...Object.entries(d.confirmed).map(([kind, v]): [string, string, string] => [`Confirmed ${kind} payments`, `KES ${n(v.amountKES)}`, "/platform/billing"]),
  ]],
  ["Curriculum and content", [
    ["Learning outcomes held", n(d.outcomes), `${registry}coverage`], ["Outcomes approved", n(d.approved_outcomes), `${registry}together`], ["Questions in the bank", n(d.questions), "/platform/question-bank"],
    ["Documents generated", n(d.documents), `${registry}documents&stage=`], ["Waiting for review", n(d.questions_waiting + d.documents_waiting), `${registry}documents&stage=AWAITING_REVIEW`],
    ["Documents published", n(d.published), `${registry}documents&stage=PUBLISHED`], ["Publications scheduled", n(d.scheduled), `${registry}schedule`],
    ["AI cost this month", `$${d.ai_month_usd.toFixed(2)}`, `${registry}spending`], ["AI cost still held", `$${d.ai_held_usd.toFixed(2)}`, `${registry}spending`],
  ]],
];

/** Totals read from the database when the page opens. */
export function PlatformOverview() {
  const query = useQuery({ queryKey: ["platform-overview"], queryFn: operationsApi.overview });
  return (
    <div className="space-y-6">
      <PageHeader title="Platform overview" />
      {query.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(query.error, "The totals could not be loaded.")}</p>}
      {query.isLoading && <p role="status" className="text-sm">Loading…</p>}
      <div className="flex flex-wrap gap-3">
        <Link to="/platform/create" className="inline-flex min-h-11 items-center rounded-lg bg-[#101820] px-5 text-sm font-semibold text-white">Create &amp; publish</Link>
        <Link to="/platform/all-tools" className="inline-flex min-h-11 items-center rounded-lg border bg-white px-5 text-sm font-semibold">All tools</Link>
      </div>
      <ApproveHeld />
      {query.data && groups(query.data).map(([title, cards]) => (
        <section key={title} aria-label={title}>
          <h2 className="mb-3 text-lg font-semibold">{title}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {cards.map(([label, value, to]) => (
              <Link key={label} to={to} className="rounded-xl border bg-white p-4 hover:bg-slate-50">
                <span className="block text-sm text-slate-500">{label}</span>
                <span className="mt-1 block text-2xl font-semibold text-[#101820]">{value}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
