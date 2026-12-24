import { useState } from 'react';
import { teachingGrade, teachingGradeName } from '../../../../backend/src/common/utils/teaching-grade';
import { subjectKey } from '../../../../backend/src/student/student-scope.policy';
import { CurriculumPicker } from '../academic/CurriculumPicker';
import { EMPTY, type Selection } from '../academic/selection';
import { useMyClasses } from '../trainee/GuidedWriting';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { questionBankApi, type QuestionBankItem } from '../../api/question-bank.api';
import { apiErrorMessage } from '../../api/axios';
import { EmptyState, MetricCard, PageHeader } from '../../components/ui/Saas';

const LEVELS = ['PP1', 'PP2', ...Array.from({ length: 12 }, (_, i) => `G${i + 1}`)];

export default function QuestionBankBrowser() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<Selection>(EMPTY);
  const mine = useMyClasses();
  const grade = picked.level ? teachingGradeName(teachingGrade(picked.level)) : '';
  const [topic, setTopic] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [title, setTitle] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [targetStream, setTargetStream] = useState('');
  const [assignmentKind, setAssignmentKind] = useState<'STANDARD' | 'KCSE_PAPER'>('STANDARD');
  const [rotationCount, setRotationCount] = useState(10);
  const [uniquePerStudent, setUniquePerStudent] = useState(false);
  const [poolSize, setPoolSize] = useState(30);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const filtersQuery = useQuery({
    queryKey: ['question-bank-filters'],
    queryFn: async () => ({
      subjects: await questionBankApi.subjects(),
      grades: await questionBankApi.grades(),
      topics: await questionBankApi.topics(),
    }),
  });

  // Older questions may name the subject differently, and a rotated set needs the bank's own name.
  const subject = picked.subject && (filtersQuery.data?.subjects.find((s) => subjectKey(s) === subjectKey(picked.subject)) ?? picked.subject);

  const browseQuery = useQuery({
    queryKey: ['question-bank-browse', subject, grade, topic, picked.strand, picked.subStrand],
    queryFn: () =>
      questionBankApi.browse({
        strand: picked.strand || undefined,
        subStrand: picked.subStrand || undefined,
        subject: subject || undefined,
        grade: grade || undefined,
        topic: topic || undefined,
        take: 100,
      }),
  });

  const select = useMutation({
    mutationFn: () =>
      questionBankApi.select({
        questionIds: Array.from(selected),
        title,
        targetClass: targetClass.trim() || undefined,
        targetStream: targetStream.trim() || undefined,
        kind: assignmentKind,
      }),
    onSuccess: () => {
      setNotice('Assignment created from the Question Bank.');
      setSelected(new Set());
      setTitle('');
      setTargetClass('');
      setTargetStream('');
      void queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
    onError: (err) => setError(apiErrorMessage(err, 'Could not create the assignment')),
  });

  const rotate = useMutation({
    mutationFn: () => questionBankApi.rotate({
      title,
      subject,
      grade,
      topic,
      questionCount: rotationCount,
      uniquePerStudent,
      poolSize: uniquePerStudent ? Math.max(poolSize, rotationCount + 1) : undefined,
      targetClass: targetClass.trim() || undefined,
      targetStream: targetStream.trim() || undefined,
      kind: assignmentKind,
    }),
    onSuccess: () => {
      setNotice(
        uniquePerStudent
          ? 'Assignment created with a balanced question variant for each learner.'
          : 'A least-used question set was created without a new AI generation call.',
      );
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['assignments'] });
    },
    onError: (err) => setError(apiErrorMessage(err, 'Could not create a rotated question set')),
  });

  const items = browseQuery.data?.items ?? [];

  function toggleSelected(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teacher tools"
        title="Question Bank"
        meta="Curated by Platform Admin. Select questions to build your own assignment."
      />

      {error ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-2xl border border-lime-200 bg-lime-50 px-4 py-3 text-sm font-medium text-[#33410a]">
          {notice}{' '}
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={() => navigate('/teacher')}
          >
            Back to dashboard
          </button>
        </div>
      ) : null}

      {browseQuery.error ? (
        <section className="rounded-[24px] border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-[#101820]">Question Bank unavailable</h2>
          <p className="mt-2 text-sm text-slate-600">
            {apiErrorMessage(browseQuery.error, 'The Question Bank has not been activated for your school yet. Ask your Platform Admin to activate it.')}
          </p>
        </section>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            <MetricCard label="Available questions" value={browseQuery.data?.total ?? '-'} />
            <MetricCard label="Selected" value={selected.size} />
          </section>

          <section className="rounded-[24px] border border-slate-200 bg-white p-6 space-y-3">
            <CurriculumPicker value={picked} onChange={(v) => { setPicked(v); setTopic(''); }} mine={mine} levels={LEVELS} depth="parts" waiting="This subject's strands are not approved yet. Filter by topic below." />
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                aria-label="Topic"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              >
                <option value="">All topics</option>
                {(filtersQuery.data?.topics ?? []).map((entry) => (
                  <option key={entry} value={entry}>{entry}</option>
                ))}
              </select>
            </div>
          </section>

          <section className="rounded-[24px] border border-slate-200 bg-white p-6">
            {browseQuery.isLoading ? (
              <p className="text-sm text-slate-500">Loading questions...</p>
            ) : items.length === 0 ? (
              <EmptyState title="No questions match these filters" />
            ) : (
              <div className="divide-y divide-slate-100">
                {items.map((item: QuestionBankItem) => (
                  <label key={item.id} className="flex gap-3 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(item.id)}
                      onChange={() => toggleSelected(item.id)}
                      className="mt-1 h-4 w-4 accent-[#101820]"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {item.subject} · {item.grade} · {item.topic} · {item.questionType}
                      </span>
                      <span className="mt-1 block text-sm font-medium text-[#101820]">{item.questionText}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-[24px] border border-slate-200 bg-white p-6 space-y-3">
            <h2 className="text-lg font-semibold text-[#101820]">Create assignment from selection</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Assignment title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm sm:col-span-2"
              />
              <input
                type="text"
                placeholder="Class (optional, e.g. Grade 7)"
                value={targetClass}
                onChange={(event) => setTargetClass(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Stream (optional, e.g. A)"
                value={targetStream}
                onChange={(event) => setTargetStream(event.target.value)}
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
              <select
                value={assignmentKind}
                onChange={(event) => setAssignmentKind(event.target.value as 'STANDARD' | 'KCSE_PAPER')}
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm sm:col-span-2"
              >
                <option value="STANDARD">Learning assignment</option>
                <option value="KCSE_PAPER">KCSE-style paper</option>
              </select>
              <button
                type="button"
                disabled={!title || selected.size === 0 || select.isPending}
                onClick={() => select.mutate()}
                className="min-h-11 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white disabled:opacity-40 sm:col-span-2 sm:justify-self-end"
              >
                {select.isPending ? 'Creating...' : `Create from ${selected.size || ''} question(s)`}
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-[24px] border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-[#101820]">Create rotated set</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="number"
                min={1}
                max={100}
                value={rotationCount}
                onChange={(event) => setRotationCount(Number(event.target.value))}
                aria-label="Number of questions"
                className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
              />
              {uniquePerStudent ? (
                <input
                  type="number"
                  min={rotationCount + 1}
                  max={300}
                  value={poolSize}
                  onChange={(event) => setPoolSize(Number(event.target.value))}
                  aria-label="Question pool size"
                  className="min-h-11 rounded-xl border border-slate-200 px-3 text-sm"
                />
              ) : <div />}
              <label className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={uniquePerStudent}
                  onChange={(event) => setUniquePerStudent(event.target.checked)}
                  className="h-4 w-4 accent-[#101820]"
                />
                Give each learner a balanced question variant
              </label>
              <button
                type="button"
                disabled={!title || !subject || !grade || !topic || rotate.isPending}
                onClick={() => rotate.mutate()}
                className="min-h-11 rounded-xl bg-[#B5E61D] px-5 text-sm font-semibold text-[#101820] disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 sm:justify-self-end"
              >
                {rotate.isPending ? 'Creating...' : 'Use least-used questions'}
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
