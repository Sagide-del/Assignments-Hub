import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api, apiErrorMessage } from "../../api/axios";
import { workspaceApi } from "../../api/workspace.api";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";
import { PersonalDocuments } from "./PersonalDocuments";

export function TraineeWorkspace() {
  const me = useAuthStore((s) => s.user?.id);
  const profile = useQuery({ queryKey: ["trainee-profile", me], queryFn: workspaceApi.trainee });
  const meta = [
    "Diploma in Teacher Education",
    profile.data?.institution,
    profile.data?.year_of_study && `Year ${profile.data.year_of_study}`,
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Trainee workspace" meta={meta.filter(Boolean).join(" · ")} />
      <h2 className="text-lg font-semibold">My documents</h2>
      <PersonalDocuments />
    </div>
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
