import { Link, useSearchParams } from "react-router-dom";
import { mathematicsApi } from "../../api/mathematics.api";
import { useAuthStore } from "../../store/auth.store";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "../../api/axios";
import { pathwayKey, subjectKey, trackKey } from "../../../../backend/src/student/student-scope.policy";
import { MathematicsChoice } from "./MathematicsChoice";
import { useLevels, useLevelSubjects } from "../academic/CurriculumPicker";
import { combinationsFor } from "../academic/selection";
import { CORE_ASSIGNMENT_SUBJECTS } from "../../../../backend/src/student/assignment-subjects";
export interface SubjectChoice {
  track_id?: number;
  elective_subjects: string[];
  /** A ministry combination the electives were filled from. */
  combination_id?: string;
}
interface Options {
  grade: number;
  subjects: string[];
  core_subjects: string[];
  recommendations: {
    subject: string;
    pathway: string | null;
    track: string | null;
  }[];
  tracks: { id: number; name: string; pathway: string }[];
}
export function SubjectSelectionFields({
  grade,
  pathway,
  value,
  onChange,
  currentTrack,
  compact = false,
}: {
  grade: number;
  pathway?: string;
  currentTrack?: { id: number; name: string; pathway: string } | null;
  compact?: boolean;
  value: SubjectChoice;
  onChange: (v: SubjectChoice) => void;
}) {
  const [electiveSearch, setElectiveSearch] = useState("");
  const data = useQuery({
    queryKey: ["subject-options", grade],
    enabled: grade >= 10 && grade <= 12,
    queryFn: () =>
      api
        .get<Options>(`/student/subject-options?grade=${grade}`)
        .then((r) => r.data),
    retry: false,
  });
  const catalogue = useLevelSubjects(grade >= 10 && grade <= 12 ? `G${grade}` : "");
  const levels = useLevels(), [picked, setPicked] = useState("");
  const options = data.data,
    all = [
      ...(options?.tracks ?? []),
      ...(currentTrack && !options?.tracks.some((t) => t.id === currentTrack.id)
        ? [currentTrack]
        : []),
    ],
    selected = all.find((t) => t.id === value.track_id),
    // The caller's pathway, else the one just chosen here, else the one already recorded.
    within = pathway ?? (picked || selected?.pathway || ""),
    tracks = all.filter((t) => pathwayKey(t.pathway) === pathwayKey(within)),
    pathways = levels.data?.pathways?.map((p) => p.pathway) ?? [...new Set(all.map((t) => t.pathway))];
  const subjects = (options?.subjects ?? []).filter(
    (s) =>
      !CORE_ASSIGNMENT_SUBJECTS.some((c) => subjectKey(c) === subjectKey(s)),
  );
  const recommended = new Set(
    (options?.recommendations ?? [])
      .filter(
        (r) =>
          selected &&
          // The official source often names only the pathway; then every track of it has the subject.
          (!r.track || trackKey(r.track) === trackKey(selected.name)) &&
          pathwayKey(r.pathway) === pathwayKey(selected.pathway),
      )
      .map((r) => subjectKey(r.subject)),
  );
  const combinations = selected
    ? combinationsFor(catalogue.data, selected.pathway, selected.name, levels.data?.pathways?.find((p) => p.pathway === selected.pathway)?.tracks.map((t) => t.name) ?? [])
    : [];
  if (data.isPending)
    return (
      <p role="status" className="text-sm text-slate-500">
        Loading subject choices…
      </p>
    );
  if (data.isError)
    return (
      <p role="alert" className="text-sm text-amber-900">
        {apiErrorMessage(
          data.error,
          "Subject choices could not load. Please retry.",
        )}{" "}
        <button type="button" className="min-h-11 font-semibold underline" onClick={() => void data.refetch()}>Try again</button>
      </p>
    );
  const group = (label: string, items: string[]) => (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-xs font-semibold text-slate-500">
        {label}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((s) => {
          const checked = value.elective_subjects.some(
            (v) => subjectKey(v) === subjectKey(s),
          );
          return (
            <label
              key={s}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm ${checked ? "border-[#8ca42d] bg-[#f5f7ed]" : "border-slate-200 bg-white"}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && value.elective_subjects.length >= 3}
                onChange={() =>
                  onChange({
                    ...value,
                    combination_id: undefined,
                    elective_subjects: checked
                      ? value.elective_subjects.filter(
                          (v) => subjectKey(v) !== subjectKey(s),
                        )
                      : [...value.elective_subjects, s],
                  })
                }
              />
              {s}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
  return (
    <div className="space-y-4">
      {pathway === undefined && (
        <label className="block text-sm font-medium">
          Pathway
          <select
            aria-label="Senior school pathway"
            value={pathways.find((p) => pathwayKey(p) === pathwayKey(within)) ?? ""}
            onChange={(e) => {
              setPicked(e.target.value);
              onChange({ ...value, track_id: undefined, elective_subjects: [], combination_id: undefined });
            }}
            className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
          >
            <option value="">Choose a pathway</option>
            {pathways.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
      )}
      {!!within && !tracks.length && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          The tracks of {within} are not set up for Grade {grade} yet. Choose another pathway, or tell your school or Assignment Hub support so they can add them.{" "}
          <button type="button" className="min-h-11 font-semibold underline" onClick={() => { void data.refetch(); void levels.refetch(); }}>Try again</button>
        </p>
      )}
      {!!tracks.length && <label className="block text-sm font-medium">
        Track
        <select
          aria-label="Senior school track"
          value={value.track_id ?? ""}
          onChange={(e) =>
            onChange({
              ...value,
              track_id: Number(e.target.value) || undefined,
              // Electives belong to the track they were chosen for.
              elective_subjects: [],
              combination_id: undefined,
            })
          }
          className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
        >
          <option value="">Choose your track</option>
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.pathway} · {t.name}
            </option>
          ))}
        </select>
      </label>}
      {(!compact || selected) && (
        <>
          {!!combinations.length && (
            <label className="block text-sm font-medium">
              Ministry of Education combination <span className="font-normal text-slate-500">(optional)</span>
              <select
                className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
                value={value.combination_id ?? ""}
                onChange={(e) => {
                  const c = combinations.find((x) => x.id === e.target.value);
                  onChange({ ...value, combination_id: c?.id, elective_subjects: c ? c.subjects : [] });
                }}
              >
                <option value="">Choose my own three electives</option>
                {combinations.map((c) => <option key={c.id} value={c.id}>{c.code}: {c.subjects.join(", ")}</option>)}
              </select>
            </label>
          )}
          <div>
            <p className="mb-2 text-sm font-semibold">
              Electives{" "}
              <span className="font-normal text-slate-500">
                {value.elective_subjects.length}/3
              </span>
            </p>
            <p className="text-xs text-slate-500">
              Core subjects are included. Select three electives.
            </p>
          </div>
          {!compact && (
            <p className="text-xs text-slate-500">
              Core: {CORE_ASSIGNMENT_SUBJECTS.join(" · ")}
            </p>
          )}
          {selected &&
            group(
              "Your track",
              subjects.filter((s) => recommended.has(subjectKey(s))),
            )}
          {compact && selected ? (
            <details className="rounded-lg border border-slate-200 px-3 py-2">
              <summary className="cursor-pointer py-1 text-sm text-slate-600">
                Other electives{" "}
                {value.elective_subjects.some(
                  (s) => !recommended.has(subjectKey(s)),
                )
                  ? `(${value.elective_subjects.filter((s) => !recommended.has(subjectKey(s))).length} selected)`
                  : "(optional)"}
              </summary>
              <div className="space-y-3 pb-1 pt-3">
                <input
                  type="search"
                  aria-label="Search other electives"
                  placeholder="Search a subject"
                  value={electiveSearch}
                  onChange={(e) => setElectiveSearch(e.target.value)}
                  className="min-h-11 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
                {group(
                  "Other electives",
                  subjects.filter(
                    (s) =>
                      !recommended.has(subjectKey(s)) &&
                      s
                        .toLowerCase()
                        .includes(electiveSearch.trim().toLowerCase()),
                  ),
                )}
              </div>
            </details>
          ) : (
            group(
              selected ? "Other electives" : "Available electives",
              subjects.filter(
                (s) => !selected || !recommended.has(subjectKey(s)),
              ),
            )
          )}
        </>
      )}
    </div>
  );
}
interface Enrolment {
  grade: number | null;
  independent?: boolean;
  can_change?: boolean;
  combination?: { id: string; code: string } | null;
  elective_subjects: string[];
  track_id: number | null;
  current_track?: { id: number; name: string; pathway: string } | null;
}
/**
 * The learner's academic profile. Independent learners correct their own grade and subjects;
 * a school learner completes what is missing, and after that the school changes it.
 */
