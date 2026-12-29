import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Captions, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Pause, Play, Printer, RotateCcw } from "lucide-react";
import { printRecallSheet } from "../recall-print";
import { CellStage, type CellPart } from "./CellStage";
import { CellWorksheet } from "./CellWorksheet";
import { CELL_QUESTIONS, CELL_SCENES, CELL_SECONDS, clock, lineAt, PART_NOTES, STOP_AFTER, STOP_ANSWER } from "./lesson-data";
import "./lessons.css";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-40";
const outline = `${button} border border-slate-300 bg-white text-slate-900`;
const dark = `${button} bg-[#101820] text-white`;
const before = (scene: number) => CELL_SCENES.slice(0, scene).reduce((sum, row) => sum + row.length, 0);

export function AnimatedLessons() {
  const [params, setParams] = useSearchParams();
  const open = (lesson: string | null) => {
    const next = new URLSearchParams(params);
    if (lesson) next.set("lesson", lesson);
    else next.delete("lesson");
    setParams(next);
    window.scrollTo({ top: 0 });
  };
  if (params.get("lesson") === "the-cell") return <CellLesson onBack={() => open(null)} />;
  return (
    <section aria-label="Animated lessons" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <button type="button" onClick={() => open("the-cell")} className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-slate-400">
        <span aria-hidden="true" className="cell-paused block"><CellStage scene="plant" line={0} label="" /></span>
        <span className="block border-t border-slate-200 p-4">
          <span className="block text-sm text-slate-600">Integrated Science</span>
          <span className="mt-0.5 block text-lg font-semibold text-[#101820]">The cell</span>
          <span className="mt-2 flex items-center gap-1.5 text-sm text-slate-600"><Clock3 size={15} />{Math.round(CELL_SECONDS / 60)} minutes, with a voice</span>
        </span>
      </button>
    </section>
  );
}

