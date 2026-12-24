import { useQuery } from "@tanstack/react-query";
import { teacherApi } from "../../api/teacher.api";
import { apiErrorMessage } from "../../api/axios";
import { useAuthStore } from "../../store/auth.store";

const gradeOf = (g: string) => g.replace(/\D/g, "");

/** Who gets the work: everyone it is addressed to, or only the learners ticked here. */
export function ChosenLearners({ grade, stream, subject, value, onChange }: { grade: string; stream: string; subject: string; value: number[] | null; onChange: (ids: number[] | null) => void }) {
  const me = useAuthStore((s) => s.user?.id);
  const students = useQuery({ queryKey: ["teacher-students", me], queryFn: teacherApi.students, enabled: value !== null, retry: false });
  const rows = (students.data ?? []).filter((s) => gradeOf(s.grade) === grade && (!stream.trim() || s.studentProfile?.stream === stream.trim()));
  const toggle = (id: number, on: boolean) => onChange(on ? [...(value ?? []), id] : (value ?? []).filter((x) => x !== id));
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <legend className="px-1 font-medium">Who gets this work</legend>
      <label className="flex min-h-11 items-center gap-2"><input type="radio" name="who" checked={value === null} onChange={() => onChange(null)} /> The whole class or stream</label>
      <label className="flex min-h-11 items-center gap-2"><input type="radio" name="who" checked={value !== null} onChange={() => onChange(value ?? [])} /> Only learners I choose</label>
      {value !== null && (
        <>
          {students.error && <p role="alert" className="text-red-700">{apiErrorMessage(students.error, "Your learners could not be loaded.")}</p>}
          {(!grade || !subject) && <p className="text-slate-600">Choose the subject and grade first.</p>}
          {!!grade && !!subject && !students.isLoading && !rows.length && <p className="text-slate-600">You teach no learners in this grade and stream.</p>}
          <div className="grid gap-x-4 sm:grid-cols-2">
            {!!grade && !!subject && rows.map((s) => (
              <label key={s.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={value.includes(s.id)} onChange={(e) => toggle(s.id, e.target.checked)} />
                {s.name}{s.studentProfile?.stream ? <span className="text-xs text-slate-500">{s.studentProfile.stream}</span> : null}
              </label>
            ))}
          </div>
          {!!rows.length && <p className="mt-2 text-xs text-slate-500">{value.length} chosen. Nobody else will see this work.</p>}
        </>
      )}
    </fieldset>
  );
}
