import { useStudentContentScope } from '../../hooks/useStudentContentScope';
import { PageHeader } from "../../components/ui/Saas";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Atom,
  Box,
  CheckCircle2,
  CircuitBoard,
  Clock3,
  FlaskConical,
  Leaf,
  Search,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { labsApi, labSessionsApi } from "../../api/labs.api";
import { useAuthStore } from "../../store/auth.store";
import { practicalFor } from "../../../../backend/src/labs/practical-engine";
import { isTitrationKey } from "./stem-workspace/three-d/titration-model";
import type { Lab } from "../../types";
function presentation(lab: Lab) {
  const kind = practicalFor(lab).kind;
  if (kind === "starch")
    return {
      Icon: Leaf,
      colour: "text-emerald-700 bg-emerald-50",
      image: "/stem/starch-studio.png",
    };
  if (["organic", "molecule"].includes(kind))
    return {
      Icon: Atom,
      colour: "text-violet-700 bg-violet-50",
      image: "/stem/molecular-studio.png",
    };
  if (kind === "respiration")
    return {
      Icon: Leaf,
      colour: "text-rose-700 bg-rose-50",
      image: "/stem/respiratory-studio.png",
    };
  if (kind === "cyber")
    return {
      Icon: ShieldCheck,
      colour: "text-blue-700 bg-blue-50",
      image: "/stem/computer-studio.png",
    };
  if (kind === "pendulum")
    return {
      Icon: Waves,
      colour: "text-indigo-700 bg-indigo-50",
      image: "/stem/pendulum-studio.png",
    };
  if (["dna", "molecule", "organic", "polymer"].includes(kind))
    return {
      Icon: Atom,
      colour: "text-violet-700 bg-violet-50",
      image: "/stem/molecular-workspace.png",
    };
  if (isTitrationKey(lab.key))
    return {
      Icon: FlaskConical,
      colour: "text-violet-700 bg-violet-50",
      image: "/stem/titration-bench.png",
    };
  if (["cyber", "network", "database", "algorithm"].includes(kind))
    return {
      Icon: kind === "cyber" ? ShieldCheck : CircuitBoard,
      colour: "text-blue-700 bg-blue-50",
      image: "/stem/computing-workspace.png",
    };
  if (["building", "aviation", "lever", "automotive"].includes(kind))
    return {
      Icon: Box,
      colour: "text-amber-800 bg-amber-50",
      image: "/stem/design-workspace.png",
    };
  if (
    ["plant", "hydroponics", "greenhouse", "soil", "ecosystem"].includes(kind)
  )
    return {
      Icon: Leaf,
      colour: "text-emerald-700 bg-emerald-50",
      image: "/stem/life-science-workspace.png",
    };
  if (
    [
      "pendulum",
      "waves",
      "optics",
      "projectile",
      "circuit",
      "magnet",
      "induction",
      "photoelectric",
    ].includes(kind)
  )
    return {
      Icon: Waves,
      colour: "text-indigo-700 bg-indigo-50",
      image: "/stem/physics-workspace.png",
    };
  return {
    Icon: Atom,
    colour: "text-violet-700 bg-violet-50",
    image: "/stem/science-workspace.png",
  };
}
const pureScienceSubjects = new Set(["biology", "chemistry", "physics"]);

