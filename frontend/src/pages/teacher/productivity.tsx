import { TEACHING_GRADES, teachingGrade, teachingGradeName } from "../../../../backend/src/common/utils/teaching-grade";
import { CoverageView, OutcomePicker } from "../../features/teacher/Coverage";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceApi } from "../../api/workspace.api";
import { CurriculumPicker, useOutline } from "../../features/academic/CurriculumPicker";
import { chosenOutcomes, classSelection, EMPTY, type Selection } from "../../features/academic/selection";
import { PublishedDocuments } from "../../features/trainee/PublishedDocuments";
import {
  timetablePeriodError,
  timetableSaveError,
} from "../../utils/teacher-timetable";
import EvidenceRecords from "./EvidenceRecords";
import { useAuthStore } from "../../store/auth.store";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  createContext,
  useContext,
} from "react";
import { Link, useBlocker } from "react-router-dom";
import {
  CalendarDays,
  BookOpen,
  FilePenLine,
  NotebookPen,
  ClipboardList,
  Users,
  FolderCheck,
  Download,
  Plus,
  Trash2,
  Save,
  GripVertical,
  Lock,
  Check,
  AlertCircle,
} from "lucide-react";
import { teacherApi, type TeachingClass } from "../../api/teacher.api";
import { productivityApi as api } from "../../api/productivity.api";
import { api as http, apiErrorMessage } from "../../api/axios";
import { RichTextEditor } from "../../components/ui/RichTextEditor";
import "./productivity.css";
type Period = { term: string; year: number };
type Row = Record<string, any>;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const FIELDS = [
  "strand",
  "sub_strand",
  "learning_outcomes",
  "key_inquiry_questions",
  "learning_experiences",
  "resources",
  "assessment_methods",
];
const LABELS = [
  "Strand",
  "Sub-strand",
  "Learning outcomes",
  "Key inquiry questions",
  "Learning experiences",
  "Resources",
  "Assessment methods",
];
const EVIDENCE = [
  "TIMETABLE",
  "CURRICULUM",
  "SCHEMES",
  "LESSON_PLANS",
  "LESSON_NOTES",
  "WORK_RECORDS",
  "ASSESSMENTS",
  "MARKED_WORK",
  "CO_CURRICULAR",
  "CONDUCT",
  "MEETINGS",
  "APPRAISAL",
  "IEP",
  "PROFESSIONAL_DEVELOPMENT",
  "OBSERVATION",
  "COMMUNITY",
  "ICT",
  "TEACHING_AIDS",
];
const label = (pair: TeachingClass) =>
  `${pair.subject} · ${pair.stream.grade} ${pair.stream.name}`;
const uid = () => crypto.randomUUID();
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const UnsavedContext = createContext(false);
function useDocumentDraft<T>(initial: T) {
  const [value, setValue] = useState<T>(initial),
    [baseline, setBaseline] = useState(JSON.stringify(initial));
  const dirty = JSON.stringify(value) !== baseline;
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("teacher-document-dirty", { detail: dirty }),
    );
  }, [dirty]);
  useEffect(
    () => () => {
      window.dispatchEvent(
        new CustomEvent("teacher-document-dirty", { detail: false }),
      );
    },
    [],
  );
  const load = (next: T) => {
    setValue(next);
    setBaseline(JSON.stringify(next));
  };
  return [value, load, setValue, dirty] as const;
}

