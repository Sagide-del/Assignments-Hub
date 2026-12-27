import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, RotateCw, Target } from "lucide-react";
import { learningHubApi } from "../../api/learning-hub.api";
import {
  learningCoachApi,
  type LearningSession,
} from "../../api/learning-coach.api";
import { useAuthStore } from "../../store/auth.store";
import { apiErrorMessage } from "../../api/axios";
const STAGE: Record<string, string> = { DIAGNOSE: "Find your level", REBUILD: "Relearn the basics", PRACTISE: "Practise", REVIEW: "Review", MAINTAIN: "Keep it fresh" };
export function LearningRecovery({
  onSession,
  onLesson,
}: {
  onSession?: (session: LearningSession) => void;
  onLesson?: (subject: string, topic: string) => void;
}) {
  const user = useAuthStore((s) => s.user),
    navigate = useNavigate();
  const q = useQuery({
    queryKey: ["learning-recovery", user?.id],
    queryFn: learningHubApi.recovery,
    refetchOnMount: "always",
  });
  const [expanded, setExpanded] = useState(false);
  const start = useMutation({
    mutationFn: ({ subject, topic }: { subject: string; topic: string }) =>
      learningCoachApi.start({ subject, topic, mode: "PRACTICE" }),
    onSuccess: (s) => onSession?.(s),
  });
  return (
    <section
      className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white"
      aria-labelledby="recovery-title"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
        <h2 id="recovery-title" className="font-semibold text-[#101820]">
          Subjects to work on
        </h2>
        <button
          type="button"
          onClick={() => void q.refetch()}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#101820]"
          disabled={q.isFetching}
        >
          <RotateCw size={15} />
          Refresh
        </button>
      </header>
      {q.isPending ? (
        <p className="p-5 text-sm text-slate-500">
          Finding your next learning step…
        </p>
      ) : q.isError ? (
        <p role="alert" className="p-5 text-sm text-rose-700">
          {apiErrorMessage(
            q.error,
            "Your recovery plan could not load. Please retry.",
          )}
        </p>
      ) : (
        <>
          {!q.data.queue.length ? (
            <div className="p-5 text-sm text-slate-600">
              Confirm your report-card scores or complete a Coach diagnostic to
              identify your first focus.{" "}
              <Link
                className="font-semibold text-emerald-800 underline"
                to="/student/learning-coach"
              >
                Open Coach
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {q.data.queue.slice(0, expanded ? undefined : 3).map((s, i) => (
                <article
                  key={s.subject}
                  className="grid gap-3 px-4 py-4 lg:grid-cols-[minmax(150px,.7fr)_minmax(0,2fr)]"
                >
                  <div>
                    <h3 className="font-semibold text-[#101820]">
                      <span className="mr-2 font-normal tabular-nums text-slate-600">{i + 1}</span>{s.subject}
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-700">
                      {STAGE[s.stage] ?? "Practise"}
                      {s.reviewDue ? <b className="font-semibold text-amber-900"> · Review due</b> : ""}
                    </p>
                    <p className="mt-1 text-sm tabular-nums text-slate-700">
                      Report: {s.baseline === null ? "—" : `${s.baseline}%`}{" "}
                      <ArrowRight className="inline" size={12} />{" "}
                      {s.latest ? "Practice" : "Baseline"}:{" "}
                      {s.current === null
                        ? "not yet measured"
                        : `${s.current}%`}
                    </p>
                    {s.latest ? (
                      <p className="mt-1 text-xs text-slate-600">
                        Latest evidence: {s.latest.source}
                      </p>
                    ) : null}
                    {s.needsSupport ? (
                      <p className="mt-2 text-xs font-semibold text-amber-900">
                        Ask your teacher for support.
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-3">
                    {!s.topics.length ? (
                      <p className="text-sm text-slate-500">
                        Reviewed content is not available for this subject yet.
                        Ask your teacher for a worked example.
                      </p>
                    ) : (
                      s.topics.slice(0, 2).map((t) => (
                        <div
                          key={t.topic}
                          className="rounded-lg bg-slate-50 p-3"
                        >
                          <p className="text-sm font-semibold">{t.topic}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {onLesson ? (
                              <button
                                type="button"
                                onClick={() => onLesson(s.subject, t.topic)}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-[#101820] hover:bg-slate-100"
                              >
                                <BookOpen size={14} />
                                Guided lesson
                              </button>
                            ) : null}
                            {t.resources.map((r) => (
                              <Link
                                key={r.id}
                                to={r.href}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-[#101820] hover:bg-slate-100"
                              >
                                <BookOpen size={14} />
                                Study & practice · {r.questionCount} questions
                              </Link>
                            ))}
                            {t.diagnosticReady ? (
                              <button
                                type="button"
                                disabled={start.isPending}
                                onClick={() =>
                                  onSession
                                    ? start.mutate({
                                        subject: s.subject,
                                        topic: t.topic,
                                      })
                                    : navigate(
                                        `/student/learning-coach?focus=${encodeURIComponent(s.subject)}&topic=${encodeURIComponent(t.topic)}`,
                                      )
                                }
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#101820] px-3 text-sm font-semibold text-white"
                              >
                                <Target size={14} />
                                Quick practice
                              </button>
                            ) : null}
                            {!t.resources.length && !t.diagnosticReady ? (
                              <p className="text-xs text-slate-500">
                                Reviewed questions are not ready yet. Use your
                                class notes, then check back.
                              </p>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {q.data.queue.length > 3 ? (
            <button
              type="button"
              className="min-h-11 px-5 text-sm font-semibold text-emerald-800"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show fewer subjects" : "See all subjects"}
            </button>
          ) : null}
          <p className="border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-600">
            {q.data.notice}
          </p>
        </>
      )}
      {start.isError ? (
        <p role="alert" className="p-4 text-sm text-rose-700">
          {apiErrorMessage(start.error, "Practice could not start.")}
        </p>
      ) : null}
    </section>
  );
}