export function StemLabsPage({
  embedded = false,
  grade10Pure = false,
}: { embedded?: boolean; grade10Pure?: boolean } = {}) {
  const contentScope = useStudentContentScope();
  const user = useAuthStore((s) => s.user),
    [search, setSearch] = useState(""),
    [subject, setSubject] = useState(""),
    [view, setView] = useState("all");
  const {
    data: publishedLabs = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["labs", "student-catalogue", user?.id, user?.grade],
    queryFn: () => labsApi.findAll(),
  });
  const { data: sessions = [], isError: sessionsError } = useQuery({
    queryKey: ["lab-sessions", "my-discoveries", user?.id],
    queryFn: () => labSessionsApi.findAll(),
  });
  const labs = grade10Pure
    ? publishedLabs.filter((lab) =>
        pureScienceSubjects.has(lab.subject.trim().toLowerCase()),
      )
    : publishedLabs;
  const complete = new Set(
    sessions.filter((s) => s.completedAt).map((s) => s.labKey),
  );
  const completedCount = grade10Pure
    ? labs.filter((lab) => complete.has(lab.key)).length
    : complete.size;
  const inProgress = (lab: Lab) => {
    try {
      const kind = practicalFor(lab).kind;
      const version = isTitrationKey(lab.key)
        ? "titration-3d-v1"
        : kind === "cyber"
          ? "cyber-studio-v1"
          : kind === "pendulum"
            ? "pendulum-studio-v1"
            : kind === "respiration"
              ? "respiratory-studio-v1"
              : kind === "starch"
                ? "starch-studio-v1"
                : ["organic", "molecule"].includes(kind)
                  ? "molecular-studio-v1"
                  : "stem-workshop-v2";
      const d = JSON.parse(
        localStorage.getItem(`${version}:${user?.id}:${lab.id}`) ?? "null",
      );
      return !!(d?.goggles || d?.trials?.length || d?.events?.length);
    } catch {
      return false;
    }
  };
  const subjects = [...new Set(labs.map((l) => l.subject))].sort();
  const visible = labs.filter(
    (l) =>
      (!subject || l.subject === subject) &&
      `${l.title} ${l.subject} ${l.topic ?? l.topicArea ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()) &&
      (view !== "progress" || inProgress(l)) &&
      (view !== "completed" || complete.has(l.key)),
  );
  return (
    <div className="mx-auto max-w-6xl space-y-4 text-slate-800">
      {!embedded && <PageHeader title="STEM Labs" actions={<span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">{contentScope.data?.grade ? `Grade ${contentScope.data.grade}` : user?.grade} aligned · {labs.length} practicals</span>} />}
      {!embedded && <p className="rounded-xl border border-lime-200 bg-lime-50 px-4 py-3 text-sm leading-6 text-[#375000]">These investigations are filtered to your grade. Junior School labs build safe inquiry and measurement; Senior School labs deepen pathway and subject practice.</p>}
      {grade10Pure && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Grade 10 practical simulations</h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore Biology, Chemistry and Physics. Use the subject filter to
            find a practical, then record observations and explain your findings.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav
          className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1"
          aria-label="Lab status"
        >
          {[
            ["all", "All labs"],
            ["progress", "In progress"],
            ["completed", "Completed"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`min-h-10 rounded-md px-4 text-xs font-semibold ${view === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <span className="text-xs text-slate-500">
          {completedCount} completed
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_240px]">
        <label className="relative">
          <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            aria-label="Search labs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find an experiment or topic"
            className="min-h-11 w-full rounded-lg border bg-white pl-10 pr-3 text-sm"
          />
        </label>
        <select
          aria-label="Lab subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="min-h-11 rounded-lg border bg-white px-3 text-sm"
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {sessionsError && (
        <p role="status" className="text-xs text-amber-800">
          Your completion history is temporarily unavailable. You can still
          enter a lab.
        </p>
      )}
      {isLoading ? (
        <p className="rounded-xl border bg-white p-6 text-sm">
          Preparing your laboratory…
        </p>
      ) : isError ? (
        <div role="alert" className="rounded-xl border bg-white p-6">
          <p className="text-sm">We couldn’t load your grade’s labs.</p>
          <button
            onClick={() => refetch()}
            className="mt-3 min-h-10 text-sm underline"
          >
            Try again
          </button>
        </div>
      ) : !visible.length ? (
        <div className="rounded-xl border bg-white p-7">
          <h2 className="font-semibold">{labs.length ? "No labs in this view" : "No labs published yet"}</h2>
          <p className="mt-2 text-sm text-slate-500">
            {labs.length ? "Choose another subject or clear your search." : "Your teacher hasn’t published content for this yet. Check back soon."}
          </p>
          <button
            onClick={() => {
              setSearch("");
              setSubject("");
              setView("all");
            }}
            className="mt-4 min-h-10 text-sm underline"
          >
            Clear filters
          </button>
        </div>
      ) : grade10Pure ? (
        <section
          aria-label="3D laboratory catalogue"
          className="divide-y overflow-hidden rounded-lg border border-slate-200 bg-white"
        >
          {visible.map((lab) => {
            const { Icon, colour } = presentation(lab);
            const status = complete.has(lab.key)
              ? "Completed"
              : inProgress(lab) ? "In progress" : "Not started";
            return (
              <Link
                key={lab.id}
                to={`/student/stem-labs/${lab.id}`}
                className="grid min-h-20 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 hover:bg-slate-50 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:gap-4 sm:px-4"
              >
                <span className={`rounded-md p-2 ${colour}`}><Icon size={18} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="text-xs text-slate-600">{lab.subject}</p>
                  <h3 className="font-semibold leading-snug">{lab.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {isTitrationKey(lab.key)
                      ? "Titrate an unknown sample and calculate its concentration."
                      : practicalFor(lab).goal}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {status}{lab.durationMinutes ? ` · ${lab.durationMinutes} min` : ""}
                  </p>
                </div>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            );
          })}
        </section>
      ) : (
        <section
          className="grid gap-5 md:grid-cols-2 xl:grid-cols-3"
          aria-label="3D laboratory catalogue"
        >
          {visible.map((lab) => {
            const { Icon, colour, image } = presentation(lab),
              spec = practicalFor(lab);
            return (
              <article
                key={lab.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <Link
                  to={`/student/stem-labs/${lab.id}`}
                  aria-label={`Open ${lab.title}`}
                  className="relative block h-40 overflow-hidden bg-[#e8eef4]"
                >
                  <img
                    src={image}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute bottom-3 left-3 rounded-md border border-white/70 bg-white/95 px-2 py-1 text-[10px] font-semibold text-slate-700">
                    3D workspace
                  </span>
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      {lab.subject}
                    </span>
                    <span className={`rounded-lg p-2 ${colour}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h2 title={lab.title} className="mt-2 line-clamp-2 text-base font-semibold leading-6">
                    {lab.title}
                  </h2>
                  <p className="mt-3 line-clamp-2 text-xs leading-6 text-slate-500">
                    {isTitrationKey(lab.key)
                      ? "Prepare glassware, titrate an unknown sample and calculate its concentration."
                      : spec.goal}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    {lab.durationMinutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="h-3 w-3" />
                        {lab.durationMinutes} min
                      </span>
                    )}
                    {complete.has(lab.key) && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/student/stem-labs/${lab.id}`}
                    className="mt-auto inline-flex min-h-11 items-center justify-between gap-2 border-t pt-4 text-xs font-semibold text-slate-900"
                  >
                    {inProgress(lab) ? "Continue practical" : "Enter 3D lab"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

    </div>
  );
}
