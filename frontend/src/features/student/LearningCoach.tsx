import { LearningOutcomes } from "../trainee/LearningOutcomes";
import { PublishedDocuments } from "../trainee/PublishedDocuments";
import { LearningRecovery } from "./LearningRecovery";
import { PageHeader } from "../../components/ui/Saas";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Lightbulb,
  Upload,
  Volume2,
  BrainCircuit,
  Pause,
  Play,
  TimerReset,
  X,
  Target,
  BookOpen,
} from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import {
  learningCoachApi,
  type LearningCoachReportCard,
  type LearningSession,
} from "../../api/learning-coach.api";
import { ReportCardPreview, type ReportScore } from "./ReportCardPreview";
import { GuidedLessonPage } from "./learning/GuidedLesson";
import { useAuthStore } from "../../store/auth.store";
import { isCbcGrade } from "../../utils/gradeTier";
import { timetableApi } from "../../api/timetable.api";
import { useNavigate, useSearchParams } from "react-router-dom";

const REPORT_SUBJECTS = [
  "English",
  "Kiswahili",
  "Mathematics",
  "Integrated Science",
  "Biology",
  "Chemistry",
  "Physics",
  "Computer Studies",
  "Community Service Learning",
  "Social Studies",
  "Religious Education",
  "Christian Religious Education",
  "Islamic Religious Education",
  "Agriculture",
  "Business Studies",
  "Geography",
  "History",
  "Home Science",
  "Pre-Technical Studies",
  "Life Skills",
  "Art and Craft",
  "Music",
  "French",
  "German",
] as const;

function normaliseReportText(value: string) {
  return value.toUpperCase().replace(/[^A-Z]/g, "");
}

function editDistance(left: string, right: string) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let previous = row[0];
    row[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const current = row[rightIndex];
      row[rightIndex] = Math.min(
        row[rightIndex] + 1,
        row[rightIndex - 1] + 1,
        previous + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[right.length];
}

// Report photos frequently turn characters such as I/l or swap two letters.
// Only map text to an approved learning area; never use headers, phone numbers,
// or free-form OCR text as a subject.
function resolveReportSubject(line: string) {
  const candidate = normaliseReportText(line);
  if (candidate.length < 4) return null;

  let best: { subject: string; distance: number } | null = null;
  for (const subject of REPORT_SUBJECTS) {
    const expected = normaliseReportText(subject);
    const distance = editDistance(candidate, expected);
    const isPrefix =
      candidate.startsWith(
        expected.slice(0, Math.max(5, expected.length - 4)),
      ) ||
      expected.startsWith(
        candidate.slice(0, Math.max(5, candidate.length - 4)),
      );
    if (
      (isPrefix ||
        distance <= Math.max(2, Math.floor(expected.length * 0.2))) &&
      (!best || distance < best.distance)
    ) {
      best = { subject, distance };
    }
  }
  return best?.subject ?? null;
}

async function cropReportTable(
  file: File,
  crop: { left: number; top: number; width: number; height: number },
) {
  const image = await createImageBitmap(file);
  try {
    const sourceWidth = Math.max(1, Math.round(image.width * crop.width));
    const sourceHeight = Math.max(1, Math.round(image.height * crop.height));
    const canvas = document.createElement("canvas");
    // Enlarging a small table region gives OCR a much clearer character edge.
    canvas.width = Math.min(2400, Math.max(640, sourceWidth * 5));
    canvas.height = Math.min(1800, Math.max(420, sourceHeight * 5));
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Your browser could not prepare the report image.");
    context.filter = "grayscale(1) contrast(1.45)";
    context.drawImage(
      image,
      Math.round(image.width * crop.left),
      Math.round(image.height * crop.top),
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("Could not read the report image.")),
        "image/png",
      ),
    );
  } finally {
    image.close();
  }
}