function CellLesson({ onBack }: { onBack: () => void }) {
  const audio = useRef<HTMLAudioElement>(null), startAt = useRef(0);
  const [index, setIndex] = useState(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [asking, setAsking] = useState(false);
  const [picked, setPicked] = useState<CellPart | null>(null);
  const [finished, setFinished] = useState(false);
  const [problem, setProblem] = useState(false);
  const scene = CELL_SCENES[index], line = lineAt(scene, time), last = index === CELL_SCENES.length - 1;

  const play = () => {
    const player = audio.current;
    if (!player) return;
    setProblem(false);
    setFinished(false);
    if (player.error) player.load();
    void player.play().catch((error: unknown) => {
      // A newer tap can interrupt this one. Only a real failure is worth telling the learner about.
      if ((error as { name?: string })?.name === "AbortError") return;
      setPlaying(false);
      setProblem(true);
    });
  };
  const go = (next: number, seconds = 0, start = Boolean(audio.current && !audio.current.paused)) => {
    const player = audio.current;
    setAsking(false);
    setPicked(null);
    setFinished(false);
    setTime(seconds);
    // Changing the sound file can drop the browser's own pause event, so say here whether it is playing.
    setPlaying(start);
    if (!player) return;
    if (next === index && !player.error && player.readyState > 0) player.currentTime = seconds;
    else {
      startAt.current = seconds;
      setIndex(next);
      player.src = CELL_SCENES[next].audio;
      player.load();
    }
    if (start) play();
  };
  /** Moves to a second of the whole lesson. */
  const seek = (seconds: number) => {
    let next = CELL_SCENES.length - 1;
    while (next > 0 && before(next) > seconds) next -= 1;
    go(next, Math.min(seconds - before(next), CELL_SCENES[next].length - 0.1));
  };
  const ended = () => {
    if (scene.id === STOP_AFTER) { setPlaying(false); setAsking(true); }
    else if (last) { setPlaying(false); setFinished(true); }
    else go(index + 1, 0, true);
  };
  // Fetch the next part early so the voice does not stop between parts on a slow connection.
  useEffect(() => {
    if (!playing || last) return;
    const next = new Audio();
    next.preload = "auto";
    next.src = CELL_SCENES[index + 1].audio;
  }, [playing, index, last]);
  // The initial source is set here, not in JSX, so moving between parts never loads a file twice.
  useEffect(() => {
    const player = audio.current;
    if (player) player.src = CELL_SCENES[0].audio;
    return () => player?.pause();
  }, []);

  const pick = (part: CellPart) => setPicked(part);
  const found = picked === STOP_ANSWER;
  return (
    <article className="space-y-6">
      <button type="button" onClick={onBack} className={outline}><ArrowLeft size={16} />All lessons</button>
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-[#101820]">The cell</h2>
        <p className="mt-1 text-sm text-slate-600">Integrated Science, Grade 8. Covers sub-strand 2.1, The Cell.</p>
      </header>
      <audio ref={audio} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={ended}
        onLoadedMetadata={(event) => { if (startAt.current) { event.currentTarget.currentTime = startAt.current; startAt.current = 0; } }}
        onTimeUpdate={(event) => { if (!startAt.current) setTime(event.currentTarget.currentTime); }} onError={() => { setPlaying(false); setProblem(true); }} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Lesson player" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className={`relative ${playing || asking ? "" : "cell-paused"}`}>
            <CellStage key={scene.id} scene={scene.id} line={asking ? 0 : line} onPick={asking && !found ? pick : undefined} label={asking ? "A plant cell. Choose a part." : `${scene.title}. ${scene.lines[line].text}`} />
            {!playing && !asking && !finished && index === 0 && time === 0 ? (
              <button type="button" onClick={play} aria-label="Play the lesson" className="absolute inset-0 grid w-full place-items-center bg-[#101820]/10"><span className="grid h-20 w-20 place-items-center rounded-full bg-[#101820] text-white shadow-lg"><Play size={34} fill="currentColor" className="ml-1" /></span></button>
            ) : null}
          </div>
          {asking ? (
            <div className="border-t border-slate-200 p-4 sm:p-5">
              <p className="text-lg font-semibold text-[#101820]">Tap the part that controls the activities of the cell.</p>
              <p role="status" className={`mt-1 min-h-6 text-sm font-semibold ${found ? "text-emerald-800" : "text-red-800"}`}>{picked ? `${PART_NOTES[picked]}${found ? "" : " Try again."}` : ""}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => go(index + 1, 0, true)} className={found ? dark : outline}>{found ? "Continue" : "Skip"}</button>
                <button type="button" onClick={() => go(index, 0, true)} className={outline}><RotateCcw size={16} />Watch again</button>
              </div>
            </div>
          ) : (
            <>
              {captions ? <p className="grid min-h-[5.5rem] place-items-center border-t border-slate-200 px-4 py-3 text-center text-base font-medium leading-6 text-[#101820] sm:text-lg sm:leading-7">{scene.lines[line].text}</p> : null}
              <div className="border-t border-slate-200 px-3 pb-3 pt-2 sm:px-4">
                <input type="range" min={0} max={Math.floor(CELL_SECONDS)} step={1} value={Math.min(before(index) + time, CELL_SECONDS)} onChange={(event) => seek(Number(event.target.value))} aria-label="Place in the lesson" aria-valuetext={`${clock(before(index) + time)}, ${scene.title}`} className="h-8 w-full accent-[#101820]" />
                <div className="flex items-center gap-1 sm:gap-2">
                  <button type="button" onClick={playing ? () => audio.current?.pause() : finished ? () => go(0, 0, true) : play} className={dark}>{playing ? <Pause size={17} /> : <Play size={17} />}{playing ? "Pause" : finished ? "Replay" : "Play"}</button>
                  <button type="button" disabled={index === 0} onClick={() => go(index - 1)} aria-label="Previous part" className={`${button} !px-3 text-slate-900`}><ChevronLeft size={20} /></button>
                  <button type="button" disabled={last} onClick={() => go(index + 1)} aria-label="Next part" className={`${button} !px-3 text-slate-900`}><ChevronRight size={20} /></button>
                  <span className="ml-auto whitespace-nowrap text-sm tabular-nums text-slate-600">{clock(before(index) + time)} / {clock(CELL_SECONDS)}</span>
                  <button type="button" onClick={() => setCaptions(!captions)} aria-pressed={captions} aria-label="Captions" className={`${button} !px-3 ${captions ? "bg-slate-100 text-slate-900" : "text-slate-600"}`}><Captions size={20} /></button>
                </div>
              </div>
            </>
          )}
          {problem ? <p role="alert" className="border-t border-slate-200 px-4 py-3 text-sm text-red-800">The sound did not load. Check your connection and press Play again. You can also read the lesson below.</p> : null}
        </section>
        <nav aria-label="Parts of the lesson" className="rounded-xl border border-slate-200 bg-white p-2">
          <ol>{CELL_SCENES.map((row, i) => (
            <li key={row.id}><button type="button" aria-current={i === index ? "step" : undefined} onClick={() => go(i)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === index ? "bg-slate-100 font-semibold text-[#101820]" : "text-slate-700 hover:bg-slate-50"}`}><span className="w-9 shrink-0 tabular-nums text-slate-600">{clock(before(i))}</span>{row.title}</button></li>
          ))}</ol>
        </nav>
      </div>
      <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <summary className="min-h-7 cursor-pointer font-semibold text-[#101820]">Read the lesson</summary>
        {CELL_SCENES.map((row) => <section key={row.id} className="mt-4 max-w-3xl"><h3 className="font-semibold text-[#101820]">{row.title}</h3><p className="mt-1 leading-7 text-slate-700">{row.lines.map((item) => item.text).join(" ")}</p></section>)}
      </details>
      <QuickQuestions />
      <PrintWorksheet />
    </article>
  );
}

function QuickQuestions() {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const done = Object.keys(answers).length === CELL_QUESTIONS.length;
  const right = CELL_QUESTIONS.filter((row, i) => answers[i] === row.answer).length;
  return (
    <section aria-label="Quick questions" className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-[#101820]">Quick questions</h2>
      <ol className="mt-2 divide-y divide-slate-200">
        {CELL_QUESTIONS.map((row, i) => {
          const given = answers[i], correct = given === row.answer;
          return (
            <li key={row.ask} className="py-4">
              <fieldset disabled={Boolean(given)}>
                <legend className="font-medium text-[#101820]">{i + 1}. {row.ask}</legend>
                <div className="mt-3 flex flex-wrap gap-2">{row.options.map((option) => <button key={option} type="button" aria-pressed={given === option} onClick={() => setAnswers({ ...answers, [i]: option })} className={`min-h-11 rounded-xl border px-4 py-2 text-left text-sm font-semibold ${given && option === row.answer ? "border-emerald-700 bg-emerald-50 text-emerald-900" : given === option ? "border-red-700 bg-red-50 text-red-900" : "border-slate-300 bg-white text-slate-900"}`}>{option}</button>)}</div>
              </fieldset>
              <p role="status" className="mt-2 text-sm text-slate-800">{given ? <><b>{correct ? "Correct." : `The answer is ${row.answer}.`}</b> {row.why}</> : null}</p>
            </li>
          );
        })}
      </ol>
      {done ? <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4"><p role="status" className="flex items-center gap-2 font-semibold text-[#101820]"><CheckCircle2 size={18} className="text-emerald-700" />{right} of {CELL_QUESTIONS.length} correct</p><button type="button" onClick={() => setAnswers({})} className={outline}><RotateCcw size={16} />Try again</button></div> : null}
    </section>
  );
}

function PrintWorksheet() {
  const blank = useRef<HTMLDivElement>(null), solved = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const print = async (page: HTMLDivElement | null, title: string) => {
    if (!page) return;
    setBusy(true);
    setProblem(false);
    try {
      await printRecallSheet(page, title, "@page{size:A4 portrait;margin:9mm}html{font-size:18px}");
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Worksheet" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 border-l-4 border-l-[#a3bd12] bg-white p-4 sm:p-5">
      <div><h2 className="text-lg font-semibold text-[#101820]">Worksheet</h2><p className="mt-1 text-sm text-slate-600">Label the cell, compare two cells and work out magnification.</p>{problem ? <p role="alert" className="mt-1 text-sm text-red-800">The print view could not open. Please try again.</p> : null}</div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => print(blank.current, "The cell worksheet")} className={dark}><Printer size={16} />Print worksheet</button><button type="button" disabled={busy} onClick={() => print(solved.current, "The cell worksheet answers")} className={outline}><Printer size={16} />Print answers</button></div>
      <div className="hidden" aria-hidden="true"><div ref={blank}><CellWorksheet /></div><div ref={solved}><CellWorksheet answers /></div></div>
    </section>
  );
}