function useResource(path: string, params: Row = {}) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get(path, JSON.parse(key)));
      setError("");
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [path, key]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}
function ClassSelect({
  pairs,
  value,
  onChange,
}: {
  pairs: TeachingClass[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      aria-label="Assigned class"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Select assigned subject / class</option>
      {pairs.map((p) => (
        <option key={p.id} value={p.id}>
          {label(p)}
        </option>
      ))}
    </select>
  );
}
function ErrorText({ text }: { text: string }) {
  return text ? (
    <p className="tp-error" role="alert">
      <AlertCircle size={16} />
      {text}
    </p>
  ) : null;
}

type TeachingSelection = { grade: number; subject: string };
function TeachingProfileSetup({ onSaved }: { onSaved: () => void }) {
  const [catalogue, setCatalogue] = useState<TeachingSelection[]>([]);
  const [selections, setSelections] = useState<TeachingSelection[]>([{ grade: 7, subject: "" }]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([http.get<TeachingSelection[]>("/auth/teacher/subjects"), api.get("productivity/profile")])
      .then(([subjects, profile]) => {
        setCatalogue(subjects.data);
        const saved = profile?.teaching_subjects;
        if (Array.isArray(saved) && saved.length)
          setSelections(saved.map((item: TeachingSelection) => ({ grade: item.grade, subject: item.subject })));
      })
      .catch(() => setError("We could not load teaching subjects. Refresh and try again."));
  }, []);
  const save = async () => {
    if (selections.some((item) => !item.subject)) {
      setError("Choose a subject for each grade, or remove the empty row.");
      return;
    }
    setSaving(true); setError("");
    try {
      await api.save("productivity/profile", { teaching_subjects: selections }, true);
      onSaved();
    } catch (e) { setError(apiErrorMessage(e, "We could not save your teaching profile.")); }
    finally { setSaving(false); }
  };
  return <section className="mb-5 rounded-xl border border-[#c9d8ba] bg-[#f6faef] p-5">
    <p className="tp-eyebrow">SET UP YOUR DESK</p>
    <h2 className="mt-1 text-xl font-semibold text-slate-900">What do you teach?</h2>
    <p className="mt-1 text-sm text-slate-600">Add every grade and subject you teach. This personalises your planning tools and never gives you access to a school.</p>
    <div className="mt-4 space-y-2">
      {selections.map((item, index) => <div key={index} className="flex flex-wrap gap-2">
        <select aria-label={`Teaching grade ${index + 1}`} value={item.grade} onChange={(e) => setSelections(selections.map((current, i) => i === index ? { grade: Number(e.target.value), subject: "" } : current))}>
          {TEACHING_GRADES.map((grade) => <option key={grade} value={grade}>{teachingGradeName(grade)}</option>)}
        </select>
        <select aria-label={`Teaching subject ${index + 1}`} value={item.subject} onChange={(e) => setSelections(selections.map((current, i) => i === index ? { ...current, subject: e.target.value } : current))}>
          <option value="">Choose subject</option>
          {catalogue.filter((entry) => entry.grade === item.grade).map((entry) => <option key={entry.subject} value={entry.subject}>{entry.subject}</option>)}
        </select>
        {selections.length > 1 && <button type="button" onClick={() => setSelections(selections.filter((_, i) => i !== index))}>Remove</button>}
      </div>)}
    </div>
    <div className="mt-4 flex flex-wrap gap-3">
      <button type="button" onClick={() => setSelections([...selections, { grade: 7, subject: "" }])} disabled={selections.length >= 24}>Add another subject</button>
      <button type="button" className="tp-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save teaching profile"}</button>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </section>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="tp-empty">{children}</p>;
}
function useActions() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const run = async (fn: () => Promise<void>, success = "Saved") => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      setMessage(success);
    } catch (e: any) {
      setError(
        e?.response?.status === 403
          ? "Access denied. Check your assigned classes or teacher subscription."
          : apiErrorMessage(e),
      );
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, error, run };
}
function ActionStatus({ action }: { action: ReturnType<typeof useActions> }) {
  return (
    <>
      <ErrorText text={action.error} />
      <p className="tp-status" aria-live="polite">
        {action.busy ? "Working…" : action.message}
      </p>
    </>
  );
}
function Export({
  path,
  params,
  name,
  action,
}: {
  path: string;
  params?: Row;
  name?: string;
  action: ReturnType<typeof useActions>;
}) {
  const unsaved = useContext(UnsavedContext);
  return (
    <button
      disabled={action.busy || unsaved}
      onClick={() =>
        void action.run(
          () => api.download(path, params, name),
          "Download ready",
        )
      }
    >
      <Download size={15} />
      PDF
    </button>
  );
}
const defaultSchedule = () => ({
  periods: [
    { id: "p1", start_time: "08:00", end_time: "08:40", kind: "LESSON" },
    { id: "p2", start_time: "08:40", end_time: "09:20", kind: "LESSON" },
    { id: "p3", start_time: "09:20", end_time: "09:40", kind: "BREAK" },
    { id: "p4", start_time: "09:40", end_time: "10:20", kind: "LESSON" },
    { id: "p5", start_time: "10:20", end_time: "11:00", kind: "LESSON" },
    { id: "p6", start_time: "11:00", end_time: "11:40", kind: "LESSON" },
    { id: "p7", start_time: "11:40", end_time: "12:20", kind: "LUNCH" },
  ],
  slots: [] as Row[],
});
function Timetable({
  period,
  pairs,
  dirty: onDirty,
}: {
  period: Period;
  pairs: TeachingClass[];
  dirty: (v: boolean) => void;
}) {
  const actor = useAuthStore((s) => s.user);
  const backupKey = `teacher-timetable-draft:${actor?.schoolId}:${actor?.id}:${period.term}:${period.year}`;
  const [recovery, setRecovery] = useState<Row | null>(null);
  const resource = useResource("timetable", period),
    action = useActions();
  const [value, setValue] = useState(defaultSchedule),
    [selected, setSelected] = useState(""),
    [day, setDay] = useState("Monday"),
    [status, setStatus] = useState(""),
    [error, setError] = useState("");
  const latest = useRef(value),
    version = useRef<number | null>(null),
    saved = useRef(""),
    saving = useRef(false),
    mounted = useRef(true),
    timer = useRef<ReturnType<typeof setTimeout>>(),
    editingTimesRef = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    if (resource.loading || resource.error) return;
    const v = resource.data?.timetable_json ?? defaultSchedule();
    latest.current = v;
    setValue(v);
    version.current = resource.data?.revision ?? null;
    saved.current = JSON.stringify(v);
    editingTimesRef.current = false;
    setEditingTimes(false);
    try {
      const pending = JSON.parse(sessionStorage.getItem(backupKey) || "null");
      setRecovery(
        pending &&
          (!resource.data?.id ||
            JSON.stringify(pending.value) !== saved.current)
          ? pending
          : null,
      );
    } catch {
      setRecovery(null);
    }
  }, [resource.data, resource.loading, resource.error, backupKey]);
  const save = useCallback(async () => {
    if (saving.current) return;
    if (timer.current) clearTimeout(timer.current);
    const validation = timetablePeriodError(latest.current.periods);
    if (validation) {
      setError(validation);
      setStatus("Not saved — check lesson times");
      onDirty(true);
      return;
    }
    saving.current = true;
    setStatus("Saving…");
    setError("");
    const draft = latest.current;
    try {
      const row = await api.save("timetable", {
        ...period,
        timetable_json: draft,
        revision: version.current,
      });
      if (!row?.id || !Number.isInteger(row.revision))
        throw new Error("TIMETABLE_UNCONFIRMED");
      version.current = row.revision;
      saved.current = JSON.stringify(draft);
      try {
        if (JSON.stringify(latest.current) === saved.current)
          sessionStorage.removeItem(backupKey);
        else
          sessionStorage.setItem(
            backupKey,
            JSON.stringify({
              value: latest.current,
              revision: version.current,
            }),
          );
      } catch {}
      if (mounted.current) {
        const pending = JSON.stringify(latest.current) !== saved.current;
        onDirty(pending || editingTimesRef.current);
        setStatus(pending ? "Unsaved changes" : "All changes saved");
      }
    } catch (e) {
      if (mounted.current) {
        setError(timetableSaveError(e));
        onDirty(true);
        try {
          sessionStorage.setItem(
            backupKey,
            JSON.stringify({
              value: latest.current,
              revision: version.current,
            }),
          );
        } catch {}
        setStatus("Not saved — retry or reload");
      }
    } finally {
      saving.current = false;
      if (
        mounted.current &&
        JSON.stringify(latest.current) !== JSON.stringify(draft)
      )
        timer.current = setTimeout(() => void save(), 650);
    }
  }, [period.term, period.year, onDirty, backupKey]);
  const change = (v: typeof value) => {
    if (recovery) {
      setError("Restore or discard the recovered draft before making changes.");
      return;
    }
    latest.current = v;
    setValue(v);
    onDirty(true);
    try {
      sessionStorage.setItem(
        backupKey,
        JSON.stringify({ value: v, revision: version.current }),
      );
    } catch {}
    setStatus("Unsaved changes");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 700);
  };
  const place = (p: string, d: string, a: string) => {
    if (!a && !selected) return;
    change({
      ...latest.current,
      slots: [
        ...latest.current.slots.filter(
          (s) => !(s.day === d && s.period_id === p),
        ),
        { day: d, period_id: p, assignment_id: a || selected },
      ],
    });
  };
  const [editingTimes, setEditingTimes] = useState(false),
    [timeDraft, setTimeDraft] = useState(defaultSchedule().periods);
  if (resource.loading) return <Empty>Loading timetable…</Empty>;
  if (resource.error) return <ErrorText text={resource.error} />;
  return (
    <>
      <div className="tp-section-head">
        <div>
          <h2>My timetable</h2>
          <p>Choose a subject for each lesson. Changes save automatically.</p>
        </div>
        <div className="tp-actions">
          <button
            onClick={() => void save()}
            disabled={saving.current || Boolean(recovery) || editingTimes}
          >
            <Save size={15} />
            Save
          </button>
          <Export
            path="timetable/pdf"
            params={period}
            name="My-teaching-timetable.pdf"
            action={action}
          />
        </div>
      </div>
      {recovery && (
        <div className="tp-recovery" role="status">
          <span>Unsaved timetable changes are available in this tab.</span>
          <button
            onClick={() => {
              if (
                recovery.revision !== version.current &&
                !window.confirm(
                  "A newer timetable was saved. Restore your local draft for review before saving over it?",
                )
              )
                return;
              latest.current = recovery.value;
              setValue(recovery.value);
              setRecovery(null);
              onDirty(true);
              setStatus("Draft restored — press Save when ready.");
            }}
          >
            Restore draft
          </button>
          <button
            onClick={() => {
              sessionStorage.removeItem(backupKey);
              setRecovery(null);
            }}
          >
            Discard draft
          </button>
        </div>
      )}
      <button
        className="tp-time-toggle"
        disabled={Boolean(recovery)}
        aria-expanded={editingTimes}
        onClick={() => {
          setTimeDraft(value.periods.map((p) => ({ ...p })));
          editingTimesRef.current = !editingTimes;
          setEditingTimes(!editingTimes);
          setStatus(
            editingTimes
              ? "Lesson-time editing closed."
              : "Editing lesson times — apply or cancel.",
          );
          onDirty(
            !editingTimes || JSON.stringify(latest.current) !== saved.current,
          );
        }}
      >
        Edit lesson times
      </button>
      {editingTimes && (
        <section className="tp-time-editor" aria-label="Lesson times">
          <p className="tp-muted">
            Set the school day here, then apply all changes together.
          </p>
          {timeDraft.map((p, i) => (
            <div className="tp-time-row" key={p.id}>
              <b>Period {i + 1}</b>
              <label>
                Start
                <input
                  aria-label={`Period ${i + 1} start`}
                  type="time"
                  value={p.start_time}
                  onChange={(e) =>
                    setTimeDraft(
                      timeDraft.map((v, j) =>
                        i === j ? { ...v, start_time: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
              <label>
                End
                <input
                  aria-label={`Period ${i + 1} end`}
                  type="time"
                  value={p.end_time}
                  onChange={(e) =>
                    setTimeDraft(
                      timeDraft.map((v, j) =>
                        i === j ? { ...v, end_time: e.target.value } : v,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Type
                <select
                  aria-label={`Period ${i + 1} type`}
                  value={p.kind}
                  onChange={(e) =>
                    setTimeDraft(
                      timeDraft.map((v, j) =>
                        i === j ? { ...v, kind: e.target.value } : v,
                      ),
                    )
                  }
                >
                  <option value="LESSON">Lesson</option>
                  <option value="BREAK">Break</option>
                  <option value="LUNCH">Lunch</option>
                </select>
              </label>
              <button
                aria-label={`Delete period ${i + 1}`}
                disabled={timeDraft.length === 1}
                onClick={() =>
                  setTimeDraft(timeDraft.filter((_, j) => i !== j))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <div className="tp-actions">
            <button
              disabled={timeDraft.length >= 24}
              onClick={() => {
                const end = timeDraft.at(-1)?.end_time || "08:00",
                  stop =
                    Number(end.slice(0, 2)) * 60 + Number(end.slice(3)) + 40;
                if (stop >= 1440) {
                  setError("No room for another period before midnight.");
                  return;
                }
                setTimeDraft([
                  ...timeDraft,
                  {
                    id: uid(),
                    start_time: end,
                    end_time:
                      `${Math.floor(stop / 60)}`.padStart(2, "0") +
                      ":" +
                      `${stop % 60}`.padStart(2, "0"),
                    kind: "LESSON",
                  },
                ]);
              }}
            >
              Add period
            </button>
            <button
              className="tp-primary"
              onClick={() => {
                const issue = timetablePeriodError(timeDraft);
                if (issue) {
                  setError(issue);
                  return;
                }
                setError("");
                editingTimesRef.current = false;
                change({
                  ...value,
                  periods: timeDraft,
                  slots: value.slots.filter((s) =>
                    timeDraft.some(
                      (p) => p.id === s.period_id && p.kind === "LESSON",
                    ),
                  ),
                });
                setEditingTimes(false);
              }}
            >
              Apply lesson times
            </button>
            <button
              onClick={() => {
                editingTimesRef.current = false;
                setEditingTimes(false);
                onDirty(JSON.stringify(latest.current) !== saved.current);
              }}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
      <div className="tp-palette" aria-label="Assigned subject palette">
        {pairs.map((p) => (
          <button
            key={p.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
            onClick={() => setSelected(p.id)}
            aria-pressed={selected === p.id}
          >
            <GripVertical size={14} />
            {label(p)}
          </button>
        ))}
      </div>
      <label className="tp-mobile-day">
        Day
        <select
          aria-label="Timetable day"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        >
          {DAYS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </label>
      <div className="tp-table-wrap">
        <table className="tp-timetable">
          <thead>
            <tr>
              <th>Period</th>
              {DAYS.map((d) => (
                <th key={d} className={day !== d ? "tp-other-day" : ""}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {value.periods.map((p, i) => (
              <tr key={p.id}>
                <td>
                  <strong className="tp-time-label">
                    {p.start_time}–{p.end_time}
                  </strong>
                  <small className="tp-period-label">
                    {p.kind === "LESSON"
                      ? `Period ${i + 1}`
                      : p.kind === "BREAK"
                        ? "Break"
                        : "Lunch"}
                  </small>
                </td>
                {DAYS.map((d) => {
                  const cell = value.slots.find(
                    (s) => s.day === d && s.period_id === p.id,
                  );
                  return (
                    <td
                      key={d}
                      className={
                        (day !== d ? "tp-other-day " : "") +
                        (p.kind !== "LESSON" ? "tp-break" : "")
                      }
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (p.kind === "LESSON")
                          place(p.id, d, e.dataTransfer.getData("text/plain"));
                      }}
                    >
                      {p.kind !== "LESSON" ? (
                        <span>{p.kind === "BREAK" ? "Break" : "Lunch"}</span>
                      ) : (
                        <>
                          <button
                            className="tp-place"
                            onClick={() => place(p.id, d, "")}
                            aria-label={`Place selected class ${d} period ${i + 1}`}
                          >
                            ＋
                          </button>
                          <select
                            aria-label={`${d} period ${i + 1} class`}
                            value={cell?.assignment_id ?? ""}
                            onChange={(e) =>
                              change({
                                ...value,
                                slots: [
                                  ...value.slots.filter(
                                    (s) =>
                                      !(s.day === d && s.period_id === p.id),
                                  ),
                                  {
                                    day: d,
                                    period_id: p.id,
                                    assignment_id: e.target.value || null,
                                  },
                                ],
                              })
                            }
                          >
                            <option value="">Free period</option>
                            {pairs.map((pair) => (
                              <option key={pair.id} value={pair.id}>
                                {label(pair)}
                              </option>
                            ))}
                          </select>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="tp-actions">
        <span className="tp-status" role="status">
          {status}
        </span>
        <button
          onClick={() => {
            if (
              window.confirm(
                "Reload saved timetable? Unsaved edits will be lost.",
              )
            ) {
              onDirty(false);
              void resource.reload();
            }
          }}
        >
          Reload saved version
        </button>
      </div>
      <ErrorText text={error} />
      <ActionStatus action={action} />
    </>
  );
}
function Schemes({
  period,
  pairs,
}: {
  period: Period;
  pairs: TeachingClass[];
}) {
  const resource = useResource("sow"),
    action = useActions();
  const [pair, setPair] = useState(""),
    [selected, setSelected] = useState<Row | null>(null),
    [week, setWeek] = useState(0),
    [edited, setEdited] = useState(false);
  const me = useAuthStore((s) => s.user?.id),
    writing = useQuery({ queryKey: ["workspace-writing", me], queryFn: workspaceApi.writing }),
    guided = !!writing.data?.types?.length;
  const [picked, setPicked] = useState<Selection>(EMPTY),
    [length, setLength] = useState(13),
    outline = useOutline(picked, guided),
    chosen = chosenOutcomes(outline.data, picked).length,
    narrowed = !!(picked.strand || picked.version),
    waits = narrowed && writing.data?.context === false;
  const items = (resource.data ?? []).filter(
    (r: Row) => r.term === period.term && r.year === period.year,
  );
  const choose = (row: Row) => {
    if (edited && !window.confirm("Discard unsaved scheme edits?")) return;
    setSelected(structuredClone(row));
    setWeek(0);
    setEdited(false);
  };
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("teacher-document-dirty", { detail: edited }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent("teacher-document-dirty", { detail: false }),
      );
    };
  }, [edited]);
  const update = (weeks: Row[]) => {
    setSelected(selected ? { ...selected, weeks_json: weeks } : null);
    setEdited(true);
  };
  const save = async () => {
    const row = await api.save(
      "sow/" + selected!.id,
      { weeks_json: selected!.weeks_json, revision: selected!.revision },
      true,
    );
    setSelected(row);
    setEdited(false);
    await resource.reload();
  };
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (edited) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [edited]);
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>Schemes of work</h2>
          <p>
            Generate a draft for the term, then adapt every week to your
            classroom.
          </p>
        </div>
      </div>
      <div className="tp-inline">
        <ClassSelect
          pairs={pairs}
          value={pair}
          onChange={(v) => {
            setPair(v);
            setPicked(classSelection(pairs.find((p) => p.id === v)));
          }}
        />
        <select
          aria-label="Number of weeks"
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
        >
          {Array.from({ length: 13 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} week{i ? "s" : ""}
            </option>
          ))}
        </select>
        <button
          className="tp-primary"
          disabled={!pair || action.busy || edited || waits || (guided && outline.isLoading)}
          onClick={() =>
            void action.run(async () => {
              const p = pairs.find((p) => p.id === pair)!;
              const row = await api.save("sow/generate", {
                ...period,
                subject: p.subject,
                grade_level: teachingGrade(p.stream.grade),
                weeks: length,
                // Sent only when there are reviewed outcomes to follow.
                ...(guided && chosen && writing.data?.context !== false
                  ? {
                      version: picked.version || undefined,
                      strand: picked.strand || undefined,
                      sub_strand: picked.subStrand || undefined,
                      outcomes: picked.outcomes.length ? picked.outcomes : undefined,
                    }
                  : {}),
              });
              choose(row);
              await resource.reload();
            }, "Draft generated — review before teaching")
          }
        >
          <Plus size={16} />
          Generate scheme
        </button>
      </div>
      {guided && !!pair && (
        <div className="my-4" role="group" aria-label="Curriculum for this scheme">
          <CurriculumPicker
            fixed
            value={picked}
            onChange={setPicked}
            waiting="No outcomes of this subject are approved yet. The draft will use the platform's topic list, so check it against the curriculum design."
          />
          {waits && (
            <p role="status" className="mt-2 text-sm text-amber-900">
              Writing a scheme from chosen outcomes is not switched on yet. Choose "Whole subject" to
              draft from the topic list.
            </p>
          )}
        </div>
      )}
      <ErrorText text={resource.error} />
      <div className="tp-split">
        <div className="tp-doc-list">
          {items.length ? (
            items.map((r: Row) => (
              <button
                key={r.id}
                aria-pressed={selected?.id === r.id}
                onClick={() => choose(r)}
              >
                <b>{r.subject}</b>
                <small>
                  {teachingGradeName(r.grade_level)} · {r.weeks_json.length} weeks · Draft
                </small>
              </button>
            ))
          ) : (
            <Empty>No schemes yet. Choose an assigned class above.</Empty>
          )}
        </div>
        <div>
          {selected ? (
            <>
              <div className="tp-actions">
                <select
                  aria-label="Scheme week"
                  value={week}
                  onChange={(e) => setWeek(Number(e.target.value))}
                >
                  {selected.weeks_json.map((_: unknown, i: number) => (
                    <option key={i} value={i}>
                      Week {i + 1}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!edited || action.busy}
                  onClick={() => void action.run(save)}
                >
                  <Save size={15} />
                  Save edits
                </button>
                <Export
                  path={`sow/${selected.id}/pdf`}
                  action={action}
                  name="Scheme-of-work.pdf"
                />
                <button
                  disabled={action.busy || edited}
                  onClick={() =>
                    void action.run(
                      () =>
                        api.download(
                          `sow/${selected.id}/word`,
                          undefined,
                          "Scheme-of-work.doc",
                        ),
                      "Word document ready",
                    )
                  }
                >
                  Word (.doc)
                </button>
              </div>
              {edited && (
                <p className="tp-status">
                  Unsaved changes — save before exporting or switching tabs.
                </p>
              )}
              <div className="tp-fields">
                {FIELDS.map((field, i) => (
                  <label key={field}>
                    {LABELS[i]}
                    <textarea
                      aria-label={LABELS[i]}
                      rows={
                        field === "strand" || field === "sub_strand" ? 2 : 3
                      }
                      value={
                        Array.isArray(selected.weeks_json[week]?.[field])
                          ? selected.weeks_json[week][field].join("\n")
                          : selected.weeks_json[week]?.[field] || ""
                      }
                      onChange={(e) =>
                        update(
                          selected.weeks_json.map((w: Row, index: number) =>
                            index === week
                              ? { ...w, [field]: e.target.value }
                              : w,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </div>
              <div className="tp-actions">
                <button
                  disabled={selected.weeks_json.length >= 53}
                  onClick={() => {
                    update([
                      ...selected.weeks_json,
                      {
                        week: selected.weeks_json.length + 1,
                        ...Object.fromEntries(FIELDS.map((f) => [f, ""])),
                      },
                    ]);
                    setWeek(selected.weeks_json.length);
                  }}
                >
                  <Plus size={14} />
                  Add week
                </button>
                <button
                  disabled={selected.weeks_json.length <= 1}
                  onClick={() => {
                    update(
                      selected.weeks_json
                        .filter((_: unknown, i: number) => i !== week)
                        .map((w: Row, i: number) => ({ ...w, week: i + 1 })),
                    );
                    setWeek(Math.max(0, week - 1));
                  }}
                >
                  <Trash2 size={14} />
                  Delete week
                </button>
              </div>
            </>
          ) : (
            <Empty>Select a scheme to review and edit its weeks.</Empty>
          )}
        </div>
      </div>
      <ActionStatus action={action} />
    </fieldset>
  );
}
function Plans({ period }: { period: Period }) {
  const unsaved = useContext(UnsavedContext);
  const resource = useResource("lesson-plan", period),
    schemes = useResource("sow"),
    action = useActions();
  const [scheme, setScheme] = useState(""),
    [week, setWeek] = useState(1),
    [draft, setDraft, editDraft] = useDocumentDraft<Row | null>(null);
  const matches = (schemes.data ?? []).filter(
    (s: Row) => s.term === period.term && s.year === period.year,
  );
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>Lesson plans</h2>
          <p>
            Start with a scheme week. Edit outcomes, learning activities and
            assessment.
          </p>
          <Link className="underline" to="/teacher/documents?write=LESSON_PLANS">Write one from chosen curriculum outcomes</Link>
        </div>
      </div>
      <div className="tp-inline">
        <select
          aria-label="Source scheme"
          value={scheme}
          onChange={(e) => {
            setScheme(e.target.value);
            setWeek(1);
          }}
        >
          <option value="">Select a scheme</option>
          {matches.map((s: Row) => (
            <option value={s.id} key={s.id}>
              {s.subject} · {teachingGradeName(s.grade_level)}
            </option>
          ))}
        </select>
        <select
          aria-label="Lesson week"
          value={week}
          onChange={(e) => setWeek(Number(e.target.value))}
        >
          {Array.from(
            {
              length:
                matches.find((s: Row) => s.id === scheme)?.weeks_json.length ||
                13,
            },
            (_, i) => (
              <option key={i} value={i + 1}>
                Week {i + 1}
              </option>
            ),
          )}
        </select>
        <button
          className="tp-primary"
          disabled={!scheme || action.busy || unsaved}
          onClick={() =>
            void action.run(async () => {
              setDraft(
                await api.save("lesson-plan/generate", {
                  scheme_id: scheme,
                  week,
                }),
              );
              await resource.reload();
            }, "Lesson draft generated")
          }
        >
          Generate lesson
        </button>
      </div>
      <ErrorText text={resource.error || schemes.error} />
      <div className="tp-split">
        <div className="tp-doc-list">
          {(resource.data ?? []).map((r: Row) => (
            <button
              key={r.id}
              aria-pressed={draft?.id === r.id}
              onClick={() => {
                if (!unsaved || window.confirm("Discard unsaved edits?"))
                  setDraft({ ...r });
              }}
            >
              <b>{r.topic}</b>
              <small>
                {r.subject} · Week {r.week}
              </small>
            </button>
          ))}
          {!resource.data?.length && <Empty>No lesson plans yet.</Empty>}
        </div>
        <div>
          {draft ? (
            <>
              <h3>{draft.topic}</h3>
              {["outcomes", "activities", "assessment"].map((k) => (
                <label key={k}>
                  {k === "outcomes"
                    ? "Learning outcomes"
                    : k === "activities"
                      ? "Learning experiences"
                      : "Assessment"}
                  <textarea
                    aria-label={
                      k === "outcomes"
                        ? "Learning outcomes"
                        : k === "activities"
                          ? "Learning experiences"
                          : "Assessment"
                    }
                    rows={6}
                    value={draft[k]}
                    onChange={(e) =>
                      editDraft({ ...draft, [k]: e.target.value })
                    }
                  />
                </label>
              ))}
              <div className="tp-actions">
                <button
                  className="tp-primary"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      setDraft(
                        await api.save(
                          "lesson-plan/" + draft.id,
                          { ...draft },
                          true,
                        ),
                      );
                      await resource.reload();
                    })
                  }
                >
                  <Save size={15} />
                  Save plan
                </button>
                <Export
                  path={`lesson-plan/${draft.id}/pdf`}
                  action={action}
                  name="Lesson-plan.pdf"
                />
              </div>
            </>
          ) : (
            <Empty>Select a lesson plan or generate one from a scheme.</Empty>
          )}
        </div>
      </div>
      <ActionStatus action={action} />
    </fieldset>
  );
}
function Records({
  period,
  pairs,
}: {
  period: Period;
  pairs: TeachingClass[];
}) {
  const [week, setWeek] = useState(1),
    resource = useResource("records/" + week, period),
    client = useQueryClient(),
    action = useActions();
  const [entries, setEntries, editEntries, unsaved] = useDocumentDraft<Row[]>(
      [],
    ),
    [start, setStart] = useState(`${period.year}-01-01`),
    [end, setEnd] = useState(`${period.year}-01-07`);
  useEffect(
    () => setEntries(resource.data?.entries_json ?? []),
    [resource.data],
  );
  const save = async () => {
    await api.save("records/" + week, {
      ...period,
      revision: resource.data?.revision,
      entries_json: entries,
    });
    await resource.reload();
    void client.invalidateQueries({ queryKey: ["coverage"] });
  };
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>Records of work</h2>
          <p>
            Record what was taught. Assignment suggestions need your review.
          </p>
        </div>
        <div className="tp-actions">
          <select
            aria-label="Records week"
            value={week}
            onChange={(e) => {
              if (!unsaved || window.confirm("Discard unsaved work entries?"))
                setWeek(Number(e.target.value));
            }}
          >
            {Array.from({ length: 53 }, (_, i) => (
              <option key={i} value={i + 1}>
                Week {i + 1}
              </option>
            ))}
          </select>
          <Export
            path={`records/${week}/pdf`}
            params={period}
            action={action}
          />
        </div>
      </div>
      <ErrorText text={resource.error} />
      <div className="tp-table-wrap tp-records">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Subject / class</th>
              <th>Work covered</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={e.id}>
                <td>
                  <input
                    type="date"
                    aria-label={`Entry ${i + 1} date`}
                    value={e.date}
                    onChange={(x) =>
                      editEntries(
                        entries.map((r, j) =>
                          i === j ? { ...r, date: x.target.value } : r,
                        ),
                      )
                    }
                  />
                </td>
                <td>
                  <ClassSelect
                    pairs={pairs}
                    value={e.assignment_id}
                    onChange={(v) =>
                      editEntries(
                        entries.map((r, j) =>
                          i === j ? { ...r, assignment_id: v, outcomes: undefined } : r,
                        ),
                      )
                    }
                  />
                </td>
                <td>
                  <textarea
                    aria-label={`Entry ${i + 1} topic`}
                    className="w-full"
                    rows={2}
                    value={e.topic}
                    onChange={(x) =>
                      editEntries(
                        entries.map((r, j) =>
                          i === j ? { ...r, topic: x.target.value } : r,
                        ),
                      )
                    }
                  />
                  <OutcomePicker
                    label={`Entry ${i + 1}`}
                    of={pairs.find((p) => p.id === e.assignment_id)}
                    onSubStrand={(name) => {
                      if (!e.topic?.trim())
                        editEntries(
                          entries.map((r, j) => (i === j ? { ...r, topic: name } : r)),
                        );
                    }}
                    value={e.outcomes ?? []}
                    onChange={(outcomes) =>
                      editEntries(
                        entries.map((r, j) => (i === j ? { ...r, outcomes } : r)),
                      )
                    }
                  />
                  {e.source === "PLATFORM_SUGGESTION" && (
                    <small>Suggested from assignment activity</small>
                  )}
                </td>
                <td>
                  <button
                    aria-label={`Delete entry ${i + 1}`}
                    onClick={() =>
                      editEntries(entries.filter((_, j) => i !== j))
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!entries.length && <Empty>No work recorded for this week.</Empty>}
      <div className="tp-actions">
        <button
          onClick={() =>
            editEntries([
              ...entries,
              {
                id: uid(),
                date: `${period.year}-01-01`,
                assignment_id: pairs[0]?.id || "",
                topic: "",
                source: "TEACHER_RECORDED",
              },
            ])
          }
        >
          <Plus size={15} />
          Add entry
        </button>
        <button
          disabled={action.busy}
          className="tp-primary"
          onClick={() => void action.run(save)}
        >
          <Save size={15} />
          Save records
        </button>
        <button
          disabled={!resource.data || action.busy || unsaved}
          onClick={() => {
            if (
              window.confirm(
                "Record that an HOD has reviewed this work? This is your declaration, not a digital HOD signature.",
              )
            )
              void action.run(async () => {
                await api.save(
                  `records/${week}/check`,
                  {
                    ...period,
                    revision: resource.data.revision,
                    reported: !resource.data.hod_review_reported,
                  },
                  true,
                );
                await resource.reload();
              });
          }}
        >
          {resource.data?.hod_review_reported
            ? "Clear reported HOD review"
            : "Report HOD review"}
        </button>
      </div>
      <p className="tp-status">
        {resource.data?.hod_review_reported
          ? "HOD review reported by teacher · not an authenticated signature"
          : "HOD review not reported"}
      </p>
      <details className="tp-details">
        <summary>Import suggestions from published assignments</summary>
        <div className="tp-inline">
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            To (within 7 days)
            <input
              type="date"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <button
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                const rows = await api.get(`records/${week}/suggestions`, {
                  start,
                  end,
                });
                editEntries([
                  ...entries,
                  ...rows.filter(
                    (r: Row) => !entries.some((e) => e.id === r.id),
                  ),
                ]);
              }, "Suggestions added — review and save")
            }
          >
            Add suggestions
          </button>
        </div>
      </details>
      <CoverageView pairs={pairs} year={period.year} />
      <ActionStatus action={action} />
    </fieldset>
  );
}
function Notes({ pairs }: { pairs: TeachingClass[] }) {
  const unsaved = useContext(UnsavedContext);
  const resource = useResource("lesson-note"),
    action = useActions(),
    [draft, setDraft, editDraft] = useDocumentDraft<Row | null>(null);
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>Lesson notes</h2>
          <p>
            Write, paste and format your teaching notes. Core documents stay
            editable.
          </p>
        </div>
        <button
          onClick={() =>
            (!unsaved || window.confirm("Discard unsaved note edits?")) &&
            setDraft({
              assignment_id: pairs[0]?.id || "",
              topic: "",
              content_html: "",
            })
          }
        >
          <Plus size={15} />
          New note
        </button>
      </div>
      <ErrorText text={resource.error} />
      <div className="tp-split">
        <div className="tp-doc-list">
          {(resource.data ?? []).map((r: Row) => (
            <button
              key={r.id}
              aria-pressed={draft?.id === r.id}
              onClick={() =>
                (!unsaved || window.confirm("Discard unsaved edits?")) &&
                setDraft({
                  ...r,
                  assignment_id:
                    pairs.find(
                      (p) =>
                        p.subject === r.subject &&
                        teachingGrade(p.stream.grade) ===
                          r.grade_level,
                    )?.id || "",
                })
              }
            >
              <b>{r.topic}</b>
              <small>
                {r.subject} · {teachingGradeName(r.grade_level)}
              </small>
            </button>
          ))}
        </div>
        <div>
          {draft ? (
            <>
              <ClassSelect
                pairs={pairs}
                value={draft.assignment_id}
                onChange={(v) => editDraft({ ...draft, assignment_id: v })}
              />
              <label>
                Topic
                <input
                  value={draft.topic}
                  maxLength={200}
                  onChange={(e) =>
                    editDraft({ ...draft, topic: e.target.value })
                  }
                />
              </label>
              <RichTextEditor
                includeLinks
                value={draft.content_html}
                onChange={(v) => editDraft({ ...draft, content_html: v })}
                placeholder="Start your lesson notes…"
              />
              <div className="tp-actions">
                <button
                  disabled={action.busy || !draft.topic || !draft.assignment_id}
                  className="tp-primary"
                  onClick={() =>
                    void action.run(async () => {
                      const row = await api.save(
                        "lesson-note" + (draft.id ? "/" + draft.id : ""),
                        draft,
                        !!draft.id,
                      );
                      setDraft({ ...row, assignment_id: draft.assignment_id });
                      await resource.reload();
                    })
                  }
                >
                  <Save size={15} />
                  Save note
                </button>
                {draft.id && (
                  <>
                    <Export
                      path={`lesson-note/${draft.id}/pdf`}
                      action={action}
                    />
                    <button
                      onClick={() => {
                        if (window.confirm("Delete this note?"))
                          void action.run(async () => {
                            await api.remove("notes", draft.id);
                            setDraft(null);
                            await resource.reload();
                          }, "Note deleted");
                      }}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <Empty>Create a note or select one from your collection.</Empty>
          )}
        </div>
      </div>
      <ActionStatus action={action} />
    </fieldset>
  );
}
function Conduct() {
  const unsaved = useContext(UnsavedContext);
  const resource = useResource("conduct"),
    action = useActions();
  const [students, setStudents] = useState<Row[]>([]),
    [draft, setDraft, editDraft] = useDocumentDraft<Row>({
      student_id: 0,
      date: today(),
      incident: "",
      action_taken: "",
    });
  useEffect(() => {
    teacherApi
      .students()
      .then(setStudents)
      .catch(
        (e) =>
          void action.run(async () => {
            throw e;
          }),
      );
  }, []);
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>Learner conduct</h2>
          <p>
            Confidential records for your assigned learners, including positive
            participation.
          </p>
        </div>
        <Export path="conduct/pdf" action={action} />
      </div>
      <ErrorText text={resource.error} />
      <div className="tp-inline">
        <label>
          Learner
          <select
            aria-label="Learner"
            value={draft.student_id}
            onChange={(e) =>
              editDraft({ ...draft, student_id: Number(e.target.value) })
            }
          >
            <option value={0}>Select learner</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.admissionNumber || s.grade}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            value={draft.date}
            onChange={(e) => editDraft({ ...draft, date: e.target.value })}
          />
        </label>
      </div>
      <div className="tp-two">
        <label>
          Incident / positive conduct
          <textarea
            rows={3}
            maxLength={4000}
            aria-label="Incident / positive conduct"
            value={draft.incident}
            onChange={(e) => editDraft({ ...draft, incident: e.target.value })}
          />
        </label>
        <label>
          Action taken
          <textarea
            rows={3}
            maxLength={4000}
            aria-label="Action taken"
            value={draft.action_taken}
            onChange={(e) =>
              editDraft({ ...draft, action_taken: e.target.value })
            }
          />
        </label>
      </div>
      <div className="tp-actions">
        <button
          disabled={
            action.busy ||
            !draft.student_id ||
            !draft.incident ||
            !draft.action_taken
          }
          className="tp-primary"
          onClick={() =>
            void action.run(async () => {
              await api.save(
                "conduct" + (draft.id ? "/" + draft.id : ""),
                draft,
                !!draft.id,
              );
              setDraft({
                student_id: 0,
                date: today(),
                incident: "",
                action_taken: "",
              });
              await resource.reload();
            })
          }
        >
          {draft.id ? "Save changes" : "Add record"}
        </button>
        {draft.id && (
          <button
            onClick={() =>
              setDraft({
                student_id: 0,
                date: today(),
                incident: "",
                action_taken: "",
              })
            }
          >
            Cancel edit
          </button>
        )}
      </div>
      <div className="tp-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Learner</th>
              <th>Date</th>
              <th>Conduct</th>
              <th>Action</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(resource.data ?? []).map((r: Row) => (
              <tr key={r.id}>
                <td>{r.student.name}</td>
                <td>{r.date.slice(0, 10)}</td>
                <td>{r.incident}</td>
                <td>{r.action_taken}</td>
                <td>
                  <button
                    onClick={() =>
                      (!unsaved || window.confirm("Discard unsaved edits?")) &&
                      setDraft({ ...r, date: r.date.slice(0, 10) })
                    }
                  >
                    Edit
                  </button>
                  <button
                    aria-label={`Delete record for ${r.student.name}`}
                    onClick={() => {
                      if (window.confirm("Delete this conduct record?"))
                        void action.run(async () => {
                          await api.remove("conduct", r.id);
                          await resource.reload();
                        }, "Record deleted");
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ActionStatus action={action} />
    </fieldset>
  );
}
function Portfolio({
  period,
  openRecord,
}: {
  period: Period;
  openRecord: (kind: string) => void;
}) {
  const unsaved = useContext(UnsavedContext);
  const resource = useResource("tpad"),
    evidence = useResource("productivity/evidence", period),
    action = useActions();
  const [selected, setSelected] = useState<Row | null>(null),
    [start, setStart] = useState(`${period.year}-01-01`),
    [end, setEnd] = useState(`${period.year}-04-30`),
    [draft, setDraft, editDraft] = useDocumentDraft<Row>({
      kind: "TEACHING_AIDS",
      title: "",
      notes: "",
      url: "",
      applicable: true,
    });
  return (
    <fieldset disabled={action.busy} className="tp-fieldset">
      <div className="tp-section-head">
        <div>
          <h2>TPAD portfolio</h2>
          <p>
            Compile your workspace evidence. Availability is not official
            approval or a TSC submission.
          </p>
        </div>
      </div>
      <div className="tp-inline">
        <label>
          Reporting start
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          Reporting end
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <button
          className="tp-primary"
          disabled={action.busy || unsaved}
          onClick={() =>
            void action.run(async () => {
              setSelected(
                await api.save("tpad/generate", {
                  ...period,
                  reporting_start: start,
                  reporting_end: end,
                }),
              );
              await resource.reload();
            }, "Portfolio compiled")
          }
        >
          Generate portfolio
        </button>
      </div>
      <ErrorText text={resource.error || evidence.error} />
      <div className="tp-inline">
        <select
          aria-label="Saved portfolio"
          value={selected?.id || ""}
          onChange={(e) =>
            setSelected(
              resource.data.find((r: Row) => r.id === e.target.value) || null,
            )
          }
        >
          <option value="">Select saved portfolio</option>
          {(resource.data ?? [])
            .filter(
              (r: Row) => r.term === period.term && r.year === period.year,
            )
            .map((r: Row) => (
              <option value={r.id} key={r.id}>
                {r.term} · {new Date(r.created_at).toLocaleString()}
              </option>
            ))}
        </select>
        {selected && (
          <Export
            path={`tpad/${selected.id}/pdf`}
            action={action}
            name="TPAD-portfolio.pdf"
          />
        )}
      </div>
      {selected ? (
        <>
          <div className="tp-metrics">
            {[
              ["Schemes", selected.evidence_json.schemes_of_work],
              [
                "Published assignments",
                selected.evidence_json.assignments_published,
              ],
              ["SBA records", selected.evidence_json.sba_records_entered],
              ["Approved CSL hours", selected.evidence_json.csl_hours_approved],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <strong>{v}</strong>
                <span>{k}</span>
              </div>
            ))}
          </div>
          <h3>Evidence checklist</h3>
          <p className="tp-muted">
            Planning aid, not an official list of 18 mandatory documents.
            Regenerate after editing documents.
          </p>
          <div className="tp-checklist">
            {(selected.evidence_json.checklist ?? []).map((r: Row) => (
              <div key={r.kind}>
                {[
                  "NOT_RECORDED",
                  "DRAFT_IN_WORKSPACE",
                  "EVIDENCE_REFERENCE_RECORDED",
                ].includes(r.status) ? (
                  <AlertCircle size={16} />
                ) : (
                  <Check size={16} />
                )}
                <span>
                  {r.label}
                  <small>{r.status.replace(/_/g, " ").toLowerCase()}</small>
                </span>
                <button
                  className="tp-checklist-action"
                  onClick={() => openRecord(r.kind)}
                >
                  Open record
                </button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty>Generate a portfolio to see recorded evidence and gaps.</Empty>
      )}
      <details className="tp-details">
        <summary>Add supporting evidence or teaching-aid links</summary>
        <p className="tp-muted">
          Use this for meeting records, observation notes, curriculum
          references, CPD certificates, teaching aids or other supporting
          material. A link is not verified evidence. Keep learner information
          private.
        </p>
        <div className="tp-two">
          <label>
            Category
            <select
              value={draft.kind}
              onChange={(e) => editDraft({ ...draft, kind: e.target.value })}
            >
              {EVIDENCE.map((k) => (
                <option key={k} value={k}>
                  {k.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              value={draft.title}
              onChange={(e) => editDraft({ ...draft, title: e.target.value })}
            />
          </label>
        </div>
        <label>
          Evidence notes
          <textarea
            rows={3}
            value={draft.notes}
            onChange={(e) => editDraft({ ...draft, notes: e.target.value })}
          />
        </label>
        <label>
          HTTPS reference link (optional)
          <input
            type="url"
            placeholder="https://…"
            value={draft.url}
            onChange={(e) => editDraft({ ...draft, url: e.target.value })}
          />
        </label>
        <label className="tp-checkbox">
          <input
            type="checkbox"
            checked={!draft.applicable}
            onChange={(e) =>
              editDraft({ ...draft, applicable: !e.target.checked })
            }
          />
          Not applicable (teacher declaration)
        </label>
        <div className="tp-actions">
          <button
            disabled={!draft.title || !draft.notes || action.busy}
            onClick={() =>
              void action.run(async () => {
                await api.save(
                  "productivity/evidence" + (draft.id ? "/" + draft.id : ""),
                  { ...draft, ...period },
                  !!draft.id,
                );
                setDraft({
                  kind: "TEACHING_AIDS",
                  title: "",
                  notes: "",
                  url: "",
                  applicable: true,
                });
                await evidence.reload();
              })
            }
          >
            Save evidence
          </button>
        </div>
        {(evidence.data ?? [])
          .filter((r: Row) => !r.document_json)
          .map((r: Row) => (
            <div className="tp-evidence" key={r.id}>
              <span>
                <b>{r.title}</b>
                <small>{r.kind.replace(/_/g, " ")}</small>
              </span>
              <button
                onClick={() => {
                  if (!unsaved || window.confirm("Discard unsaved edits?"))
                    setDraft({ ...r, url: r.url || "" });
                }}
              >
                Edit
              </button>
              <button
                aria-label={`Delete evidence ${r.title}`}
                onClick={() => {
                  if (window.confirm("Delete this evidence reference?"))
                    void action.run(async () => {
                      await api.remove("evidence", r.id);
                      await evidence.reload();
                    }, "Evidence deleted");
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
      </details>
      <ActionStatus action={action} />
    </fieldset>
  );
}
const TABS = [
  ["timetable", "Timetable", CalendarDays],
  ["schemes", "Schemes of work", BookOpen],
  ["plans", "Lesson plans", FilePenLine],
  ["records", "Work records", ClipboardList],
  ["notes", "Lesson notes", NotebookPen],
  ["aids", "Teaching aids", BookOpen],
  ["conduct", "Conduct", Users],
  ["evidence", "Evidence records", FilePenLine],
  ["portfolio", "TPAD portfolio", FolderCheck],
] as const;
export default function TeacherProductivity() {
  const independent = useAuthStore((s) => s.user?.isIndependentTeacher);
  const [evidenceKind, setEvidenceKind] = useState("ASSESSMENTS");
  const [tab, setTab] = useState("timetable"),
    [period, setPeriod] = useState<Period>({
      term: "Term 1",
      year: new Date().getFullYear(),
    }),
    [pairs, setPairs] = useState<TeachingClass[]>([]),
    [error, setError] = useState(""),
    [needsTeachingProfile, setNeedsTeachingProfile] = useState(false),
    [dirty, setDirty] = useState(false);
  const subscription = useResource("subscription/status");
  const loadPairs = useCallback(() => {
    (independent ? api.get("productivity/classes") : teacherApi.classes())
      .then((value) => {
        setPairs(value);
        setNeedsTeachingProfile(false);
        setError("");
      })
      .catch((e) => {
        const needsSetup = Boolean(independent && e?.response?.status === 403);
        setNeedsTeachingProfile(needsSetup);
        setError(needsSetup ? "Add at least one grade and subject to use your planning tools." : apiErrorMessage(e));
      });
  }, [independent]);
  useEffect(() => {
    loadPairs();
  }, [loadPairs]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  useEffect(() => {
    const listener = (event: Event) =>
      setDirty(Boolean((event as CustomEvent).detail));
    window.addEventListener("teacher-document-dirty", listener);
    return () => window.removeEventListener("teacher-document-dirty", listener);
  }, []);
  const navigationBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (navigationBlocker.state === "blocked") {
      if (window.confirm("Leave without saving your document changes?"))
        navigationBlocker.proceed();
      else navigationBlocker.reset();
    }
  }, [navigationBlocker]);
  const locked = dirty && tab === "timetable";
  const mayLeave = () =>
    !dirty ||
    window.confirm(
      "Discard unsaved document changes? Save first to keep your edits.",
    );
  return (
    <main className="tp-workspace">
      <header className="tp-header">
        <div>
          <span className="tp-eyebrow">YOUR TEACHING DESK</span>
          <h1>Teacher workspace</h1>
          <p>
            {independent
              ? "Your private teaching workspace. School records require a school invitation."
              : "Plan lessons. Record your work. Build your evidence."}
          </p>
        </div>
        <div className="tp-term">
          <select
            aria-label="Term"
            disabled={locked}
            value={period.term}
            onChange={(e) => {
              if (mayLeave()) {
                setDirty(false);
                setPeriod({ ...period, term: e.target.value });
              }
            }}
          >
            {["Term 1", "Term 2", "Term 3"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <input
            aria-label="Year"
            disabled={locked}
            type="number"
            min={2020}
            max={2100}
            value={period.year}
            onChange={(e) =>
              mayLeave() &&
              (setDirty(false),
              setPeriod({ ...period, year: Number(e.target.value) }))
            }
          />
        </div>
      </header>
      <div className="tp-entitlement">
        {subscription.loading ? (
          "Checking download access…"
        ) : subscription.error ? (
          "Download access could not be checked."
        ) : subscription.data?.isActive ? (
          <span>
            <Check size={15} />
            Downloads active · expires{" "}
            {new Date(subscription.data.expiresAt).toLocaleDateString()}
          </span>
        ) : (
          <span>
            <Lock size={15} />
            Generate, view and edit free. Downloads: KES 199 / 30 days.
          </span>
        )}
        <Link to="/teacher/subscribe">
          {subscription.data?.isActive
            ? "Manage subscription"
            : "Unlock downloads"}
        </Link>
      </div>
      <ErrorText text={error} />
      {independent && needsTeachingProfile && <TeachingProfileSetup onSaved={loadPairs} />}
      <label className="tp-mobile-tool">
        Workspace tool
        <select
          aria-label="Workspace tool"
          value={tab}
          disabled={locked}
          onChange={(e) => {
            if (mayLeave()) {
              setDirty(false);
              setTab(e.target.value);
            }
          }}
        >
          {TABS.filter(([id]) => !independent || id !== "conduct").map(
            ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="tp-workbench">
        <nav className="tp-tabs" aria-label="Teacher productivity documents">
          {TABS.filter(([id]) => !independent || id !== "conduct").map(
            ([id, name, Icon]) => (
              <button
                key={id}
                aria-current={tab === id ? "page" : undefined}
                disabled={locked && tab !== id}
                onClick={() => {
                  if (id === tab) return;
                  if (mayLeave()) {
                    setDirty(false);
                    setTab(id);
                  }
                }}
              >
                <Icon size={17} />
                {name}
              </button>
            ),
          )}
        </nav>
        <div className="tp-editor-area">
          {dirty && (
            <p className="tp-status">
              {tab === "timetable"
                ? "Saving timetable changes before switching documents…"
                : "Unsaved changes — save before exporting or switching documents."}
            </p>
          )}
          <UnsavedContext.Provider value={dirty}>
            <section className="tp-panel" key={tab + period.term + period.year}>
              {tab === "timetable" ? (
                <Timetable period={period} pairs={pairs} dirty={setDirty} />
              ) : tab === "schemes" ? (
                <Schemes period={period} pairs={pairs} />
              ) : tab === "plans" ? (
                <Plans period={period} />
              ) : tab === "records" ? (
                <Records period={period} pairs={pairs} />
              ) : tab === "notes" ? (
                <Notes pairs={pairs} />
              ) : tab === "conduct" ? (
                <Conduct />
              ) : tab === "aids" ? (
                <EvidenceRecords
                  period={period}
                  initialKind="TEACHING_AIDS"
                  category="TEACHING_AIDS"
                  dirty={setDirty}
                />
              ) : tab === "evidence" ? (
                <EvidenceRecords
                  period={period}
                  initialKind={evidenceKind}
                  dirty={setDirty}
                />
              ) : (
                <Portfolio
                  period={period}
                  openRecord={(kind) => {
                    if (mayLeave()) {
                      setDirty(false);
                      const routes: Record<string, string> = {
                        TIMETABLE: "timetable",
                        SCHEMES: "schemes",
                        LESSON_PLANS: "plans",
                        LESSON_NOTES: "notes",
                        WORK_RECORDS: "records",
                        TEACHING_AIDS: "aids",
                      };
                      setEvidenceKind(kind);
                      setTab(routes[kind] || "evidence");
                    }
                  }}
                />
              )}
            </section>
          </UnsavedContext.Provider>
          {["schemes", "plans", "notes", "aids"].includes(tab) && <PublishedDocuments component={tab === "schemes" || tab === "plans" ? "teacher.planner" : "teacher.resources"} title="Reviewed resources from Assignment Hub" />}
        </div>
      </div>
    </main>
  );
}