function parseTableScores(
  subjectText: string,
  scoreText: string,
): ReportScore[] {
  const subjects = subjectText
    .split(/\r?\n/)
    .map(resolveReportSubject)
    .filter((subject): subject is string => Boolean(subject))
    .filter((subject, index, all) => all.indexOf(subject) === index);
  const percentages = [...scoreText.matchAll(/\b(\d{1,3})\s*%/g)]
    .map((match) => Number(match[1]))
    .filter((score) => score >= 0 && score <= 100);

  return subjects
    .map((subject, index) => ({ subject, percentage: percentages[index] }))
    .filter((score): score is ReportScore => Number.isFinite(score.percentage));
}

async function readReportImage(file: File): Promise<ReportScore[]> {
  const tesseract = await import("tesseract.js");
  // These percentages cover the assessment table on the common Kenyan report
  // card layout. Reading separate columns prevents marks, rubrics and remarks
  // from being mixed into subject names.
  const [subjectsImage, scoresImage] = await Promise.all([
    cropReportTable(file, { left: 0, top: 0.4, width: 0.31, height: 0.17 }),
    cropReportTable(file, {
      left: 0.285,
      top: 0.425,
      width: 0.14,
      height: 0.13,
    }),
  ]);
  const [subjectsResult, scoresResult] = await Promise.all([
    tesseract.default.recognize(subjectsImage, "eng"),
    tesseract.default.recognize(scoresImage, "eng"),
  ]);
  return parseTableScores(subjectsResult.data.text, scoresResult.data.text);
}