export function AssignmentSubjectSetup({ grade }: { grade: number }) {
  const client = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [params] = useSearchParams();
  const current = useQuery({
    queryKey: ["my-enrolled-subjects", user?.id, user?.schoolId],
    queryFn: () => api.get<Enrolment>("/student/subjects").then((r) => r.data),
    retry: false,
  });
  const [open, setOpen] = useState(params.get("subjects") === "open"),
    [chosenGrade, setGrade] = useState(grade),
    [value, setValue] = useState<SubjectChoice>({ elective_subjects: [] });
  useEffect(() => {
    if (current.data)
      setValue({
        track_id: current.data.track_id ?? undefined,
        elective_subjects: current.data.elective_subjects,
        combination_id: current.data.combination?.id,
      });
    setGrade(grade);
  }, [current.data, grade]);
  const save = useMutation({
    mutationFn: () => api.post("/student/subjects", { ...(chosenGrade >= 10 ? value : { elective_subjects: [] }), ...(chosenGrade !== grade ? { grade: chosenGrade } : {}) }),
    onSuccess: (response) => {
      if (chosenGrade !== grade) useAuthStore.setState((s) => (s.user ? { user: { ...s.user, grade: `Grade ${chosenGrade}` } } : {}));
      else
        client.setQueryData(
          ["student-content-scope", user?.id, user?.schoolId],
          (old: any) =>
            old
              ? {
                  ...old,
                  elective_subjects: response.data.elective_subjects,
                  assignment_subjects: [
                    ...(old.assignment_subjects?.includes("Essential Mathematics")
                      ? CORE_ASSIGNMENT_SUBJECTS.map((s) => (s === "Core Mathematics" ? "Essential Mathematics" : s))
                      : CORE_ASSIGNMENT_SUBJECTS),
                    ...response.data.elective_subjects,
                  ],
                  assignment_setup_required: false,
                }
              : old,
        );
      setOpen(false);
      void client.invalidateQueries();
    },
  });
  const senior = grade >= 10, independent = !!current.data?.independent;
  // Below Grade 10 there is nothing to choose except an independent learner's own grade.
  if (!senior && !independent) return null;
  const incomplete = senior && current.data?.elective_subjects.length !== 3, locked = current.data?.can_change === false;
  const track = current.data?.current_track;
  return (
    <section aria-label="My subjects" className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">
            {!senior ? `Grade ${grade}` : incomplete ? "Choose your three electives" : "Your electives"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {!senior
              ? "Change this if it is not your grade."
              : current.data?.elective_subjects.join(" · ") || "Core subjects only until electives are saved."}
          </p>
          {senior && track && <p className="mt-1 text-xs text-slate-500">{track.pathway} · {track.name}{current.data?.combination ? ` · combination ${current.data.combination.code}` : ""}</p>}
        </div>
        {locked ? (
          <p className="text-xs text-slate-500">Set by your school. Ask your school to change them.</p>
        ) : (
          <button
            onClick={() => setOpen(!open)}
            className="min-h-11 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium"
          >
            {open ? "Close" : senior ? "Manage subjects" : "Change grade"}
          </button>
        )}
      </div>
      {current.isError && (
        <p role="alert" className="mt-3 text-xs text-amber-900">
          {apiErrorMessage(current.error, "Your subjects could not load.")}
        </p>
      )}
      {open && !locked && current.data && (
        <div className="mt-5 space-y-4">
          {independent && (
            <label className="block text-sm font-medium">
              My grade
              <select
                className="mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
                value={chosenGrade}
                onChange={(e) => {
                  setGrade(Number(e.target.value));
                  setValue({ elective_subjects: [] });
                }}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((g) => <option key={g} value={g}>Grade {g}</option>)}
              </select>
            </label>
          )}
          {chosenGrade >= 10 && (
            <SubjectSelectionFields
              grade={chosenGrade}
              currentTrack={chosenGrade === grade ? track : null}
              value={value}
              onChange={setValue}
            />
          )}
          {save.isError && (
            <p role="alert" className="text-sm text-amber-900">
              {apiErrorMessage(save.error, "Subjects could not be saved.")}
            </p>
          )}
          <button
            disabled={save.isPending || (chosenGrade >= 10 ? value.elective_subjects.length !== 3 || !value.track_id : chosenGrade === grade)}
            onClick={() => save.mutate()}
            className="min-h-11 rounded-lg bg-[#101820] px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {save.isPending ? "Saving…" : chosenGrade >= 10 ? "Save subjects" : "Save grade"}
          </button>
        </div>
      )}
      <MathematicsChoice />
    </section>
  );
}

