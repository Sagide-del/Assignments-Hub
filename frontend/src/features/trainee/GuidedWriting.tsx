import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { apiErrorMessage } from "../../api/axios";
import { productivityApi } from "../../api/productivity.api";
import { workspaceApi } from "../../api/workspace.api";
import { useAuthStore } from "../../store/auth.store";
import { CurriculumPicker, useOutline } from "../academic/CurriculumPicker";
import { teachingGrade, teachingLevel } from "../../../../backend/src/common/utils/teaching-grade";
import { chosenOutcomes, EMPTY, type Selection } from "../academic/selection";
import type { Draft } from "./PersonalDocuments";

const button = "inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40";
const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm";
const gradeName = (level: string) => (/^G\d+$/.test(level) ? `Grade ${level.slice(1)}` : level);
const parts = (v: Selection) => ({ strand: v.strand || undefined, sub_strand: v.subStrand || undefined, outcomes: v.outcomes.length ? v.outcomes : undefined });
const LESSON = /LESSON|SCHEME|RECORD/;

/** A teacher's own grades and subjects, in the codes the curriculum uses. */
export function useMyClasses() {
  const me = useAuthStore((s) => s.user);
  const classes = useQuery({ queryKey: ["my-classes", me?.id], queryFn: () => productivityApi.get("productivity/classes") as Promise<{ subject: string; stream: { grade: string } }[]>, enabled: me?.role === "TEACHER", retry: false, staleTime: 60_000 });
  return (classes.data ?? []).map((c) => ({ level: teachingLevel(teachingGrade(c.stream.grade)), subject: c.subject }));
}

/** The menus are always here; writing itself waits until the platform switches it on. The result is a private draft to edit. */
export function GuidedWriting({ onWritten }: { onWritten: (draft: Draft) => void }) {
  const me = useAuthStore((s) => s.user), trainee = me?.role === "TEACHER_TRAINEE";
  const [params] = useSearchParams();
  const [type, setType] = useState(params.get("write") ?? ""), [difficulty, setDifficulty] = useState("MIXED"), [support, setSupport] = useState("");
  const [lesson, setLesson] = useState({ class_name: "", term: "", week: "", minutes: "", date: "" });
  const [picked, setPicked] = useState<Selection>(EMPTY), [method, setMethod] = useState<Selection>({ ...EMPTY, level: "DTE" });
  const mine = useMyClasses();
  const choices = useQuery({ queryKey: ["trainee-choices", me?.id], queryFn: workspaceApi.choices, enabled: trainee });
  const options = useQuery({ queryKey: ["workspace-writing", me?.id], queryFn: workspaceApi.writing });
  const outline = useOutline(picked), chosen = chosenOutcomes(outline.data, picked);
  const c = choices.data?.chosen;
  const own = trainee ? [...(c?.learning_areas ?? []).map((subject) => ({ level: "DTE", subject })), ...(c?.practice_levels ?? []).flatMap((level) => (c?.practice_subjects ?? []).map((subject) => ({ level, subject })))] : mine;
  const classroom = trainee && !!picked.level && picked.level !== "DTE", ready = !!type && chosen.length > 0 && (!!picked.strand || type === "SCHEMES_OF_WORK");
  const write = useMutation({
    mutationFn: () => {
      const details = { class_name: lesson.class_name.trim() || undefined, term: lesson.term || undefined, week: Number(lesson.week) || undefined, minutes: Number(lesson.minutes) || undefined, date: lesson.date || undefined };
      return workspaceApi.write({
        type_code: type, grade: gradeName(picked.level), subject: picked.subject, difficulty, support: support || undefined,
        pathway: picked.pathway || undefined, track: picked.track || undefined, version: picked.version || undefined, ...parts(picked),
        lesson: LESSON.test(type) && Object.values(details).some(Boolean) ? details : undefined,
        ...(classroom && method.subject ? { method_area: method.subject, method_strand: parts(method).strand, method_sub_strand: parts(method).sub_strand, method_outcomes: parts(method).outcomes } : {}),
      });
    },
    onSuccess: ({ id, type_code, title, body }) => onWritten({ id, type_code, title, body }),
  });
  const off = options.data?.enabled === false ? options.data.reason : null;
  if (!options.data?.types?.length) return null;
  const detail = (key: keyof typeof lesson, label: string, kind = "text", extra = {}) => (
    <label className="block text-sm">{label}<input className={input} type={kind} value={lesson[key]} onChange={(e) => setLesson({ ...lesson, [key]: e.target.value })} {...extra} /></label>
  );
  return (
    <form aria-label="Write from the curriculum" className="space-y-4 rounded-xl border bg-white p-4" onSubmit={(e) => { e.preventDefault(); write.mutate(); }}>
      <h2 className="font-semibold">Write from the curriculum</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          Document type
          <select className={input} required value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Choose a type</option>
            {options.data.types.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
          </select>
        </label>
        <label className="block text-sm">
          For
          <select className={input} value={support} onChange={(e) => setSupport(e.target.value)}>
            <option value="">The whole class</option>
            <option value="REMEDIAL">Learners who need extra support</option>
            <option value="EXTENSION">Learners ready for more</option>
            <option value="HOMEWORK">Homework</option>
            <option value="HOLIDAY">Holiday work</option>
          </select>
        </label>
      </div>
      <CurriculumPicker value={picked} onChange={setPicked} mine={own} only={!trainee} levels={trainee ? ["DTE", ...(choices.data?.practice_levels ?? [])] : undefined} names={trainee ? { level: "Diploma course or class", subject: "Learning area or subject" } : undefined} />
      {classroom && (
        <fieldset className="rounded-lg border p-3">
          <legend className="px-1 text-sm font-medium">Teaching methods from my diploma course (optional)</legend>
          <CurriculumPicker value={method} onChange={(v) => setMethod({ ...v, level: "DTE" })} levels={["DTE"]} mine={own} names={{ level: "Course", subject: "Learning area" }} />
        </fieldset>
      )}
      {LESSON.test(type) && (
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="text-sm font-medium">Lesson details (optional)</legend>
          {detail("class_name", "Class", "text", { maxLength: 80 })}
          <label className="block text-sm">Term<select className={input} value={lesson.term} onChange={(e) => setLesson({ ...lesson, term: e.target.value })}><option value="">Not set</option>{["Term 1", "Term 2", "Term 3"].map((t) => <option key={t}>{t}</option>)}</select></label>
          {detail("week", "Week", "number", { min: 1, max: 53 })}
          {detail("minutes", "Minutes", "number", { min: 10, max: 240 })}
          {detail("date", "Date", "date")}
        </fieldset>
      )}
      <label className="block text-sm sm:w-1/2">
        Difficulty
        <select className={input} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          {[["MIXED", "Mixed"], ["EASY", "Easy"], ["MEDIUM", "Medium"], ["HARD", "Hard"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {!!picked.subject && !!chosen.length && <p className="text-sm text-slate-600">{ready ? `This will use ${chosen.length} approved outcome(s) from ${[picked.subject, picked.strand, picked.subStrand].filter(Boolean).join(", ")}.` : "Choose a document type and a strand."}</p>}
      {off && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{off}</p>}
      <button className={button} disabled={!ready || !!off || write.isPending}>{write.isPending ? "Writing…" : "Write a draft"}</button>
      {write.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(write.error, "The draft could not be written.")}</p>}
    </form>
  );
}
