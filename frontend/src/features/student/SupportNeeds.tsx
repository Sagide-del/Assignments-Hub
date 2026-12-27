import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supportNeedsApi } from '../../api/support-needs.api';
import { apiErrorMessage } from '../../api/axios';
import type { DisabilityCategory, SupportLevel } from '../../types';

const CATEGORIES: { value: DisabilityCategory; label: string }[] = [
  { value: 'VISUAL_IMPAIRMENT', label: 'Visual impairment' },
  { value: 'HEARING_IMPAIRMENT', label: 'Hearing impairment' },
  { value: 'PHYSICAL_DISABILITY', label: 'Physical disability' },
  { value: 'INTELLECTUAL_DEVELOPMENTAL', label: 'Intellectual / developmental' },
  { value: 'AUTISM_SPECTRUM', label: 'Autism spectrum' },
  { value: 'MULTIPLE_DEAFBLIND', label: 'Multiple / deafblind' },
  { value: 'OTHER_UNSURE', label: 'Other / not sure' },
];

const SUPPORT_LEVELS: { value: SupportLevel; label: string }[] = [
  { value: 'MILD_SOME_SUPPORT', label: 'Mild — some support' },
  { value: 'MODERATE_REGULAR_SUPPORT', label: 'Moderate — regular support' },
  { value: 'SIGNIFICANT_INTENSIVE_SUPPORT', label: 'Significant — intensive support' },
];

// This is guidance, not a diagnosis — mirrors the backend's own framing
// (see backend/src/support-needs/dto/submit-support-assessment.dto.ts).
// Real submission to POST /support-needs/assessments, plus a real
// institution catalog browse.
export function SupportNeedsPage() {
  const [tab, setTab] = useState<'assess' | 'directory'>('assess');
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight text-[#101820]">Support needs</h1>
      <nav aria-label="Support needs" className="flex gap-6 border-b border-slate-300">
        <button type="button" aria-current={tab === 'assess' ? 'page' : undefined} onClick={() => setTab('assess')} className={`-mb-px min-h-12 border-b-2 text-sm font-semibold ${tab === 'assess' ? 'border-[#101820] text-[#101820]' : 'border-transparent text-slate-600 hover:text-[#101820]'}`}>Tell us what you need</button>
        <button type="button" aria-current={tab === 'directory' ? 'page' : undefined} onClick={() => setTab('directory')} className={`-mb-px min-h-12 border-b-2 text-sm font-semibold ${tab === 'directory' ? 'border-[#101820] text-[#101820]' : 'border-transparent text-slate-600 hover:text-[#101820]'}`}>Find an institution</button>
      </nav>
      {tab === 'assess' ? <AssessmentForm /> : <Directory />}
    </div>
  );
}

function AssessmentForm() {
  const [category, setCategory] = useState<DisabilityCategory | ''>('');
  const [supportLevel, setSupportLevel] = useState<SupportLevel | ''>('');
  const [hasFormalAssessment, setHasFormalAssessment] = useState(false);
  const [currentChallenges, setCurrentChallenges] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const submitMutation = useMutation({
    mutationFn: () =>
      supportNeedsApi.submitAssessment({
        category: category as DisabilityCategory,
        supportLevel: supportLevel as SupportLevel,
        hasFormalAssessment,
        currentChallenges: currentChallenges || undefined,
      }),
    onSuccess: () => setStatus('Submitted. Your teacher/school admin can now see this and offer support.'),
    onError: (err) => setStatus(apiErrorMessage(err, 'Could not submit')),
  });

  return (
    <div className="max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm leading-6 text-slate-700">This is not a diagnosis, and you do not have to fill it in. What you send can be seen by your teacher and school administrator, so that they can support you. If you are under 18, ask a parent or guardian before you send it.</p>
      <div>
        <label htmlFor="support-category" className="block text-sm font-semibold text-[#101820] mb-1">What do you need support with?</label>
        <select id="support-category" value={category} onChange={(e) => setCategory(e.target.value as DisabilityCategory)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101820] placeholder:text-slate-600">
          <option value="">Select…</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="support-level" className="block text-sm font-semibold text-[#101820] mb-1">How much support?</label>
        <select id="support-level" value={supportLevel} onChange={(e) => setSupportLevel(e.target.value as SupportLevel)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101820] placeholder:text-slate-600">
          <option value="">Select…</option>
          {SUPPORT_LEVELS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hasFormalAssessment} onChange={(e) => setHasFormalAssessment(e.target.checked)} />
        I have had a formal assessment at an Educational Assessment and Resource Centre (EARC)
      </label>
      <textarea
        value={currentChallenges}
        onChange={(e) => setCurrentChallenges(e.target.value)}
        aria-label="What is hard for you now? (optional)"
        placeholder="What is hard for you now? (optional)"
        rows={3}
        className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#101820] placeholder:text-slate-600"
      />
      {status && <p className="text-sm text-slate-700">{status}</p>}
      <button
        onClick={() => submitMutation.mutate()}
        disabled={submitMutation.isPending || !category || !supportLevel}
        className="min-h-11 rounded-lg bg-[#101820] px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {submitMutation.isPending ? 'Sending…' : 'Send to my school'}
      </button>
    </div>
  );
}

function Directory() {
  const { data: institutions, isLoading } = useQuery({
    queryKey: ['support-institutions'],
    queryFn: () => supportNeedsApi.findAllInstitutions(),
  });

  if (isLoading) return <p className="text-sm text-slate-600">Loading…</p>;

  if (!institutions?.length) return <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-700">No institutions are listed yet. Ask your school or the nearest Educational Assessment and Resource Centre.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(institutions ?? []).map((inst) => (
        <div key={inst.id} className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-sm font-medium">{inst.name}</p>
          <p className="text-xs text-slate-600">{inst.type} · {inst.county}{inst.town ? `, ${inst.town}` : ''}</p>
          <p className="text-sm text-slate-700 mt-1">{inst.description}</p>
          {inst.contactPhone && <p className="text-xs text-slate-600 mt-1">{inst.contactPhone}</p>}
        </div>
      ))}
    </div>
  );
}
