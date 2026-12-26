import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Lightbulb } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { learningCoachApi, type LearningMistake } from "../../api/learning-coach.api";
import { MathText } from "../../components/ExamDiagrams/MathText";
import { EmptyState } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";

/** Coach questions answered wrongly come back here until they are answered correctly. */
export function MyMistakes() {
  const userId = useAuthStore((state) => state.user?.id);
  const cache = useQueryClient();
  const key = ["coach-mistakes", userId];
  const query = useQuery({ queryKey: key, queryFn: learningCoachApi.mistakes, refetchOnWindowFocus: false, staleTime: 0 });
  const [answer, setAnswer] = useState("");
  const [current, setCurrent] = useState<LearningMistake | null>(null);
  const question = current ?? query.data?.questions[0];
  const retry = useMutation({ mutationFn: () => learningCoachApi.retryMistake({ questionId: question!.id, answer: answer.trim() }) });
  const next = async () => {
    await cache.invalidateQueries({ queryKey: key });
    setAnswer("");
    setCurrent(null);
    retry.reset();
  };
  if (query.isLoading) return <EmptyState title="Loading your mistakes..." />;
  if (query.isError)
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-800">
        {apiErrorMessage(query.error, "Your mistakes could not load.")}
        <button type="button" onClick={() => query.refetch()} className="ml-3 min-h-11 font-semibold underline">Try again</button>
      </div>
    );
  if (!question)
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
        <h2 className="mt-3 text-xl font-bold text-[#101820]">No mistakes to correct</h2>
        <p className="mx-auto mt-2 max-w-md text-slate-600">When you get a Learning Coach practice question wrong, it waits here until you get it right.</p>
        <Link to="/student/learning-coach" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white">Practise with the Coach</Link>
      </section>
    );
  const options = question.questionType === "TRUE_FALSE" && !question.options?.length ? ["True", "False"] : question.options ?? [];
  const result = retry.data;
  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <header>
        <h2 className="text-xl font-bold text-[#101820]">{query.data!.total} to correct</h2>
        <p className="mt-1 text-slate-600">Try each one again without notes. It leaves this list when you get it right.</p>
      </header>
      <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <p className="text-sm font-semibold text-[#526b00]">{question.subject} · {question.topic}</p>
        <h3 className="mt-3 text-lg font-semibold leading-8 text-[#101820]"><MathText text={question.questionText} /></h3>
        {question.diagramUrl ? <img src={question.diagramUrl} alt={question.diagramAlt ?? ""} className="mt-4 max-h-80 w-full object-contain" /> : null}
        {options.length ? (
          <div className="mt-5 grid gap-3">
            {options.map((option) => (
              <button key={option} type="button" aria-pressed={answer === option} disabled={retry.isPending || !!result} onClick={() => setAnswer(option)} className={`min-h-12 rounded-xl border px-4 py-2 text-left text-sm font-medium ${answer === option ? "border-[#101820] bg-slate-100 text-[#101820]" : "border-slate-200 text-slate-800 hover:border-slate-400"}`}><MathText text={option} /></button>
            ))}
          </div>
        ) : (
          <textarea aria-label="Your answer" value={answer} disabled={retry.isPending || !!result} maxLength={5000} onChange={(event) => setAnswer(event.target.value)} placeholder="Write your answer here" className="mt-5 min-h-24 w-full rounded-xl border border-slate-300 p-4 text-base text-[#101820]" />
        )}
        {question.hint && !result ? <p className="mt-4 flex gap-2 text-sm leading-6 text-slate-600"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#739400]" />{question.hint}</p> : null}
        {result ? <div role="status" className={`mt-5 rounded-xl p-4 text-sm leading-6 text-slate-900 ${result.isCorrect ? "bg-emerald-50" : "bg-amber-50"}`}><MathText text={result.feedback} />{result.isCorrect ? null : <p className="mt-2 font-semibold">This question will come back later.</p>}</div> : null}
        {retry.isError ? <p role="alert" className="mt-4 text-sm text-red-700">{apiErrorMessage(retry.error, "Your answer could not be checked. Please try again.")}</p> : null}
        <div className="mt-5 flex flex-wrap gap-3">
          {result ? <button type="button" onClick={next} className="min-h-12 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white">Continue</button> : <button type="button" disabled={!answer.trim() || retry.isPending} onClick={() => { setCurrent(question); retry.mutate(); }} className="min-h-12 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white disabled:opacity-40">{retry.isPending ? "Checking..." : "Check my answer"}</button>}
          {retry.isError ? <button type="button" onClick={next} className="min-h-12 rounded-xl border border-slate-300 px-5 text-sm font-semibold">Refresh my list</button> : null}
        </div>
      </article>
    </section>
  );
}
