import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api, apiErrorMessage } from "../../api/axios";
import { workspaceApi, type TraineeChoices } from "../../api/workspace.api";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";
import { TraineeCoach } from "./TraineeCoach";
import { PublishedDocuments, usePublished } from "./PublishedDocuments";
import { PersonalDocuments } from "./PersonalDocuments";
import { Career } from "./Career";
import { MicroteachingStudio } from "./MicroteachingStudio";
import { PracticeJourney } from "./PracticeJourney";

export function TraineeWorkspace() {
  const me = useAuthStore((s) => s.user?.id);
  const client = useQueryClient();
  const [params, setParams] = useSearchParams(), asked = params.get("section");
  const section: Section = SECTIONS.find(([key]) => key === asked)?.[0] ?? "documents";
  const profile = useQuery({ queryKey: ["trainee-profile", me], queryFn: workspaceApi.trainee });
  const meta = [
    "Diploma in Teacher Education",
    profile.data?.institution,
    profile.data?.year_of_study && `Year ${profile.data.year_of_study}`,
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Trainee workspace" meta={meta.filter(Boolean).join(" · ")} />
      {profile.data && !profile.data.onboarded && section !== "choices" && (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white px-4 py-3 text-sm">
          Choose your diploma learning areas and the classes you practise in.
          <button className="min-h-11 font-semibold underline" onClick={() => setParams({ section: "choices" }, { replace: true })}>Choose now</button>
        </p>
      )}
      <nav aria-label="Workspace sections" className="flex flex-wrap gap-2">
        {SECTIONS.map(([key, label]) => (
          <button key={key} className={`min-h-11 rounded-lg border px-4 text-sm font-medium ${section === key ? "border-[#101820] bg-[#101820] text-white" : "bg-white"}`} aria-current={section === key ? "page" : undefined}
            onClick={() => setParams(key === "documents" ? {} : { section: key }, { replace: true })}>{label}</button>
        ))}
      </nav>
      {section === "documents" ? (
        <>
          <h2 className="text-lg font-semibold">My documents</h2>
          <PersonalDocuments />
        </>
      ) : section === "coach" ? <TraineeCoach onSaved={() => { void client.invalidateQueries({ queryKey: ["workspace-documents"] }); setParams({}, { replace: true }); }} /> : section === "choices" ? <><MyDetails /><Choices /></> : section === "studio" ? <MicroteachingStudio /> : section === "career" ? <Career /> : (
        <>
          {section === "practice" && <PracticeJourney onStudio={() => setParams({ section: "studio" }, { replace: true })} />}
          <Resources of={section} />
        </>
      )}
    </div>
  );
}

const SECTIONS = [["documents", "My documents"], ["coach", "Learning coach"], ["study", "Study"], ["practice", "Teaching practice"], ["studio", "Microteaching studio"], ["career", "Interview and career"], ["choices", "My learning areas"]] as const;
type Section = (typeof SECTIONS)[number][0];
const PARTS: Record<"study" | "practice", [string, string][]> = {
  study: [["trainee.study", "Notes and study guides"], ["trainee.assessment", "Practice questions and mock examinations"], ["trainee.methodology", "Subject methodology"], ["trainee.research", "Research and projects"]],
  practice: [["trainee.microteaching", "Microteaching"], ["trainee.teaching-practice", "Lesson planning and observation"], ["trainee.resources", "Teaching resources"], ["trainee.portfolio", "Portfolio templates"]],
};

function Resources({ of }: { of: "study" | "practice" }) {
  const parts = PARTS[of], found = usePublished(parts.map(([key]) => key));
  return (
    <div>
      <p className="text-sm text-slate-600">
        {of === "study" ? "Reviewed resources for your diploma learning areas." : "Reviewed resources for the classes you practise in. You write your own lesson plans and journals in My documents."}
      </p>
      {parts.map(([key, title]) => <PublishedDocuments key={key} component={key} title={title} />)}
      {!found.length && <p className="mt-4 rounded-xl border bg-white p-4 text-sm text-slate-600">Nothing has been published here yet.</p>}
      <Link to="/trainee/curriculum" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline">Browse the curriculum</Link>
    </div>
  );
}

