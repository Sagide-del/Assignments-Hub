import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorMessage } from "../../api/axios";
import { MathematicsReconciliation } from "../mathematics/MathematicsReconciliation";
import { SubjectBrief } from "./ContentQuality";
import { ApproveHeld } from "./ApproveHeld";
import { SubjectPlacements } from "./SubjectPlacements";
import { AiSpending, BatchGeneration, CurriculumStatus, DesignImport, GeneratedDocuments, CalendarSettings, PublishingSchedule } from "./CurriculumContent";
import { PageHeader } from "../../components/ui/Saas";
import {
  registryApi,
  type FeatureLink,
  type LinkAlignment,
  type RegistryRecord,
  type ReviewAction,
  type ReviewEntity,
  type ReviewStatus,
  type RegistryCandidate,
  type ReviewScope,
  type SheetOutcome,
} from "../../api/curriculum-registry.api";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-lg border px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm";
const tabs = [
  ["coverage", "Coverage"],
  ["designs", "Import designs"],
  ["education", "Teacher education"],
  ["completeness", "Completeness"],
  ["COURSE", "Subjects"],
  ["placements", "Subject tracks"],
  ["EDITION", "Source documents"],
  ["CANDIDATE", "Outcome candidates"],
  ["together", "Review together"],
  ["gaps", "Gaps & issues"],
  ["types", "Resource types"],
  ["mathematics", "Mathematics"],
  ["links", "Linked content"],
  ["components", "Components"],
  ["imports", "Import history"],
  ["generate", "Generate content"],
  ["documents", "Content repository"],
  ["schedule", "Publishing schedule"],
  ["calendar", "Academic calendar"],
  ["spending", "AI spending"],
  ["status", "Curriculum status"],
] as const;
type Tab = (typeof tabs)[number][0];
/** Shown at once; the rest are under More. */
const MAIN: Tab[] = ["coverage", "status", "COURSE", "EDITION", "together"];
const statusText: Record<ReviewStatus, string> = {
  PENDING: "Not approved",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};
const actionText: Record<ReviewAction, string> = {
  APPROVE: "Approve",
  REJECT: "Reject",
  CORRECT: "Save corrections",
  WITHDRAW: "Withdraw",
  REOPEN: "Reopen",
  CONFIRM_RIGHTS: "Record permission",
  WITHDRAW_RIGHTS: "Withdraw permission",
};
// Whose permission a copy needs. KICD's permission does not cover a copy typed by someone else.
const holderOf = (sourceState = "") =>
  sourceState === "TRANSCRIPTION" ? "TRANSCRIBER" as const : sourceState === "SUPPLIED" ? "OWNER" as const : "KICD" as const;
