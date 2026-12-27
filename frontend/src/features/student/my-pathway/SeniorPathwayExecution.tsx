import { useStudentContentScope } from '../../../hooks/useStudentContentScope';
import { ExploreTab } from './ExploreTab';
import type { Track } from "../../../types";
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BrainCircuit, ClipboardCheck, FlaskConical, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { learningCoachApi } from '../../../api/learning-coach.api';
import { pathwaysApi } from '../../../api/pathways.api';
import { sbaEvidenceApi } from '../../../api/sba-evidence.api';
import { EmptyState } from '../../../components/ui/Saas';
import { useAuthStore } from '../../../store/auth.store';
import { useState } from 'react';

const panel = 'rounded-xl border border-slate-200 bg-white';
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#101820] hover:bg-slate-50';

/**
 * Grade 10–12 is an execution space, not a pathway-selection test. The
 * learner's persisted selection remains the authority; this view connects it
 * to practice, coaching and evidence planning without pretending to predict a
 * career from personality scores.
 */
export function SeniorPathwayExecution() {
  const user = useAuthStore((state) => state.user);
  const contentScope=useStudentContentScope();
  const summary = useQuery({
    queryKey: ['my-pathway-summary', user?.id],
    queryFn: () => pathwaysApi.getStudentSummary(user!.id),
    enabled: Boolean(user?.id),
  });
  const coachPlans = useQuery({ queryKey: ['learning-coach-plans'], queryFn: learningCoachApi.plans });
  const reports = useQuery({ queryKey: ['learning-coach-report-cards'], queryFn: learningCoachApi.reportCards });
  const evidence = useQuery({ queryKey: ['sba-evidence'], queryFn: sbaEvidenceApi.list });

  if (contentScope.isLoading || summary.isLoading || coachPlans.isLoading || reports.isLoading || evidence.isLoading) return <EmptyState title="Preparing your pathway workspace..." />;
  if (contentScope.isError || summary.isError || coachPlans.isError || reports.isError || evidence.isError) return <EmptyState title="Your pathway workspace is temporarily unavailable." />;

  const current = summary.data?.current;
  const track = contentScope.data?.setup_required ? undefined : current?.track;
  const pathway = track?.pathway;
  const weakPlans = (coachPlans.data ?? []).filter((plan) => plan.masteryScore < 70 || plan.requiresHumanSupport);
  const hasLabs=(contentScope.data?.availability.labs??0)>0;
  const hasSkills=(contentScope.data?.availability.skills??0)>0;
  const practiceHref = hasLabs ? '/student/stem-labs' : '/student/learn-skills';
  const practiceLabel = hasLabs ? 'Open STEM Labs' : 'Explore skill practice';

  const subjects = (track?.requiredSubjects ?? []).filter((s: Track["requiredSubjects"][number]) => contentScope.data?.subjects.some((name) => name.toLowerCase() === s.subject.toLowerCase()));
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-semibold tracking-tight text-[#101820]">Career Compass</h1><p className="text-sm text-slate-700">{user?.grade}{track ? ` · ${pathway?.name} · ${track.name}` : ''}</p></div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto"><Link to="/student/my-assignments" className={outline}><ClipboardCheck size={16} aria-hidden="true" />My assignments</Link>{track && (hasLabs || hasSkills) ? <Link to={practiceHref} className={outline}><FlaskConical size={16} aria-hidden="true" />{practiceLabel}</Link> : null}</div>
    </header>
    {!track ? <><section aria-label="Next step" className={`${panel} border-l-4 border-l-[#a3bd12] p-4`}><h2 className="font-semibold text-[#101820]">Confirm your pathway</h2><p className="mt-1 text-sm leading-6 text-slate-700">Your pathway is not recorded yet. Select it below. If you are at a school, check that it matches your school placement.</p></section><ExploreTab tier="senior" /></> : null}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_288px]">
      <div className="min-w-0 space-y-5">
        {track ? <section className={`${panel} p-4`}><h2 className="font-semibold text-[#101820]">{track.name}</h2><p className="mt-1 text-sm leading-6 text-slate-700">{track.description}</p>{subjects.length ? <p className="mt-3 text-sm leading-6 text-slate-800"><b className="font-semibold">Your subjects in this track:</b> {subjects.map((s: Track["requiredSubjects"][number]) => s.subject).join(', ')}</p> : null}{track.skills?.length ? <p className="mt-1 text-sm leading-6 text-slate-800"><b className="font-semibold">Skills to practise:</b> {track.skills.slice(0, 5).join(', ')}</p> : null}</section> : null}
        <EvidenceVault items={evidence.data ?? []} />
      </div>
      <aside aria-label="Your record" className={`${panel} divide-y divide-slate-200`}>
        <div className="p-4"><h2 className="text-sm font-semibold text-[#101820]">Topics to strengthen</h2>{weakPlans.length ? <ul className="mt-2 space-y-2 text-sm">{weakPlans.slice(0, 3).map((plan) => <li key={plan.id} className="flex justify-between gap-3"><span className="text-slate-800">{plan.subject}: {plan.topic}</span><span className="tabular-nums text-slate-700">{plan.masteryScore}%</span></li>)}</ul> : <p className="mt-1 text-sm leading-6 text-slate-700">None yet. A short check in the Learning Coach finds them.</p>}<Link to="/student/learning-coach" className={`${outline} mt-3 w-full`}><BrainCircuit size={16} aria-hidden="true" />Open Learning Coach</Link></div>
        <div className="p-4"><h2 className="text-sm font-semibold text-[#101820]">Report cards</h2><p className="mt-1 text-sm leading-6 text-slate-700">{reports.data?.length ?? 0} saved. They are private, and count only after you check the scores.</p><Link to="/student/learning-coach" className={`${outline} mt-3 w-full`}><Upload size={16} aria-hidden="true" />Upload report card</Link></div>
      </aside>
    </div>
  </div>;
}