function ReportCardPanel({
  initialReport,
  onAnalyzed,
}: {
  initialReport?: LearningCoachReportCard;
  onAnalyzed?: () => void;
}) {
  const client = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [activeReport, setActiveReport] =
    useState<LearningCoachReportCard | null>(initialReport ?? null);
  const [dismissedReportIds, setDismissedReportIds] = useState<Set<number>>(
    () => new Set(),
  );
  const [scores, setScores] = useState<ReportScore[]>(
    () => initialReport?.extractedScores ?? [],
  );
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const reports = useQuery({
    queryKey: ["learning-coach-report-cards"],
    queryFn: learningCoachApi.reportCards,
  });
  const upload = useMutation({
    mutationFn: learningCoachApi.uploadReportCard,
    onSuccess: async (report, file) => {
      client.setQueryData<LearningCoachReportCard[]>(
        ["learning-coach-report-cards"],
        (current = []) => [
          report,
          ...current.filter((item) => item.id !== report.id),
        ],
      );
      void client.invalidateQueries({
        queryKey: ["learning-coach-report-cards"],
      });
      const initialScores = report.extractedScores?.length
        ? report.extractedScores
        : [];
      setActiveReport(report);
      setScores(
        initialScores.length
          ? initialScores
          : [{ subject: "", percentage: Number.NaN }],
      );
      setLocalPreviewUrl(
        file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      );

      // Browser OCR is a privacy-preserving fallback for image reports when
      // server OCR is unavailable. It never uploads image bytes to an AI API.
      if (!initialScores.length && file.type.startsWith("image/")) {
        setIsReadingImage(true);
        try {
          const detected = await readReportImage(file);
          if (!detected.length) return;
          const enriched = { ...report, extractedScores: detected };
          client.setQueryData<LearningCoachReportCard[]>(
            ["learning-coach-report-cards"],
            (current = []) =>
              current.map((item) => (item.id === report.id ? enriched : item)),
          );
          setActiveReport(enriched);
          setScores(detected);
        } finally {
          setIsReadingImage(false);
        }
      }
    },
  });
  const confirm = useMutation({
    mutationFn: () =>
      learningCoachApi.confirmReportCard(
        activeReport!.id,
        scores.filter(
          (score) =>
            score.subject.trim() &&
            Number.isFinite(score.percentage) &&
            score.percentage >= 0 &&
            score.percentage <= 100,
        ),
      ),
    onSuccess: (data) => {
      if (activeReport) {
        const analyzed = {
          ...activeReport,
          status: "ANALYZED" as const,
          extractedScores: scores.filter(
            (score) =>
              score.subject.trim() &&
              Number.isFinite(score.percentage) &&
              score.percentage >= 0 &&
              score.percentage <= 100,
          ),
          diagnosis: data.diagnosis,
        };
        client.setQueryData<LearningCoachReportCard[]>(
          ["learning-coach-report-cards"],
          (current = []) =>
            current.map((report) =>
              report.id === analyzed.id ? analyzed : report,
            ),
        );
      }
      void client.invalidateQueries({
        queryKey: ["learning-coach-report-cards"],
      });
      void client.invalidateQueries({ queryKey: ["learning-coach-catalog"] });
      setActiveReport(null);
      setLocalPreviewUrl(null);
      onAnalyzed?.();
    },
  });
  const preview = useQuery({
    queryKey: ["learning-coach-report-preview", activeReport?.id],
    queryFn: () => learningCoachApi.reportCardPreview(activeReport!.id),
    enabled: Boolean(activeReport?.id) && !localPreviewUrl,
    staleTime: 4 * 60 * 1000,
  });
  const selected = activeReport;
  const selectReport = (report: LearningCoachReportCard) => {
    setActiveReport(report);
    setScores(
      report.extractedScores?.length
        ? report.extractedScores
        : [{ subject: "", percentage: Number.NaN }],
    );
  };

  // A learner should never have to hunt for a report they have just uploaded.
  // On a refresh, resume the newest unconfirmed report at its score table.
  useEffect(() => {
    if (activeReport) return;
    const pending = (reports.data ?? []).find(
      (report) =>
        report.status !== "ANALYZED" && !dismissedReportIds.has(report.id),
    );
    if (pending) selectReport(pending);
  }, [activeReport, dismissedReportIds, reports.data]);

  useEffect(() => {
    if (!upload.isPending && !isReadingImage && !confirm.isPending) {
      setProgress(0);
      return;
    }
    setProgress(12);
    const steps = [28, 47, 69, 84, 96];
    let index = 0;
    const timer = window.setInterval(() => {
      setProgress(steps[index] ?? 96);
      index += 1;
    }, 650);
    return () => window.clearInterval(timer);
  }, [upload.isPending, isReadingImage, confirm.isPending]);

  useEffect(
    () => () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    },
    [localPreviewUrl],
  );

  const reportHistory = (reports.data ?? [])
    .filter((report) => report.id !== selected?.id)
    .filter(
      (report, index, all) =>
        all.findIndex(
          (candidate) =>
            candidate.fileName === report.fileName &&
            candidate.status === report.status,
        ) === index,
    )
    .slice(0, 3);
  const processing = upload.isPending || isReadingImage || confirm.isPending;
  const chooseFile = () => fileInput.current?.click();
  const discardActiveReport = () => {
    setDismissedReportIds((ids) => new Set(ids).add(activeReport?.id ?? -1));
    setActiveReport(null);
    setScores([]);
    setLocalPreviewUrl(null);
  };
  return (
    <>
      <input
        ref={fileInput}
        className="sr-only"
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        disabled={processing}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) upload.mutate(file);
          event.currentTarget.value = "";
        }}
      />
      {processing ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#0b1727]/80 p-5 backdrop-blur-sm">
          <section className="w-full max-w-md rounded-[28px] border border-white/10 bg-[#101f38] p-7 text-center text-white shadow-2xl">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-lime-300 text-[#101f38]">
              <BrainCircuit className="h-7 w-7 animate-pulse" />
            </span>
            <h2 className="mt-5 text-2xl font-semibold">
              {confirm.isPending
                ? "Analyzing your strengths and weaknesses…"
                : "Reading your report card…"}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              {confirm.isPending
                ? "Creating your color-coded focus profile and study actions."
                : "Extracting subjects, scores, and KCBE grades…"}
            </p>
            <div className="mt-6 h-2 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-lime-300 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-3 text-xs font-semibold text-lime-200">
              {confirm.isPending
                ? "Generating your personalized learning plan…"
                : `${progress}% complete`}
            </p>
          </section>
        </div>
      ) : null}
      {!selected ? (
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#607D00]">
                Learning profile
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[#101820]">
                Turn results into a practical study plan
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Upload a report card, confirm the subject scores, then receive a
                private focus plan using retrieval practice, worked examples and
                spaced review.
              </p>
            </div>
            <button
              type="button"
              onClick={chooseFile}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#101820] px-4 text-sm font-semibold text-[#101820] hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Upload report
            </button>
          </div>
          {upload.isError ? (
            <p className="mt-3 text-sm text-red-700">
              {apiErrorMessage(
                upload.error,
                "The report card could not be uploaded.",
              )}
            </p>
          ) : null}
          {reportHistory.length ? (
            <div className="mt-5 space-y-3">
              {reportHistory.map((report) => (
                <article
                  key={report.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-semibold text-[#101820]">
                      {report.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        selectReport(report);
                      }}
                      className="shrink-0 text-sm font-semibold text-[#466000]"
                    >
                      {report.status === "ANALYZED"
                        ? "View plan"
                        : "Confirm scores"}
                    </button>
                  </div>
                  {report.diagnosis?.message ? (
                    <p className="mt-2 text-sm leading-5 text-slate-600">
                      {report.diagnosis.message}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      {report.status === "NEEDS_MANUAL_ENTRY"
                        ? "Add your subject scores to build your plan."
                        : "Scores ready for confirmation."}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
      {selected ? (
        <>
          <ReportCardPreview
            fileName={selected.fileName}
            previewUrl={localPreviewUrl ?? preview.data}
            scores={scores}
            onChange={setScores}
            onReupload={() => {
              discardActiveReport();
              window.setTimeout(chooseFile, 50);
            }}
            onConfirm={() => confirm.mutate()}
            confirming={confirm.isPending}
          />
          {preview.isError ? (
            <p className="text-sm text-slate-500">
              The report preview is unavailable, but you can still review and
              correct the extracted scores.
            </p>
          ) : null}
          {confirm.isError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {apiErrorMessage(
                confirm.error,
                "Your learning plan could not be created.",
              )}
            </p>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function reportLevel(percentage: number) {
  if (percentage >= 70) return "EE · Strength";
  if (percentage >= 40) return "ME · Developing";
  return "BE · Priority";
}

function CoachLessonLaunchpad({
  topics,
  onOpen,
}: {
  topics: Array<{ subject: string; topic: string; priority: boolean }>;
  onOpen: (subject: string, topic: string) => void;
}) {
  const ordered = [...topics].sort(
    (a, b) => Number(b.priority) - Number(a.priority),
  );
  const featured = [
    ...new Map(
      ordered.map((item) => [
        item.subject,
        ordered.find((t) => t.subject === item.subject)!,
      ]),
    ).values(),
  ].slice(0, 3);
  if (!featured.length) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#607D00]">
            Guided recovery
          </p>
          <h2 className="mt-1 text-xl font-semibold text-[#101820]">
            Your next learning steps
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Start with one short explanation before you practise questions.
          </p>
        </div>
        <span className="rounded-full bg-[#eef9cf] px-3 py-1.5 text-xs font-bold text-[#365100]">
          Voice-guided lessons
        </span>
      </div>
      <div className="grid divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {featured.map((item) => (
          <button
            type="button"
            key={`${item.subject}-${item.topic}`}
            onClick={() => onOpen(item.subject, item.topic)}
            className="group min-h-40 p-5 text-left transition hover:bg-slate-50"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#101820] text-lime-300">
                <BookOpen className="h-5 w-5" />
              </span>
              {item.priority ? (
                <span className="rounded-full bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700">
                  Priority
                </span>
              ) : null}
            </div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[.14em] text-slate-500">
              {item.subject}
            </p>
            <p className="mt-1 font-semibold text-[#101820]">{item.topic}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#466000]">
              Start lesson{" "}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function FocusTimer({
  subject,
  topic,
  onClose,
}: {
  subject: string;
  topic: string;
  onClose: () => void;
}) {
  const [seconds, setSeconds] = useState(15 * 60);
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running || seconds <= 0) return;
    const timer = window.setInterval(
      () => setSeconds((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [running, seconds]);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  return (
    <aside className="sticky bottom-3 z-20 rounded-2xl border border-[#293944] bg-[#101820] p-4 text-white shadow-[0_18px_44px_rgba(16,24,32,.28)] sm:flex sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#b5e719] text-[#101820]">
          <Target className="h-5 w-5" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[.13em] text-lime-200">
            Focus session
          </p>
          <p className="text-sm font-semibold">
            {subject}: {topic}
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2 sm:mt-0">
        <span className="mr-auto font-mono text-2xl font-semibold tabular-nums">
          {minutes}:{remainder}
        </span>
        <button
          type="button"
          onClick={() => setRunning((value) => !value)}
          className="grid h-10 w-10 place-items-center rounded-lg bg-white text-[#101820]"
          aria-label={running ? "Pause timer" : "Resume timer"}
        >
          {running ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setSeconds(15 * 60);
            setRunning(false);
          }}
          className="grid h-10 w-10 place-items-center rounded-lg border border-white/20"
          aria-label="Reset timer"
        >
          <TimerReset className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="grid h-10 w-10 place-items-center rounded-lg border border-white/20"
          aria-label="Close timer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

function SessionPlayer({
  data,
  onClose,
}: {
  data: LearningSession;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [stage, setStage] = useState<"LESSON" | "PRACTICE">("LESSON");
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Awaited<
    ReturnType<typeof learningCoachApi.answer>
  > | null>(null);
  const question = data.questions[index];
  const submit = useMutation({
    mutationFn: () =>
      learningCoachApi.answer(data.session.id, {
        questionId: question.id,
        answer,
      }),
    onSuccess: (result) => {
      setFeedback(result);
      if (result.completed) {
        void client.invalidateQueries({ queryKey: ["learning-coach-plans"] });
        void client.invalidateQueries({ queryKey: ["learning-recovery"] });
        void client.invalidateQueries({ queryKey: ["learning-engagement"] });
      }
    },
  });
  const next = () => {
    if (feedback?.completed) {
      onClose();
      return;
    }
    setIndex((current) => current + 1);
    setAnswer("");
    setFeedback(null);
  };
  const options = Array.isArray(question.options) ? question.options : [];
  const speakLesson = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(
      new SpeechSynthesisUtterance(
        `${data.lesson.objective}. Worked example. ${data.lesson.workedExample}. Model answer. ${data.lesson.modelAnswer}. ${data.lesson.explanation}`,
      ),
    );
  };
  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#101820]"
      >
        <ChevronLeft className="h-4 w-4" /> Back to topics
      </button>
      <header className="rounded-2xl bg-[#101820] p-5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
              {data.plan.subject} ·{" "}
              {data.session.mode === "DIAGNOSTIC"
                ? "Diagnostic check-in"
                : "Mastery practice"}
            </p>
            <h1 className="mt-2 text-2xl font-semibold">{data.plan.topic}</h1>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-medium">
            {stage === "LESSON"
              ? "1 of 4"
              : `2 of 4 · ${index + 1}/${data.session.total}`}
          </span>
        </div>
        <div className="mt-5 grid grid-cols-4 gap-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
          <span className="rounded-md bg-white/15 py-1 text-white">Learn</span>
          <span
            className={
              stage === "PRACTICE"
                ? "rounded-md bg-white/15 py-1 text-white"
                : "py-1"
            }
          >
            Practice
          </span>
          <span className="py-1">Recall</span>
          <span className="py-1">Review</span>
        </div>
      </header>
      {stage === "LESSON" ? (
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#607D00]">
                Step 1 · Learn with an example
              </p>
              <h2 className="mt-2 text-xl font-semibold text-[#101820]">
                Understand the idea before testing it.
              </h2>
            </div>
            <button
              type="button"
              onClick={speakLesson}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-[#101820] hover:bg-slate-50"
            >
              <Volume2 className="h-4 w-4" /> Listen
            </button>
          </div>
          <p className="mt-4 rounded-xl bg-lime-50 p-4 text-sm leading-6 text-[#375000]">
            {data.lesson.objective}
          </p>
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
              Worked example
            </p>
            <p className="mt-3 text-base font-semibold leading-7 text-[#101820]">
              {data.lesson.workedExample}
            </p>
            {data.lesson.diagramUrl ? (
              <img
                src={data.lesson.diagramUrl}
                alt={data.lesson.diagramAlt ?? ""}
                className="mt-4 max-h-72 w-full rounded-xl object-contain"
              />
            ) : null}
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">
                Model answer
              </p>
              <p className="mt-2 text-sm font-medium leading-6 text-slate-800">
                {data.lesson.modelAnswer}
              </p>
            </div>
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                Why this works
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                {data.lesson.explanation}
              </p>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-sky-200 bg-sky-50 p-4">
            <p className="text-sm leading-6 text-sky-950">
              <strong>Say it back:</strong> {data.lesson.reflectionPrompt}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStage("PRACTICE")}
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white"
          >
            I understand the example <ArrowRight className="h-4 w-4" />
          </button>
        </article>
      ) : (
        <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">
            Step 2 · Question {index + 1} of {data.session.total} · Try before
            using notes
          </p>
          <h2 className="mt-3 text-lg font-semibold leading-8 text-[#101820] sm:text-xl">
            {question.questionText}
          </h2>
          {question.diagramUrl ? (
            <img
              src={question.diagramUrl}
              alt={question.diagramAlt ?? ""}
              className="mt-5 max-h-80 w-full rounded-xl object-contain"
            />
          ) : null}
          {options.length ? (
            <div className="mt-6 grid gap-3">
              {options.map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setAnswer(option)}
                  className={`min-h-12 rounded-xl border px-4 text-left text-sm font-medium transition ${answer === option ? "border-slate-500 bg-slate-100 text-[#101820]" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          ) : (
            <textarea
              value={answer}
              disabled={Boolean(feedback)}
              onChange={(event) => setAnswer(event.target.value)}
              className="mt-6 min-h-28 w-full rounded-xl border border-slate-300 p-4 text-base text-[#101820] outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-100"
              placeholder="Write your answer here"
            />
          )}
          {question.hint && !feedback ? (
            <p className="mt-4 flex gap-2 text-sm leading-6 text-slate-500">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#739400]" />{" "}
              {question.hint}
            </p>
          ) : null}
          {feedback ? (
            <div
              className={`mt-6 rounded-xl border p-4 ${feedback.isCorrect ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}
            >
              <p className="inline-flex items-center gap-2 font-semibold text-[#101820]">
                {feedback.isCorrect ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <Lightbulb className="h-5 w-5 text-amber-600" />
                )}
                {feedback.isCorrect
                  ? "Correct. Strengthen the explanation."
                  : "A useful correction."}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                {feedback.feedback}
              </p>
              {feedback.completed && feedback.score !== undefined ? (
                <p className="mt-3 font-semibold text-[#101820]">
                  Today’s check-in: {feedback.score}%. Your personalised next
                  step is ready.
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={!answer.trim() || submit.isPending || Boolean(feedback)}
              onClick={() => submit.mutate()}
              className="min-h-12 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submit.isPending ? "Checking..." : "Check my answer"}
            </button>
            {feedback ? (
              <button
                type="button"
                onClick={next}
                className="min-h-12 rounded-xl bg-[#101820] px-5 text-sm font-semibold text-white"
              >
                {feedback.completed ? "View my plan" : "Next question"}
              </button>
            ) : null}
          </div>
          {submit.isError ? (
            <p className="mt-3 text-sm text-red-700">
              {apiErrorMessage(
                submit.error,
                "Your answer could not be checked.",
              )}
            </p>
          ) : null}
        </article>
      )}
    </section>
  );
}

export function LearningCoachPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [focusParams, setFocusParams] = useSearchParams();
  const requestedFocus = focusParams.get("focus");
  const requestedTopic = focusParams.get("topic");
  const [session, setSession] = useState<LearningSession | null>(null);
  const [reviewReport, setReviewReport] = useState(false);
  const [focusTimer, setFocusTimer] = useState<{
    subject: string;
    topic: string;
  } | null>(null);
  const [guidedLesson, setGuidedLesson] = useState<{
    subject: string;
    topic: string;
  } | null>(() =>
    focusParams.get("lesson") === "1" && requestedFocus && requestedTopic
      ? { subject: requestedFocus, topic: requestedTopic }
      : null,
  );
  const catalog = useQuery({
    queryKey: ["learning-coach-catalog"],
    queryFn: learningCoachApi.catalog,
  });
  const plans = useQuery({
    queryKey: ["learning-coach-plans"],
    queryFn: learningCoachApi.plans,
  });
  const reports = useQuery({
    queryKey: ["learning-coach-report-cards"],
    queryFn: learningCoachApi.reportCards,
  });
  const lessonTopics = useQuery({
    queryKey: ["learning-coach-guided-topics", user?.id],
    queryFn: () => learningCoachApi.lessonTopics(),
    staleTime: 60000,
  });
  const start = useMutation({
    mutationFn: (input: {
      subject: string;
      topic: string;
      mode: "DIAGNOSTIC" | "PRACTICE";
    }) => learningCoachApi.start(input),
    onSuccess: setSession,
  });
  const generatePlan = useMutation({
    mutationFn: () => timetableApi.generate(true),
    onSuccess: () => navigate("/student/study-hub/timetable"),
  });
  if (guidedLesson)
    return (
      <GuidedLessonPage
        subject={guidedLesson.subject}
        topic={guidedLesson.topic}
        onBack={() => {
          setGuidedLesson(null);
          if (focusParams.has("lesson")) {
            const p = new URLSearchParams(focusParams);
            p.delete("lesson");
            setFocusParams(p, { replace: true });
          }
        }}
        onPractice={
          catalog.data?.some(
            (t) =>
              t.subject.toLowerCase() === guidedLesson.subject.toLowerCase() &&
              t.topic.toLowerCase() === guidedLesson.topic.toLowerCase(),
          )
            ? async () => {
                await start.mutateAsync({ ...guidedLesson, mode: "PRACTICE" });
                setGuidedLesson(null);
              }
            : undefined
        }
      />
    );
  if (!isCbcGrade(user?.grade))
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-6 text-amber-950">
        <PageHeader title="Learning Coach" />
        <p className="mt-4">
          Learning Coach is designed for CBC learners from PP1 to Grade 12.
        </p>
      </div>
    );
  if (session)
    return <SessionPlayer data={session} onClose={() => setSession(null)} />;
  if (catalog.isLoading || plans.isLoading || reports.isLoading)
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  const report = reports.data?.find((item) => item.status === "ANALYZED");
  const profile = report?.diagnosis?.colorCodes ?? [];
  const launchpadTopics = lessonTopics.data ?? [];
  const launchpad = (
    <>
      {lessonTopics.isPending ? (
        <p role="status" className="text-sm text-slate-500">
          Finding your next guided lesson…
        </p>
      ) : lessonTopics.isError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p>
            Guided lessons could not load. Your other recovery resources are
            still available.
          </p>
          <button
            type="button"
            onClick={() => void lessonTopics.refetch()}
            className="mt-2 min-h-11 font-semibold underline"
          >
            Retry guided lessons
          </button>
        </div>
      ) : (
        <CoachLessonLaunchpad
          topics={launchpadTopics}
          onOpen={(subject, topic) => setGuidedLesson({ subject, topic })}
        />
      )}
    </>
  );
  if (!report || reviewReport)
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader title="Learning Coach" />
        {launchpad}
        <LearningRecovery
          onSession={setSession}
          onLesson={(subject, topic) => setGuidedLesson({ subject, topic })}
        />
        {report ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-lime-200 bg-lime-50 p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#607D00]">
                Report check
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[#101820]">
                Correct your results before continuing
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Review each subject and score. Your updated confirmation
                replaces the earlier diagnosis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewReport(false)}
              className="min-h-10 rounded-xl border border-[#101820] bg-white px-4 text-sm font-bold text-[#101820]"
            >
              Back to Coach
            </button>
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-lime-300 bg-lime-50 p-8 text-center">
            <BrainCircuit className="mx-auto h-10 w-10 text-[#607D00]" />
            <h2 className="mt-4 text-2xl font-semibold text-[#101820]">
              Unlock your personalized Learning Coach
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-600">
              Upload a report card, confirm the scores, then receive a private
              study plan built around your real results.
            </p>
          </div>
        )}
        <ReportCardPanel
          initialReport={reviewReport ? report : undefined}
          onAnalyzed={() => setReviewReport(false)}
        />
      </div>
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16 sm:space-y-8">
      <PageHeader
        title="Learning Coach"
        actions={
          <button
            type="button"
            onClick={() => setReviewReport(true)}
            className="min-h-10 text-sm font-semibold text-slate-600 hover:text-[#101820]"
          >
            Review results
          </button>
        }
      />

      {requestedFocus && requestedTopic ? (
        <button
          type="button"
          onClick={() =>
            start.mutate({
              subject: requestedFocus,
              topic: requestedTopic,
              mode: "PRACTICE",
            })
          }
          disabled={start.isPending}
          className="min-h-11 rounded-xl bg-[#143e32] px-5 py-3 text-sm font-semibold text-white"
        >
          Practise {requestedFocus} · {requestedTopic}
        </button>
      ) : null}
      {launchpad}
      <LearningRecovery
        onSession={setSession}
        onLesson={(subject, topic) => setGuidedLesson({ subject, topic })}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <details
          className="group rounded-2xl border border-slate-200 bg-white"
          open={false}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 sm:px-7">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.15em] text-slate-500">
                Confirmed report
              </p>
              <h2 className="mt-1 font-semibold text-[#101820]">
                See all subject results
              </h2>
            </div>
            <ChevronLeft className="h-5 w-5 -rotate-90 text-slate-400 transition group-open:rotate-90" />
          </summary>
          <div className="border-t border-slate-100 px-5 py-4 sm:px-7">
            <div className="grid gap-2 sm:grid-cols-2">
              {profile.map((item) => (
                <div
                  key={item.subject}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-3"
                >
                  <span className="text-sm font-medium text-slate-700">
                    {item.subject}
                  </span>
                  <span
                    className={
                      item.color === "RED"
                        ? "font-bold text-rose-700"
                        : item.color === "GREEN"
                          ? "font-bold text-emerald-700"
                          : "font-bold text-amber-700"
                    }
                  >
                    {item.percentage}% · {reportLevel(item.percentage)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </details>
        <section className="rounded-2xl bg-[#e9f8b9] p-5 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[.15em] text-[#607D00]">
            Weekly rhythm
          </p>
          <h2 className="mt-2 text-lg font-semibold text-[#101820]">
            Put this plan on your timetable
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">
            Your weak subjects receive more practice time, with recall and
            review built in.
          </p>
          <button
            type="button"
            disabled={generatePlan.isPending}
            onClick={() => generatePlan.mutate()}
            className="mt-5 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-[#101820] disabled:opacity-60"
          >
            {generatePlan.isPending ? "Preparing..." : "Update timetable"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      </div>
      {focusTimer ? (
        <FocusTimer {...focusTimer} onClose={() => setFocusTimer(null)} />
      ) : null}
      {start.isError ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {apiErrorMessage(
            start.error,
            "Learning Coach could not start this topic.",
          )}
        </p>
      ) : null}
      <LearningOutcomes />
      <PublishedDocuments component="learner.coach" />
    </div>
  );
}