const holderText = { KICD: "KICD", TRANSCRIBER: "the person who typed this copy", OWNER: "this organisation" };
const excludedText: Record<string, string> = {
  RIGHTS_NOT_RECORDED: "from a source with no recorded permission",
  SOURCE_NOT_APPROVED: "from a source document that is not approved",
  SUBJECT_NOT_APPROVED: "in a subject that is not approved",
  NEEDS_CHECKING: "with a reading problem to check one by one",
  DRAFT_SOURCE: "from a KICD draft; approve that source document on its own first",
  READ_ONCE: "read from one copy only, to check one by one",
  NO_ASSESSMENT: "without the design's assessment information",
  INCOMPLETE: "without a complete strand, sub-strand or outcome",
};
const actionsFor: Record<ReviewStatus, ReviewAction[]> = {
  PENDING: ["APPROVE", "REJECT"],
  APPROVED: ["WITHDRAW"],
  REJECTED: ["REOPEN"],
  WITHDRAWN: ["REOPEN"],
};
const fields: Record<ReviewEntity, [string, string][]> = {
  COURSE: [["label", "Corrected subject name"], ["pathway", "Pathway"], ["track", "Track"], ["notes", "Notes"]],
  EDITION: [["title", "Corrected title"], ["year", "Edition year"], ["version", "Curriculum version"],
    ["publication", "Status: PUBLISHED, DRAFT, SUPERSEDED or UNCONFIRMED"], ["notes", "Notes"]],
  CANDIDATE: [["strand", "Strand"], ["subStrand", "Sub-strand"], ["outcome", "Learning outcome"],
    ["learningExperiences", "Suggested learning experiences"], ["inquiryQuestions", "Key inquiry questions"],
    ["coreCompetencies", "Core competencies"], ["values", "Values"], ["pertinentIssues", "Pertinent and contemporary issues"],
    ["assessmentGuidance", "Assessment guidance"], ["assessmentRubric", "Assessment rubric"], ["assessmentScope", "What the assessment text covers"], ["suggestedResources", "Suggested resources"], ["keyContent", "Key content"],
    ["crossCurricular", "Links to other subjects"], ["supportActivities", "Suggested support activities"],
    ["practicalActivities", "Practical activities"], ["communityService", "Community service learning"], ["inclusiveGuidance", "Inclusive learning guidance"],
    ["lessonAllocation", "Lesson allocation"], ["guidancePages", "Source pages for the guidance above"], ["notes", "Notes"]],
};
const gapText: Record<string, string> = {
  COURSE_WITHOUT_SOURCE: "Subject has no source document",
  COURSE_WITHOUT_CANDIDATES: "Subject has no outcome candidates",
  EDITION_INCOMPLETE: "Document could not be fully read",
  PAGE_COUNT_MISMATCH: "Page counts differ",
  SHARED_DOCUMENT: "Several listings share one document",
  DOCUMENT_NOT_LISTED: "Document has no listing",
};
const publicationText: Record<string, string> = {
  PUBLISHED: "published", DRAFT: "draft", SUPERSEDED: "older curriculum", UNCONFIRMED: "status not confirmed",
};
// Source links come from imported data, so only web addresses become links.
const webUrl = (value: string) => (/^https?:\/\//i.test(value) ? value : undefined);

interface Row {
  record: RegistryRecord;
  extracted?: RegistryCandidate["extracted"];
  title: string;
  meta: string;
  source?: string;
  sourceState?: string;
}

export function CurriculumRegistry() {
  // The section is in the address, so menu entries, links and the back button all reach it.
  const [params, setParams] = useSearchParams();
  const tab = tabs.find(([id]) => id === params.get("tab"))?.[0] ?? "coverage", setTab = (id: Tab) => setParams({ tab: id });
  const [level, setLevel] = useState("");
  const [open, setOpen] = useState<{ type: ReviewEntity; row: Row } | null>(null);
  const coverage = useQuery({ queryKey: ["curriculum-registry", "coverage"], queryFn: registryApi.coverage });
  const levels = [...new Set((coverage.data ?? []).map((c) => c.level))];
  const tabButton = ([id, label]: (typeof tabs)[number]) => (
    <button key={id} className={`${button} ${tab === id ? "border-[#101820] bg-[#101820] text-white" : "bg-white"}`} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>
      {label}
    </button>
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Curriculum registry"
        meta="Imported source records. Nothing here reaches learners or AI generation until it is approved."
      />
      <nav className="flex flex-wrap items-start gap-2" aria-label="Registry sections">
        {tabs.filter(([id]) => MAIN.includes(id) || id === tab).map(tabButton)}
        <details className="rounded-lg border bg-white text-xs">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">More</summary>
          <div className="flex flex-wrap gap-2 border-t p-3">{tabs.filter(([id]) => !MAIN.includes(id) && id !== tab).map(tabButton)}</div>
        </details>
      </nav>
      {tab === "coverage" && <ApproveHeld />}
      {tab === "coverage" ? (
        <Panel query={coverage} empty={!coverage.data?.length} emptyText="No curriculum has been imported yet.">
          <Table head={["Level", "Stage", "Subjects", "With a source", "Approved"]}>
            {coverage.data?.map((c) => (
              <tr key={c.fingerprint + c.level} className="border-t">
                <td className="p-3">
                  <button
                    className="min-h-11 font-semibold underline"
                    onClick={() => {
                      setLevel(c.level);
                      setTab("COURSE");
                    }}
                  >
                    {c.level}
                  </button>
                </td>
                <td className="p-3">{c.stage}</td>
                <td className="p-3">{c.courses}</td>
                <td className="p-3">{c.with_source}</td>
                <td className="p-3">{c.approved}</td>
              </tr>
            ))}
          </Table>
        </Panel>
      ) : tab === "education" ? (
        <SubjectProgress area="teacher-education" />
      ) : tab === "designs" ? (
        <DesignImport />
      ) : tab === "generate" ? (
        <BatchGeneration />
      ) : tab === "documents" ? (
        <GeneratedDocuments key={params.toString()} start={Object.fromEntries(params)} />
      ) : tab === "placements" ? (
        <SubjectPlacements />
      ) : tab === "status" ? (
        <CurriculumStatus />
      ) : tab === "spending" ? (
        <AiSpending />
      ) : tab === "calendar" ? (
        <CalendarSettings />
      ) : tab === "schedule" ? (
        <PublishingSchedule />
      ) : tab === "types" ? (
        <ResourceTypes />
      ) : tab === "mathematics" ? (
        <MathematicsReconciliation showSchool />
      ) : tab === "links" ? (
        <Links />
      ) : tab === "completeness" ? (
        <CompletenessReport levels={levels} />
      ) : tab === "components" ? (
        <Components />
      ) : tab === "imports" ? (
        <Imports />
      ) : tab === "together" ? (
        <ReviewTogether levels={levels} />
      ) : tab === "gaps" ? (
        <Gaps />
      ) : (
        <Records
          key={tab}
          type={tab}
          level={level}
          levels={levels}
          onLevel={setLevel}
          onOpen={(row) => setOpen({ type: tab, row })}
        />
      )}
      {tab === "coverage" && !!coverage.data?.length && (
        <>
          <h2 className="text-lg font-semibold">By grade and subject</h2>
          <SubjectProgress area="school" levels={levels} />
        </>
      )}
      {open && <Review type={open.type} row={open.row} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Panel({
  query,
  empty,
  emptyText,
  children,
}: {
  query: { isLoading: boolean; error: unknown };
  empty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      {query.isLoading ? (
        <p className="p-4 text-sm">Loading…</p>
      ) : query.error ? (
        <p role="alert" className="p-4 text-sm text-red-700">
          {apiErrorMessage(query.error, "Could not load the curriculum registry.")}
        </p>
      ) : empty ? (
        <p className="p-4 text-sm text-slate-500">{emptyText}</p>
      ) : (
        children
      )}
    </div>
  );
}

function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs text-slate-500">
        <tr>
          {head.map((h) => (
            <th key={h} scope="col" className="p-3 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Pages({ page, last, onChange }: { page: number; last: boolean; onChange: (page: number) => void }) {
  if (page === 1 && last) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <button className={`${button} bg-white`} disabled={page === 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      Page {page}
      <button className={`${button} bg-white`} disabled={last} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
}

function Records({
  type,
  level,
  levels,
  onLevel,
  onOpen,
}: {
  type: ReviewEntity;
  level: string;
  levels: string[];
  onLevel: (level: string) => void;
  onOpen: (row: Row) => void;
}) {
  const [status, setStatus] = useState("");
  const [subject, setSubject] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const byLevel = type !== "EDITION";
  const subjects = useQuery({
    queryKey: ["curriculum-registry", "subjects", level],
    queryFn: () => registryApi.subjects({ level }),
    enabled: byLevel && !!level,
  });
  const names = new Map((subjects.data ?? []).map((s) => [s.id, s.label]));
  const filters = {
    page,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { status } : {}),
    ...(byLevel && level ? { level } : {}),
    ...(byLevel && level && subject ? { subject } : {}),
  };
  const query = useQuery({
    queryKey: ["curriculum-registry", type, filters],
    queryFn: async (): Promise<{ total: number; pageSize: number; rows: Row[] }> => {
      if (type === "COURSE") {
        const r = await registryApi.courses(filters);
        return {
          ...r,
          rows: r.items.map((c) => ({
            record: c,
            title: `${c.level} · ${c.details.label ?? c.subject}`,
            meta: `${c.sources.length} source document(s) · ${c.candidates} candidate(s)`,
          })),
        };
      }
      if (type === "EDITION") {
        const r = await registryApi.editions(filters);
        return {
          ...r,
          rows: r.items.map((e) => ({
            record: e,
            title: e.details.title ?? e.title ?? e.listings[0]?.label ?? e.id,
            meta: [
              e.pages ? `${e.pages} pages` : "Page count unknown",
              `source ${e.source_state}`,
              e.details.version ?? e.source_version,
              publicationText[e.details.publication ?? e.publication ?? ""],
              e.details.rightsHolder && "permission recorded",
              e.usage_note,
            ].filter(Boolean).join(" · "),
            source: webUrl(e.preview_url),
            sourceState: e.source_state,
          })),
        };
      }
      const r = await registryApi.candidates(filters);
      return {
        ...r,
        rows: r.items.map((c) => ({
          record: c,
          title: c.details.outcome ?? c.extracted?.outcome ?? `Extracted cue: ${c.action_hint}`,
          meta: [c.level, c.subject, c.details.subStrand ?? c.extracted?.subStrand, c.page_no && `page ${c.page_no}`, c.extracted?.problems.length && "needs checking"]
            .filter(Boolean)
            .join(" · "),
          extracted: c.extracted,
          source: webUrl(c.preview_url),
        })),
      };
    },
  });
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {byLevel && (
          <label className="text-xs font-medium">
            Level
            <select
              className={input}
              value={level}
              onChange={(e) => {
                onLevel(e.target.value);
                setSubject("");
                setPage(1);
              }}
            >
              <option value="">All levels</option>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        )}
        {byLevel && level && (
          <label className="text-xs font-medium">
            Subject
            <select
              className={input}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All subjects</option>
              {[...names].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-xs font-medium">
          Status
          <select
            className={input}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {Object.entries(statusText).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <Search value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
      </div>
      <Panel query={query} empty={!query.data?.rows.length} emptyText="No matching records.">
        <Table head={["Record", "Status", "Review"]}>
          {query.data?.rows.map((row) => (
            <tr key={row.record.fingerprint + row.record.id} className="border-t align-top">
              <td className="p-3">
                <p className="break-words font-medium">{row.title}</p>
                <p className="mt-1 text-xs text-slate-500">{row.meta}</p>
              </td>
              <td className="p-3">{statusText[row.record.status]}</td>
              <td className="p-3">
                <button className={button} aria-label={`Review ${row.title}`} onClick={() => onOpen(row)}>
                  Review
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && (
        <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />
      )}
    </>
  );
}

function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-xs font-medium">
      Search
      <input type="search" className={input} maxLength={100} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function SubjectProgress({ area, levels = [] }: { area: "school" | "teacher-education"; levels?: string[] }) {
  const [level, setLevel] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const filters = { page, area, ...(level ? { level } : {}), ...(search.trim() ? { search: search.trim() } : {}) };
  const query = useQuery({
    queryKey: ["curriculum-registry", "subject-coverage", filters],
    queryFn: () => registryApi.subjectCoverage(filters),
  });
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {levels.length > 0 && (
          <label className="text-xs font-medium">
            Grade
            <select className={input} value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }}>
              <option value="">All grades</option>
              {levels.filter((l) => l !== "DTE").map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        )}
        <Search value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
      </div>
      <Panel query={query} empty={!query.data?.items.length} emptyText="No matching subjects.">
        <Table head={["Subject", "Review", "Sources", "Candidates", "Approved", "Rejected", "Unverified"]}>
          {query.data?.items.map((c) => (
            <tr key={c.fingerprint + c.id} className="border-t">
              <td className="p-3">{area === "school" ? `${c.level} · ${c.subject}` : c.subject}</td>
              <td className="p-3">{statusText[c.status]}</td>
              <td className="p-3">{c.sources || "Missing"}</td>
              <td className="p-3">{c.candidates}</td>
              <td className="p-3">{c.approved}</td>
              <td className="p-3">{c.rejected}</td>
              <td className="p-3">{c.unverified}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />}
    </>
  );
}

const profileText: Record<string, string> = {
  LS: "School learner",
  LI: "Independent learner",
  TS: "School teacher",
  TI: "Independent teacher",
  DT: "Trainee",
};
function ResourceTypes() {
  const query = useQuery({ queryKey: ["curriculum-registry", "types"], queryFn: registryApi.resourceTypes });
  return (
    <>
      <p className="text-sm text-slate-600">
        These describe curriculum content only. They do not switch any lab, assignment or tool on or off.
      </p>
      <Panel query={query} empty={!query.data?.length} emptyText="No resource types.">
        <Table head={["Type", "For", "Courses", "With an approved outcome", "State"]}>
          {query.data?.map((t) => (
            <tr key={t.code} className="border-t">
              <td className="p-3">
                {t.label}
                {t.teacher_only && <span className="ml-2 text-xs text-slate-500">Teachers only</span>}
              </td>
              <td className="p-3">{t.profiles.map((p) => profileText[p] ?? p).join(", ") || "Not decided"}</td>
              <td className="p-3">{t.courses}</td>
              <td className="p-3">{t.ready}</td>
              <td className="p-3">{t.status === "ACTIVE" ? "In use" : "Planned"}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}

const runText = {
  MATCHES: "Matches the validated package",
  DIFFERENT: "Differs from the validated package",
  DESIGNS: "Curriculum designs, each checked when read",
  UNKNOWN_PACKAGE: "Not the validated package",
};
function Imports() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: ["curriculum-registry", "runs", page], queryFn: () => registryApi.importRuns(page) });
  return (
    <>
      <Panel query={query} empty={!query.data?.items.length} emptyText="No import has been recorded.">
        <Table head={["Imported", "Result", "Records"]}>
          {query.data?.items.map((r) => (
            <tr key={r.id} className="border-t align-top">
              <td className="p-3">
                {new Date(r.ran_at).toLocaleString("en-KE")}
                <p className="mt-1 text-xs text-slate-500">{r.fingerprint.slice(0, 12)}</p>
              </td>
              <td className="p-3">
                {runText[r.validation.result]}
                {r.validation.differences.map((d) => (
                  <p key={d} className="mt-1 text-xs text-slate-500">{d}</p>
                ))}
              </td>
              <td className="p-3 text-xs">
                {Object.entries(r.counts).map(([k, n]) => `${k.replace("_", " ")} ${n.toLocaleString()}`).join(" · ")}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />}
    </>
  );
}

const targetText: Record<string, string> = {
  lab: "Lab",
  module: "Learning module or lab activity",
  assignment: "Assignment",
  question: "Question",
  skill_course: "Skill course",
  csl_activity: "CSL activity",
  music_song: "Music Studio song",
  mnemonic_card: "Revision card",
  lesson: "Learning Coach lesson",
  capability: "Built-in tool",
};
const alignmentText: Record<LinkAlignment | "UNMAPPED", string> = {
  VERIFIED_ALIGNED: "Verified aligned",
  PARTIALLY_ALIGNED: "Partly aligned",
  ENRICHMENT: "Enrichment",
  REQUIRES_REVIEW: "Needs review",
  UNMAPPED: "Not mapped",
};
function Links() {
  const [page, setPage] = useState(1);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["curriculum-registry", "links", page], queryFn: () => registryApi.featureLinks(page) });
  const remove = useMutation({
    mutationFn: registryApi.removeFeatureLink,
    onSuccess: () => void client.invalidateQueries({ queryKey: ["curriculum-registry", "links"] }),
  });
  return (
    <>
      <p className="text-sm text-slate-600">
        Optional notes that an approved outcome is covered by existing content. Removing one changes nothing for learners.
        Add links from an approved outcome candidate.
      </p>
      {remove.error && (
        <p role="alert" className="text-sm text-red-700">{apiErrorMessage(remove.error, "Could not remove this link.")}</p>
      )}
      <Panel query={query} empty={!query.data?.items.length} emptyText="No content is linked yet.">
        <Table head={["Outcome", "Content", "Alignment", "Added by", "Remove"]}>
          {query.data?.items.map((l) => (
            <tr key={l.id} className="border-t align-top">
              <td className="p-3">
                {l.outcome}
                {!l.active && <p className="mt-1 text-xs text-slate-500">Outcome is no longer approved</p>}
              </td>
              <td className="p-3">{targetText[l.target] ?? l.target} · {l.title}</td>
              <td className="p-3"><Judge link={l} /></td>
              <td className="p-3">{l.created_by}</td>
              <td className="p-3">
                <button className={button} aria-label={`Remove link to ${l.title}`} disabled={remove.isPending} onClick={() => remove.mutate(l.id)}>
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />}
    </>
  );
}

/** Each judgement needs a basis and lapses when the outcome changes. */
function Judge({ link }: { link: FeatureLink }) {
  const client = useQueryClient();
  const [alignment, setAlignment] = useState<LinkAlignment>(link.alignment);
  const [note, setNote] = useState(link.note ?? "");
  const save = useMutation({
    mutationFn: () => registryApi.assessFeatureLink(link.id, { alignment, note: note.trim() }),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["curriculum-registry"] }),
  });
  return (
    <form className="min-w-56" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <p>{alignmentText[link.alignment]}</p>
      <select className={input} aria-label={`Alignment of ${link.title}`} value={alignment} onChange={(e) => setAlignment(e.target.value as LinkAlignment)}>
        {(Object.keys(alignmentText) as (LinkAlignment | "UNMAPPED")[]).filter((a) => a !== "UNMAPPED").map((a) => (
          <option key={a} value={a}>{alignmentText[a]}</option>
        ))}
      </select>
      <input className={input} aria-label={`Basis for ${link.title}`} placeholder="Basis" minLength={5} maxLength={2000} required value={note} onChange={(e) => setNote(e.target.value)} />
      <button className={`${button} mt-2`} disabled={save.isPending || note.trim().length < 5}>Save</button>
      {save.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "Could not save this.")}</p>}
    </form>
  );
}

const stateText: Record<string, string> = {
  NO_SOURCE: "No source",
  HINTS_ONLY: "Extraction hints only",
  ENTERED_NOT_USABLE: "Entered, not approved",
  PARTLY_COMPLETE: "Partly complete",
  COMPLETE: "Complete",
};
function CompletenessReport({ levels }: { levels: string[] }) {
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState("");
  const [search, setSearch] = useState("");
  const filters = { page, ...(level ? { level } : {}), ...(search.trim() ? { search: search.trim() } : {}) };
  const query = useQuery({ queryKey: ["curriculum-registry", "completeness", filters], queryFn: () => registryApi.completeness(filters) });
  return (
    <>
      <p className="text-sm text-slate-600">
        Extraction hints are short cues found in a document. They are not learning outcomes until a reviewer writes and approves one.
      </p>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs font-medium">
          Level
          <select className={input} value={level} onChange={(e) => { setLevel(e.target.value); setPage(1); }}>
            <option value="">All levels</option>
            {levels.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <Search value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
      </div>
      <Panel query={query} empty={!query.data?.items.length} emptyText="No matching subjects.">
        <Table head={["Subject", "State", "Sources", "Hints", "Outcomes entered", "Usable now", "With full guidance"]}>
          {query.data?.items.map((c) => (
            <tr key={c.fingerprint + c.id} className="border-t">
              <td className="p-3">{c.level} · {c.subject}</td>
              <td className="p-3">{stateText[c.state] ?? c.state}</td>
              <td className="p-3">{c.sources}</td>
              <td className="p-3">{c.hints}</td>
              <td className="p-3">{c.entered}</td>
              <td className="p-3">{c.usable}</td>
              <td className="p-3">{c.guided}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {query.data && <Pages page={page} last={page * query.data.pageSize >= query.data.total} onChange={setPage} />}
    </>
  );
}

const capabilityText = { WORKING: "Working", NEEDS_CONTENT: "Needs published content", PLANNED: "Not built" };
function Components() {
  const query = useQuery({ queryKey: ["curriculum-registry", "components"], queryFn: registryApi.capabilities });
  return (
    <>
      <p className="text-sm text-slate-600">
        Link a tool from an approved outcome, using its ID. A tool that is not mapped stays open to everyone who can use it now.
      </p>
      <Panel query={query} empty={!query.data?.length} emptyText="No components.">
        <Table head={["Component", "ID", "State", "Curriculum", "Outcomes"]}>
          {query.data?.map((c) => (
            <tr key={c.key} className="border-t align-top">
              <td className="p-3">
                {c.area} · {c.label}
                <p className="mt-1 text-xs text-slate-500">{c.does}</p>
              </td>
              <td className="p-3 text-xs">{c.key}</td>
              <td className="p-3">{capabilityText[c.status]}</td>
              <td className="p-3">{alignmentText[c.alignment]}</td>
              <td className="p-3">{c.outcomes}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  );
}

function AddLink({ record }: { record: RegistryRecord }) {
  const client = useQueryClient();
  const [target, setTarget] = useState("lab");
  const [id, setId] = useState("");
  const add = useMutation({
    mutationFn: () =>
      registryApi.addFeatureLink({ fingerprint: record.fingerprint, candidate: record.id, target, target_id: id.trim() }),
    onSuccess: () => {
      setId("");
      void client.invalidateQueries({ queryKey: ["curriculum-registry", "links"] });
    },
  });
  return (
    <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
      <h3 className="text-sm font-semibold">Link existing content (optional)</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium">
          Content
          <select className={input} value={target} onChange={(e) => setTarget(e.target.value)}>
            {Object.entries(targetText).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium">
          Content ID
          <input className={input} required maxLength={100} value={id} onChange={(e) => setId(e.target.value)} />
        </label>
        <button className={button} disabled={!id.trim() || add.isPending}>Link</button>
      </div>
      {add.isSuccess && <p role="status" className="text-xs text-slate-600">Linked.</p>}
      {add.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(add.error, "Could not add this link.")}</p>}
    </form>
  );
}

/** One decision for a subject's outcomes that were read without a problem. The rest are reviewed one by one. */
/** Approves the checked outcomes of a grade, subject, document or strand. Exceptions are always left out. */
function ApproveTogether({ scope: chosen }: { scope: Pick<ReviewScope, "fingerprint" | "level" | "course"> }) {
  const client = useQueryClient();
  const [reason, setReason] = useState("");
  const [strand, setStrand] = useState("");
  const [edition, setEdition] = useState("");
  const [sources, setSources] = useState(false);
  const whole: ReviewScope = { ...chosen, action: "APPROVE", ...(sources ? { sources: "yes" as const } : {}) };
  const scope: ReviewScope = { ...whole, ...(strand ? { strand } : {}), ...(edition ? { edition } : {}) };
  const choices = useQuery({ queryKey: ["curriculum-registry", "subject-count", whole], queryFn: () => registryApi.subjectCount(whole) });
  const count = useQuery({ queryKey: ["curriculum-registry", "subject-count", scope], queryFn: () => registryApi.subjectCount(scope) });
  const approve = useMutation({
    mutationFn: () => registryApi.reviewSubject({ ...scope, expected: count.data!.ready, reason: reason.trim() }),
    onSettled: () => void client.invalidateQueries({ queryKey: ["curriculum-registry"] }),
  });
  const ready = count.data?.ready ?? 0;
  const pick = (label: string, value: string, set: (v: string) => void, items: { name: string; ready: number; waiting: number }[]) =>
    items.length > 1 || value ? (
      <label className="block text-sm">
        {label}
        <select className={input} value={value} onChange={(e) => set(e.target.value)}>
          <option value="">All</option>
          {items.filter((i) => i.name).map((i) => <option key={i.name} value={i.name}>{i.name} ({i.ready} of {i.waiting} ready)</option>)}
        </select>
      </label>
    ) : null;
  return (
    <form className="space-y-2 rounded-lg border p-3" onSubmit={(e) => { e.preventDefault(); approve.mutate(); }}>
      <h3 className="text-sm font-semibold">Approve checked outcomes together</h3>
      {pick("Source document", edition, setEdition, choices.data?.editions ?? [])}
      {pick("Strand", strand, setStrand, choices.data?.strands ?? [])}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={sources} onChange={(e) => setSources(e.target.checked)} />
        I have also checked the source documents and subjects, so approve them with these outcomes
      </label>
      <p className="text-sm text-slate-600">
        {count.isLoading ? "Counting…" : `${ready} of ${count.data?.waiting ?? 0} waiting outcomes can be approved together.`}
      </p>
      {!!count.data && Object.keys(count.data.excluded).length > 0 && (
        <ul className="list-disc pl-5 text-sm text-slate-600">
          {Object.entries(count.data.excluded).map(([k, n]) => <li key={k}>{n} left out: {excludedText[k] ?? k}</li>)}
        </ul>
      )}
      <label className="block text-sm">
        How you checked them
        <textarea className={input} rows={2} minLength={5} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <button className={button} disabled={!ready || ready > 5000 || count.isFetching || reason.trim().length < 5 || approve.isPending}>Approve {ready} outcomes</button>
      {ready > 5000 && <p className="text-sm">Choose a subject or strand: at most 5,000 outcomes can be approved at once.</p>}
      {approve.data && <p role="status" className="text-sm">{approve.data.outcomes} outcomes approved.</p>}
      {(approve.error ?? count.error) && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(approve.error ?? count.error, "Could not approve these outcomes.")}</p>}
    </form>
  );
}

/** What a person could approve in each subject after reading it, and what is kept out. */
function Batches({ fingerprint, level, onPick }: { fingerprint: string; level: string; onPick: (course: string) => void }) {
  const batches = useQuery({ queryKey: ["curriculum-registry", "batches", fingerprint, level], queryFn: () => registryApi.reviewBatches(fingerprint, level) });
  return (
    <Panel query={batches} empty={!batches.data?.length} emptyText="Nothing is waiting for review in this level.">
      <Table head={["Subject", "Ready after checking", "Left out"]}>
        {batches.data?.map((b) => (
          <tr key={b.course} className="border-t align-top">
            <td className="p-3">
              <button type="button" className="min-h-11 text-left font-medium underline" onClick={() => onPick(b.course)}>{b.subject}</button>
            </td>
            <td className="p-3">{b.ready} of {b.waiting}</td>
            <td className="p-3">
              {Object.entries(b.excluded).map(([k, n]) => <p key={k}>{n} {excludedText[k] ?? k}</p>)}
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

const sheetFields = [
  ["learningExperiences", "Learning experiences"], ["assessmentGuidance", "Assessment guidance"], ["assessmentRubric", "Assessment rubric"], ["inquiryQuestions", "Key inquiry questions"],
  ["coreCompetencies", "Core competencies"], ["values", "Values"], ["pertinentIssues", "Pertinent and contemporary issues"], ["suggestedResources", "Suggested resources"],
] as const;
/** Every outcome that can be approved, in full and in source order. A decision opens the ordinary review. */
function Sheet({ fingerprint, course }: { fingerprint: string; course: string }) {
  const sheet = useQuery({ queryKey: ["curriculum-registry", "sheet", fingerprint, course], queryFn: () => registryApi.reviewSheet(fingerprint, course) });
  const [open, setOpen] = useState<SheetOutcome>();
  const waiting = sheet.data?.filter((o) => o.status === "PENDING").length;
  return (
    <section aria-label="Outcomes to read" className="space-y-2">
      <h2 className="font-semibold">Outcomes to read{sheet.data && ` (${waiting} waiting)`}</h2>
      <Panel query={sheet} empty={!sheet.data?.length} emptyText="No outcome in this subject can be approved yet.">
        <ol className="divide-y rounded-xl border bg-white">
          {sheet.data?.map((o, i) => (
            <li key={o.id}>
              <details className="p-3 text-sm">
                <summary className="min-h-11 cursor-pointer">
                  <span className="font-medium">{i + 1}. {o.full.outcome}</span>
                  <span className="block text-xs text-slate-500">{o.full.strand} · {o.full.subStrand} · page {o.page_no} · {statusText[o.status]}{o.extracted!.problems.length > 0 && " · check first"}</span>
                </summary>
                {o.reason && <p className="mt-2">Last reason: {o.reason}</p>}
                <dl className="mt-2 space-y-2">
                  {sheetFields.filter(([k]) => o.full[k]).map(([k, label]) => (
                    <div key={k}><dt className="font-medium">{label}</dt><dd className="whitespace-pre-line break-words text-slate-700">{o.full[k]}</dd></div>
                  ))}
                  {!o.full.assessmentGuidance && !o.full.assessmentRubric && <div><dt className="font-medium">Assessment guidance</dt><dd>Not printed in the design.</dd></div>}
                  <div>
                    <dt className="font-medium">Source</dt>
                    <dd>
                      {o.source.title ?? "Untitled document"}, outcome on page {o.page_no}{o.source.first_page && `, details on pages ${o.source.first_page} to ${o.source.last_page ?? o.source.first_page}`}.
                      {" "}Edition: {o.source.version ?? "not recorded"}, {publicationText[o.source.publication ?? "UNCONFIRMED"]}.
                      {webUrl(o.preview_url) && <> <a className="font-semibold underline" href={o.preview_url} target="_blank" rel="noopener noreferrer">Open source document</a></>}
                    </dd>
                  </div>
                  {o.warnings.length > 0 && <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3"><dt className="font-medium">Warnings</dt><dd>{o.warnings.map((w) => <p key={w}>{w}</p>)}</dd></div>}
                </dl>
                <button type="button" className={`${button} mt-3`} onClick={() => setOpen(o)}>Approve, reject or correct</button>
              </details>
            </li>
          ))}
        </ol>
      </Panel>
      {open && (
        <Review key={open.id} type="CANDIDATE" onClose={() => setOpen(undefined)}
          row={{ record: open, extracted: open.extracted, title: open.full.outcome, meta: `${open.full.subStrand} · page ${open.page_no}`, source: webUrl(open.preview_url) }} />
      )}
    </section>
  );
}

function ReviewTogether({ levels }: { levels: string[] }) {
  const [level, setLevel] = useState("");
  const [course, setCourse] = useState("");
  const subjects = useQuery({ queryKey: ["curriculum-registry", "subjects", level], queryFn: () => registryApi.subjects({ level }), enabled: !!level });
  const chosen = subjects.data?.find((s) => `${level}-${s.id}` === course);
  const fingerprint = chosen?.fingerprint ?? subjects.data?.[0]?.fingerprint;
  return (
    <>
      <p className="text-sm text-slate-600">Read the outcomes against their source first. Outcomes with an unsettled problem, or from a source without recorded permission, are never included.</p>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs font-medium">
          Level
          <select className={input} value={level} onChange={(e) => { setLevel(e.target.value); setCourse(""); }}>
            <option value="">Choose a level</option>
            {levels.map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">
          Subject
          <select className={input} value={course} disabled={!subjects.data?.length} onChange={(e) => setCourse(e.target.value)}>
            <option value="">All subjects</option>
            {subjects.data?.map((s) => <option key={s.fingerprint + s.id} value={`${level}-${s.id}`}>{s.label}</option>)}
          </select>
        </label>
      </div>
      {subjects.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(subjects.error, "Could not load the subjects.")}</p>}
      {level && fingerprint && !course && <Batches fingerprint={fingerprint} level={level} onPick={setCourse} />}
      {level && fingerprint && course && <SubjectBrief fingerprint={fingerprint} course={course} />}
      {level && fingerprint && course && <Sheet key={course} fingerprint={fingerprint} course={course} />}
      {level && fingerprint && <ApproveTogether key={`${level}:${course}`} scope={{ fingerprint, level, ...(course ? { course } : {}) }} />}
    </>
  );
}

function Gaps() {
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [issuePage, setIssuePage] = useState(1);
  const filters = { page, ...(kind ? { kind } : {}), ...(search.trim() ? { search: search.trim() } : {}) };
  const gaps = useQuery({ queryKey: ["curriculum-registry", "gaps", filters], queryFn: () => registryApi.gaps(filters) });
  const issues = useQuery({
    queryKey: ["curriculum-registry", "issues", issuePage],
    queryFn: () => registryApi.issues(issuePage),
  });
  return (
    <>
      <h2 className="text-lg font-semibold">Found in the imported records</h2>
      <div className="flex flex-wrap gap-3">
        <label className="text-xs font-medium">
          Problem
          <select className={input} value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
            <option value="">All problems</option>
            {Object.entries(gapText).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <Search value={search} onChange={(v) => { setSearch(v); setPage(1); }} />
      </div>
      <Panel query={gaps} empty={!gaps.data?.items.length} emptyText="No gaps found.">
        <Table head={["Problem", "Record"]}>
          {gaps.data?.items.map((g) => (
            <tr key={g.fingerprint + g.kind + g.id} className="border-t">
              <td className="p-3">{gapText[g.kind] ?? g.kind}</td>
              <td className="break-words p-3">{g.label}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {gaps.data && <Pages page={page} last={page * gaps.data.pageSize >= gaps.data.total} onChange={setPage} />}
      <h2 className="text-lg font-semibold">Noted by the source package</h2>
      <Panel query={issues} empty={!issues.data?.items.length} emptyText="No issues recorded.">
        <Table head={["Area", "Concern", "Suggested resolution"]}>
          {issues.data?.items.map((i) => (
            <tr key={i.fingerprint + i.id} className="border-t align-top">
              <td className="p-3">{i.source_area}</td>
              <td className="p-3">{i.concern}</td>
              <td className="p-3">{i.settled ? `Settled. ${i.settled}` : i.resolution}</td>
            </tr>
          ))}
        </Table>
      </Panel>
      {issues.data && (
        <Pages page={issuePage} last={issues.data.items.length < issues.data.pageSize} onChange={setIssuePage} />
      )}
    </>
  );
}

function Review({ type, row, onClose }: { type: ReviewEntity; row: Row; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const { record } = row;
  const client = useQueryClient();
  // What the document says, with any corrections on top. Only real changes are saved as corrections.
  const shown: Record<string, string> = {
    ...(row.extracted && {
      strand: row.extracted.strand,
      subStrand: row.extracted.subStrand,
      outcome: row.extracted.outcome,
      ...row.extracted.guidance,
    }),
    ...record.details,
  };
  const [details, setDetails] = useState<Record<string, string>>(shown);
  const [reason, setReason] = useState("");
  const [rights, setRights] = useState(false);
  const [covers, setCovers] = useState("");
  const holder = holderOf(row.sourceState);
  const recorded = type === "EDITION" && !!record.details.rightsHolder;
  const history = useQuery({
    queryKey: ["curriculum-registry", "history", type, record.fingerprint, record.id],
    queryFn: () => registryApi.history(type, record.fingerprint, record.id),
  });
  const changed = Object.fromEntries(
    fields[type]
      .map(([k]) => [k, details[k] ?? ""] as const)
      .filter(([k, v]) => v.trim() !== (shown[k] ?? "").trim()),
  );
  const dirty = Object.keys(changed).length > 0;
  const decide = useMutation({
    mutationFn: (action: ReviewAction) =>
      registryApi.review({
        type,
        fingerprint: record.fingerprint,
        id: record.id,
        action,
        expectedVersion: record.version,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(action === "CORRECT" ? { corrections: changed } : {}),
        ...(type === "EDITION" && action === "APPROVE" ? { rightsConfirmed: rights || recorded } : {}),
        ...(action === "CONFIRM_RIGHTS" ? { rightsHolder: holder, rightsScope: covers.trim() } : {}),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["curriculum-registry"] });
      onClose();
    },
  });
  const editable = record.status === "PENDING" || record.status === "APPROVED";
  const blocked = (action: ReviewAction) => {
    if (decide.isPending || dirty) return true;
    if (action === "CONFIRM_RIGHTS") return reason.trim().length < 10 || covers.trim().length < 10;
    if (action !== "APPROVE") return !reason.trim();
    return type === "EDITION" && (!(rights || recorded) || !reason.trim());
  };
  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-label="Curriculum review"
      className="max-h-[90vh] w-[min(760px,95vw)] rounded-xl p-0 backdrop:bg-slate-900/50"
    >
      <section className="space-y-4 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold">{row.title}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {row.meta} · {statusText[record.status]}
            </p>
            {record.reason && <p className="mt-1 text-sm">Last reason: {record.reason}</p>}
          </div>
          <button className={button} onClick={onClose}>
            Close
          </button>
        </div>
        {row.source && (
          <a className="text-sm font-semibold underline" href={row.source} target="_blank" rel="noopener noreferrer">
            Open source document
          </a>
        )}
        {row.extracted?.problems.map((p) => (
          <p key={p} role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">Check against the source: {p}</p>
        ))}
        {fields[type].map(([k, label]) => (
          <label key={k} className="block text-sm">
            {label}
            <textarea
              className={input}
              rows={k === "outcome" || (details[k]?.length ?? 0) > 120 ? 4 : 1}
              maxLength={20000}
              disabled={!editable}
              value={details[k] ?? ""}
              onChange={(e) => setDetails({ ...details, [k]: e.target.value })}
            />
          </label>
        ))}
        {editable && (
          <button
            className={button}
            disabled={!dirty || decide.isPending}
            onClick={() => decide.mutate("CORRECT")}
          >
            {actionText.CORRECT}
          </button>
        )}
        {record.status === "APPROVED" && (
          <p className="text-xs text-slate-500">Saving corrections removes approval until it is approved again.</p>
        )}
        <label className="block text-sm">
          {type === "EDITION" && record.status === "PENDING" ? "Reason or basis for usage rights" : "Reason"}
          <textarea className={input} rows={2} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {recorded && (
          <p role="note" className="rounded-lg border p-3 text-sm">
            Permission from {holderText[record.details.rightsHolder as keyof typeof holderText] ?? record.details.rightsHolder}: {record.details.rightsScope} Evidence: {record.details.rightsEvidence}
          </p>
        )}
        {type === "EDITION" && editable && !recorded && (
          <label className="block text-sm">
            What the permission from {holderText[holder]} covers. Put the evidence you hold in the reason above.
            <textarea className={input} rows={2} maxLength={1000} value={covers} onChange={(e) => setCovers(e.target.value)} />
          </label>
        )}
        {type === "EDITION" && record.status === "PENDING" && !recorded && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
            I have confirmed that we may use this document
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {[...actionsFor[record.status], ...(recorded ? ["WITHDRAW_RIGHTS" as const] : type === "EDITION" && editable ? ["CONFIRM_RIGHTS" as const] : [])].map((action) => (
            <button key={action} className={button} disabled={blocked(action)} onClick={() => decide.mutate(action)}>
              {actionText[action]}
            </button>
          ))}
        </div>
        {dirty && <p className="text-xs text-slate-500">Save your corrections before making a decision.</p>}
        {decide.error && (
          <p role="alert" className="text-sm text-red-700">
            {apiErrorMessage(decide.error, "Could not save this decision.")}
          </p>
        )}
        {type === "COURSE" && record.status === "APPROVED" && <ApproveTogether scope={{ fingerprint: record.fingerprint, course: record.id }} />}
        {type === "CANDIDATE" && record.status === "APPROVED" && <AddLink record={record} />}
        <h3 className="font-semibold">Review history</h3>
        {history.error ? (
          <p role="alert" className="text-sm text-red-700">
            {apiErrorMessage(history.error, "Could not load the history.")}
          </p>
        ) : history.data?.events.length ? (
          <ol className="divide-y rounded-lg border text-sm">
            {history.data.events.map((e) => (
              <li key={e.id} className="p-3">
                <p>
                  {statusText[e.from_status]} → {statusText[e.to_status]} · {e.actor_name} ·{" "}
                  {new Date(e.created_at).toLocaleString("en-KE")}
                </p>
                {e.reason && <p className="mt-1 text-slate-500">{e.reason}</p>}
                {Object.entries(e.changes).map(([k, v]) =>
                  typeof v === "boolean" ? null : (
                    <p key={k} className="mt-1 break-words text-xs text-slate-500">
                      {k}: {v.from ?? "empty"} → {v.to ?? "empty"}
                    </p>
                  ),
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">{history.isLoading ? "Loading…" : "No decisions yet."}</p>
        )}
      </section>
    </dialog>
  );
}