function EvidenceVault({ items }: { items: Awaited<ReturnType<typeof sbaEvidenceApi.list>> }) {
  const client = useQueryClient();
  const [subject, setSubject] = useState(''); const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [file, setFile] = useState<File | undefined>();
  const submit = useMutation({ mutationFn: () => sbaEvidenceApi.create({ subject, title, description, file }), onSuccess: async () => { setSubject(''); setTitle(''); setDescription(''); setFile(undefined); await client.invalidateQueries({ queryKey: ['sba-evidence'] }); } });
  const verified = items.filter((item) => item.status === 'VERIFIED').length;
  return <section className={`${panel} p-4`}><div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="font-semibold text-[#101820]">School-based assessment evidence</h2><p className="text-sm tabular-nums text-slate-700">{verified} of {items.length} verified</p></div><p className="mt-1 text-sm leading-6 text-slate-700">Send project work for your school to verify. Only your school can mark it as verified.</p><form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); submit.mutate(); }}><input required value={subject} onChange={(event) => setSubject(event.target.value)} aria-label="Subject" placeholder="Subject" className="min-h-11 rounded-lg border border-slate-300 px-3 placeholder:text-slate-600 text-sm" /><input required value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Project or evidence title" placeholder="Project or evidence title" className="min-h-11 rounded-lg border border-slate-300 px-3 placeholder:text-slate-600 text-sm" /><textarea value={description} onChange={(event) => setDescription(event.target.value)} aria-label="What does this evidence show?" placeholder="What does this evidence show?" className="min-h-24 rounded-lg border border-slate-300 p-3 placeholder:text-slate-600 text-sm sm:col-span-2" /><label className="flex min-h-11 items-center gap-2 cursor-pointer rounded-lg border border-dashed border-slate-300 px-3 text-sm text-slate-700 sm:col-span-2"><Upload className="h-4 w-4" />{file?.name ?? 'Optional file (max 10 MB)'}<input className="sr-only" type="file" onChange={(event) => setFile(event.target.files?.[0])} /></label><button disabled={submit.isPending} className="min-h-11 rounded-lg bg-[#101820] px-4 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2 sm:justify-self-start">{submit.isPending ? 'Saving evidence…' : 'Submit for school verification'}</button></form>{submit.isError ? <p className="mt-3 text-sm text-red-700">Evidence could not be saved. Check the details or try again.</p> : null}{items.length ? <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">{items.slice(0, 5).map((item) => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate font-semibold text-[#101820]">{item.title}</p><p className="text-xs text-slate-600">{item.subject}{item.fileName ? ` · ${item.fileName}` : ''}</p></div><span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${item.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : item.status === 'NEEDS_REVISION' ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}>{item.status.replace('_', ' ').toLowerCase()}</span></div>)}</div> : null}</section>;
}