/** One line on the dashboard while a senior learner's subjects are incomplete. It never blocks anything. */
export function AcademicProfilePrompt({ show }: { show: boolean }) {
  const user = useAuthStore((s) => s.user);
  const mathematics = useQuery({ queryKey: ["my-mathematics", user?.id, user?.schoolId], queryFn: mathematicsApi.mine, retry: false, enabled: /^Grade 1[0-2]$/.test(user?.grade ?? "") });
  const choose = mathematics.data?.required && mathematics.data.can_choose && mathematics.data.selection === "PENDING_SELECTION";
  if (!show && !choose) return null;
  return (
    <p className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
      {show ? "Choose your track and three electives to see work for your subjects." : "Choose the mathematics subject you take."}
      <Link className="inline-flex min-h-11 items-center font-semibold text-[#536d00] underline" to="/student/my-assignments?subjects=open">{show ? "Choose my subjects" : "Choose mathematics"}</Link>
    </p>
  );
}

/** For a school administrator: records the track and electives a learner takes. */
export function SchoolLearnerSubjects({ learner, onDone }: { learner: { id: number; name: string; grade: number }; onDone: () => void }) {
  const [value, setValue] = useState<SubjectChoice>({ elective_subjects: [] });
  const url = `/student/school-learners/${learner.id}/subjects`;
  const current = useQuery({ queryKey: ["learner-subjects", learner.id], queryFn: () => api.get<Enrolment>(url).then((r) => r.data), retry: false });
  useEffect(() => {
    if (current.data) setValue({ track_id: current.data.track_id ?? undefined, elective_subjects: current.data.elective_subjects, combination_id: current.data.combination?.id });
  }, [current.data]);
  const client = useQueryClient();
  const save = useMutation({ mutationFn: () => api.post(url, value), onSuccess: () => { void client.invalidateQueries({ queryKey: ["learner-subjects", learner.id] }); onDone(); } });
  const button = "min-h-11 rounded-lg border bg-white px-4 text-xs font-semibold disabled:opacity-40";
  return (
    <section aria-label={`Subjects of ${learner.name}`} className="space-y-4 rounded-xl border bg-white p-4">
      <h2 className="text-lg font-semibold">{learner.name}</h2>
      {current.data && <SubjectSelectionFields grade={learner.grade} currentTrack={current.data.current_track} value={value} onChange={setValue} />}
      {(current.error ?? save.error) && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(current.error ?? save.error, "The subjects could not be saved.")}</p>}
      <div className="flex gap-2">
        <button className={button} disabled={save.isPending || value.elective_subjects.length !== 3 || !value.track_id} onClick={() => save.mutate()}>Save subjects</button>
        <button className={button} onClick={onDone}>Cancel</button>
      </div>
    </section>
  );
}