const levelName = (l: string) => l.replace(/^G/, "Grade ");
/** A trainee studies the diploma course and practises with a school curriculum. Both choices only change what is listed first. */
function MyDetails() {
  const me = useAuthStore((s) => s.user?.id), client = useQueryClient();
  const profile = useQuery({ queryKey: ["trainee-profile", me], queryFn: workspaceApi.trainee });
  const [form, setForm] = useState<{ name: string; institution: string; year: string } | null>(null);
  const save = useMutation({
    mutationFn: () => workspaceApi.saveTrainee({ name: form!.name.trim(), institution: form!.institution.trim() || undefined, year_of_study: Number(form!.year) || undefined }),
    onSuccess: (p) => { client.setQueryData(["trainee-profile", me], p); setForm(null); },
  });
  if (!profile.data) return null;
  const p = profile.data, value = form ?? { name: p.name, institution: p.institution ?? "", year: p.year_of_study ? String(p.year_of_study) : "" };
  const field = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal";
  const set = (d: Partial<typeof value>) => { save.reset(); setForm({ ...value, ...d }); };
  return (
    <form aria-label="My details" className="mb-4 grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="text-sm font-medium">Full name<input className={field} required minLength={2} maxLength={120} value={value.name} onChange={(e) => set({ name: e.target.value })} /></label>
      <label className="text-sm font-medium">College (optional)<input className={field} maxLength={150} value={value.institution} onChange={(e) => set({ institution: e.target.value })} /></label>
      <label className="text-sm font-medium">Year of study<select className={field} value={value.year} onChange={(e) => set({ year: e.target.value })}><option value="">Not set</option>{[1, 2, 3, 4, 5, 6].map((y) => <option key={y} value={y}>Year {y}</option>)}</select></label>
      <p className="text-xs text-slate-500 sm:col-span-2">{p.email} · signs in with {[p.signs_in_with?.google && "Google", p.signs_in_with?.password && "a password"].filter(Boolean).join(" or ")}</p>
      <button className="min-h-11 rounded-lg border px-4 text-sm font-medium disabled:opacity-50" disabled={!form || save.isPending}>{save.isPending ? "Saving…" : "Save my details"}</button>
      {save.error && <p role="alert" className="text-sm text-red-700 sm:col-span-3">{apiErrorMessage(save.error, "Your details could not be saved.")}</p>}
    </form>
  );
}
function Choices() {
  const me = useAuthStore((s) => s.user?.id), client = useQueryClient();
  const options = useQuery({ queryKey: ["trainee-choices", me], queryFn: workspaceApi.choices });
  const [edited, setEdited] = useState<TraineeChoices | null>(null);
  const save = useMutation({ mutationFn: workspaceApi.choose, onSuccess: () => { void client.invalidateQueries({ queryKey: ["trainee-choices"] }); void client.invalidateQueries({ queryKey: ["explorer"] }); } });
  if (options.error) return <p role="alert" className="text-sm text-red-700">{apiErrorMessage(options.error, "Your choices could not be loaded.")}</p>;
  if (!options.data) return <p role="status" className="text-sm">Loading…</p>;
  const value = edited ?? options.data.chosen;
  const offered = [...new Set(options.data.practice_subjects.filter((s) => value.practice_levels.includes(s.level)).map((s) => s.subject))].sort();
  const box = (legend: string, field: keyof TraineeChoices, list: readonly string[], name = (s: string) => s) => (
    <fieldset className="rounded-xl border bg-white p-4">
      <legend className="px-1 text-sm font-semibold">{legend}</legend>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {list.map((item) => (
          <label key={item} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={value[field].includes(item)} onChange={(e) => { save.reset(); setEdited({ ...value, [field]: e.target.checked ? [...value[field], item] : value[field].filter((x) => x !== item) }); }} />
            {name(item)}
          </label>
        ))}
      </div>
      {!list.length && <p className="text-sm text-slate-600">{field === "practice_subjects" ? "Choose a class first." : "These are not available yet."}</p>}
    </fieldset>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ ...value, practice_subjects: value.practice_subjects.filter((s) => offered.includes(s)) }); }}>
      {box("Diploma learning areas", "learning_areas", options.data.learning_areas)}
      {box("Classes for teaching practice", "practice_levels", options.data.practice_levels, levelName)}
      {box("Subjects for teaching practice", "practice_subjects", offered)}
      <p className="text-xs text-slate-500">This does not give access to any school.</p>
      {save.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "Your choices could not be saved.")}</p>}
      <button className="min-h-11 rounded-lg bg-[#101820] px-4 text-sm text-white disabled:opacity-50" disabled={save.isPending || !edited}>{save.isPending ? "Saving…" : "Save"}</button>
      {save.isSuccess && <span role="status" className="ml-3 text-sm">Saved.</span>}
    </form>
  );
}

/** A finished trainee keeps the same account and documents as an independent teacher. */
export function TraineeTransition() {
  const navigate = useNavigate();
  const [grade, setGrade] = useState(7);
  const [subject, setSubject] = useState("");
  const [school, setSchool] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const subjects = useQuery({
    queryKey: ["teacher-subjects"],
    queryFn: () => api.get<{ grade: number; subject: string }[]>("/auth/teacher/subjects").then((r) => r.data),
  });
  const move = useMutation({
    mutationFn: () =>
      workspaceApi.transition({ school_name: school.trim() || undefined, teaching_subjects: [{ grade, subject }] }),
    onSuccess: (session) => {
      useAuthStore.getState().setSession(session);
      navigate("/teacher/productivity", { replace: true });
    },
  });
  const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
  return (
    <div className="space-y-5">
      <PageHeader title="Become an independent teacher" meta="For trainees who have finished their diploma." />
      <form
        className="max-w-xl space-y-4 rounded-xl border bg-white p-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          move.mutate();
        }}
      >
        <p className="text-sm text-slate-600">
          Your sign-in details and documents stay the same. This does not include a subscription or access to any school,
          and it cannot be undone here.
        </p>
        <label className="block text-sm font-medium">
          Grade you teach
          <select
            className={input}
            value={grade}
            onChange={(e) => {
              setGrade(Number(e.target.value));
              setSubject("");
            }}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Grade {n}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Subject
          <select className={input} required value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">Choose subject</option>
            {subjects.data?.filter((s) => s.grade === grade).map((s) => <option key={s.subject}>{s.subject}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">
          School name <span className="font-normal text-slate-400">(optional, for document headings)</span>
          <input className={input} maxLength={150} value={school} onChange={(e) => setSchool(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />I have finished my
          training
        </label>
        {(move.error || subjects.error) && (
          <p role="alert" className="text-sm text-red-700">
            {apiErrorMessage(move.error ?? subjects.error, "Your account could not be changed.")}
          </p>
        )}
        <button
          className="min-h-11 rounded-lg bg-[#101820] px-4 text-sm text-white disabled:opacity-50"
          disabled={!confirmed || !subject || move.isPending}
        >
          {move.isPending ? "Changing…" : "Change my account"}
        </button>
      </form>
    </div>
  );
}
