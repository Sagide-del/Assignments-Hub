import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { apiErrorMessage } from "../../../api/axios";
import { traineeTopicApi, type OpenTopic } from "../../../api/trainee-topic.api";
import { useAuthStore } from "../../../store/auth.store";
import { primary } from "../use-own-documents";
import { useTraineeHome } from "./Home";
import { BarrierMap, Scene } from "./See";
import { Understand } from "./Understand";
import { Clinic, Decisions, ExamPractice, Master, Worksheet } from "./Work";
import { SPECIALITY, STAGES, TOOLS, stagePath } from "./words";

export function TopicPage() {
  const id = Number(useParams().id), me = useAuthStore((s) => s.user?.id), [params] = useSearchParams(), go = useNavigate(), client = useQueryClient(), home = useTraineeHome(), key = ["trainee-topic", me, id];
  const topic = useQuery({ queryKey: key, queryFn: () => traineeTopicApi.open(id), enabled: id > 0, refetchOnWindowFocus: false });
  const keep = (t: OpenTopic) => { client.setQueryData(key, t); void client.invalidateQueries({ queryKey: ["trainee-home"] }); };
  const seen = useMutation({ mutationFn: (s: "UNDERSTAND" | "SEE") => traineeTopicApi.seen(id, s), onSuccess: keep });
  const at = Math.max(0, STAGES.findIndex((s) => s.slug === params.get("stage"))), stage = STAGES[at], part = params.get("open"), ready = !!topic.data;
  useEffect(() => { if (ready && (part === "map" || part === "worksheet")) document.getElementById(part)?.scrollIntoView(); }, [ready, part, at]);
  if (topic.isError) return <div className="rounded-lg border bg-white p-6"><p role="alert" className="text-sm">{apiErrorMessage(topic.error, "This topic could not be opened.")}</p><Link className={`${primary} mt-4`} to="/trainee">Back to my workspace</Link></div>;
  if (!topic.data) return <p role="status" className="p-6 text-sm text-slate-600">Loading…</p>;
  const t = topic.data, s = SPECIALITY[home.data?.speciality ?? "PRIMARY"], look = { t, colour: s.colour, tint: s.tint, onWork: keep }, done = t.done.includes(stage.key), next = STAGES[at + 1], number = part && /^\d+$/.test(part) ? Number(part) : 0;
  const move = (to: string) => { go(to); window.scrollTo(0, 0); };
  const onward = async () => { if (!done && (stage.key === "UNDERSTAND" || stage.key === "SEE")) await seen.mutateAsync(stage.key); if (next) move(stagePath(id, next.key)); };
  const tools = s.tools.filter((k) => k === "braille" || k === "tactile");
  return (
    <div className="space-y-5 pb-12">
      <header><p className="text-sm text-slate-600"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" to={`/trainee?subject=${encodeURIComponent(t.subject)}`}>{t.subject}</Link><span aria-hidden="true"> / </span>{t.strand}</p><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.topic}</h1><p className="mt-2 max-w-3xl text-[15px] leading-7 text-slate-700">{t.aim}</p></header>
      <nav aria-label="Stages" className="sticky top-[61px] z-20 -mx-4 border-y bg-white md:top-0 md:mx-0 md:rounded-lg md:border"><ol className="grid grid-cols-5">{STAGES.map((x, i) => { const ok = t.done.includes(x.key), here = i === at; return <li key={x.key} className="border-l first:border-l-0"><button aria-current={here ? "step" : undefined} onClick={() => move(stagePath(id, x.key))} className={`flex h-full min-h-14 w-full flex-col items-center justify-center gap-1 border-b-[3px] px-0.5 py-2 text-[10.5px] sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:text-sm ${here ? "font-semibold" : "text-slate-600 hover:bg-slate-50"}`} style={{ borderColor: here ? s.colour : "transparent" }}><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold" style={ok ? { background: s.colour, color: "#fff" } : { boxShadow: `inset 0 0 0 1.5px ${here ? s.colour : "#CBD5E1"}` }}>{ok ? <Check size={14} strokeWidth={3} aria-label="Done" /> : i + 1}</span><span className="text-left">{x.name}<span className="hidden text-xs font-normal leading-4 text-slate-500 xl:block">{x.what}</span></span></button></li>; })}</ol></nav>
      {stage.key === "UNDERSTAND" ? <Understand key={part ?? ""} t={t} colour={s.colour} tint={s.tint} start={number} />
        : stage.key === "SEE" ? <><Scene scene={t.scene} colour={s.colour} tint={s.tint} /><BarrierMap map={t.map} colour={s.colour} tint={s.tint} />{tools.length > 0 && <p className="flex flex-wrap items-center gap-x-5 text-sm"><span className="text-slate-600">Practise the skill:</span>{tools.map((k) => <Link key={k} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" to={TOOLS[k].to}>{TOOLS[k].name}</Link>)}</p>}</>
        : stage.key === "APPLY" ? <Decisions key={part ?? ""} {...look} />
        : stage.key === "PREPARE" ? <><h2 className="text-xl font-semibold tracking-tight">Exam Answer Clinic</h2>{t.clinic.map((q, i) => <Clinic key={q.question} at={i} {...look} />)}<Worksheet t={t} colour={s.colour} tint={s.tint} /><ExamPractice t={t} colour={s.colour} /></>
        : <Master {...look} onCard={move} />}
      {next && <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"><p className="text-sm text-slate-600">{done ? `${stage.name} is done.` : stage.key === "APPLY" ? "This stage is done when you have decided every case." : stage.key === "PREPARE" ? "This stage is done when you have checked an answer to each written question." : ""}</p><button className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#101820] px-5 text-[15px] font-semibold text-white disabled:opacity-50" disabled={seen.isPending} onClick={() => void onward().catch(() => undefined)}>{done || at > 1 ? `Go to ${next.name}` : `Done. Go to ${next.name}`}<ArrowRight size={18} /></button>{seen.error && <p role="alert" className="w-full text-sm text-red-700">{apiErrorMessage(seen.error, "Your progress could not be saved. Please try again.")}</p>}</div>}
      {t.specialist && <p className="max-w-3xl text-xs leading-5 text-slate-500">Specialist skills such as braille and Kenyan Sign Language need practice with a qualified person. This topic prepares you for that and does not replace it.</p>}
    </div>
  );
}
