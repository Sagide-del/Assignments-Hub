import { useEffect, useRef, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, Captions, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Pause, Play, Printer, RotateCcw } from "lucide-react";
import { printRecallSheet } from "../recall-print";
import { CellWorksheet } from "./CellWorksheet";
import { CirculationWorksheet } from "./CirculationWorksheet";
import { SHEETS } from "./genetics-sheets";
import { HormonesWorksheet } from "./HormonesWorksheet";
import { HydrocarbonsWorksheet } from "./HydrocarbonsWorksheet";
import { MendelWorksheet } from "./MendelWorksheet";
import { MenstrualWorksheet } from "./MenstrualWorksheet";
import { BIOLOGY } from "./biology-data";
import { BIOLOGY_SHEETS } from "./biology-sheets";
import { ORGANIC } from "./organic-data";
import { ORGANIC_SHEETS } from "./organic-sheets";
import { RhythmWorksheet } from "./RhythmWorksheet";
import { SeriesWorksheet } from "./SeriesWorksheet";
import { CELL, CIRCULATION, GENETICS, HORMONES, HYDROCARBONS, MENDEL, MENSTRUAL, RHYTHM, clock, placeAt, type Lesson, type Quick } from "./lesson-data";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-40";
const outline = `${button} border border-slate-300 bg-white text-slate-900`;
const dark = `${button} bg-[#101820] text-white`;

type Sheet = (props: { answers?: boolean }) => ReactElement;
const genetics = (topic: keyof typeof GENETICS) => ({ lesson: GENETICS[topic], Sheet: ({ answers }: { answers?: boolean }) => <SeriesWorksheet sheet={SHEETS[topic]} image={GENETICS[topic].files.worksheet} subject="Biology" grade={12} answers={answers} /> });
const organic = (topic: keyof typeof ORGANIC, grade: number) => ({ lesson: ORGANIC[topic], Sheet: ({ answers }: { answers?: boolean }) => <SeriesWorksheet sheet={ORGANIC_SHEETS[topic]} image={ORGANIC[topic].files.worksheet} subject="Chemistry" grade={grade} answers={answers} /> });
const biology = (topic: keyof typeof BIOLOGY) => ({ lesson: BIOLOGY[topic], Sheet: ({ answers }: { answers?: boolean }) => <SeriesWorksheet sheet={BIOLOGY_SHEETS[topic]} image={BIOLOGY[topic].files.worksheet} subject="Biology" grade={10} answers={answers} /> });
const LESSONS: Record<string, { lesson: Lesson; Sheet: Sheet }> = { "the-cell": { lesson: CELL, Sheet: CellWorksheet }, "circulatory-system": { lesson: CIRCULATION, Sheet: CirculationWorksheet }, "menstrual-cycle": { lesson: MENSTRUAL, Sheet: MenstrualWorksheet }, "cycle-hormones": { lesson: HORMONES, Sheet: HormonesWorksheet }, hydrocarbons: { lesson: HYDROCARBONS, Sheet: HydrocarbonsWorksheet }, "crude-oil": organic("crude", 11), isomers: organic("isomer", 11), "making-hydrocarbons": organic("making", 11), "hydrocarbon-reactions": organic("react", 11), alkanols: organic("alkanol", 12), "alkanoic-acids": organic("acid", 12), "soaps-and-detergents": organic("soap", 12), polymers: organic("polymer", 12), "genetic-variation": genetics("variation"), "dna-and-rna": genetics("dna"), "mendels-first-law": { lesson: MENDEL, Sheet: MendelWorksheet }, "blood-groups": genetics("blood"), "sex-linkage": genetics("sexlink"), mutations: genetics("mutation"), "pedigree-charts": genetics("pedigree"), "uses-of-genetics": genetics("uses"), "what-is-biology": biology("intro"), "collecting-specimens": biology("specimens"), "cell-structure": biology("cell"), "chemicals-of-life": biology("chemicals"), "semiquavers-and-triplets": { lesson: RHYTHM, Sheet: RhythmWorksheet } };

/** `keys` are the lessons that belong to this learner. */
export function AnimatedLessons({ keys }: { keys: string[] }) {
  const [params, setParams] = useSearchParams();
  const open = (lesson: string | null) => {
    const next = new URLSearchParams(params);
    if (lesson) next.set("lesson", lesson);
    else next.delete("lesson");
    setParams(next);
    window.scrollTo({ top: 0 });
  };
  const mine = Object.entries(LESSONS).filter(([id]) => keys.includes(id));
  const key = params.get("lesson"), chosen = mine.find(([id]) => id === key)?.[1];
  if (chosen) return <LessonPage key={key} {...chosen} onBack={() => open(null)} />;
  return (
    <section aria-label="Animated lessons" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {mine.map(([id, { lesson }]) => (
        <button key={id} type="button" onClick={() => open(id)} className="overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-slate-400">
          <img src={lesson.files.cover} alt="" width={1280} height={720} className="block h-auto w-full" />
          <span className="block border-t border-slate-200 p-4">
            <span className="block text-sm text-slate-600">{lesson.subject}</span>
            <span className="mt-0.5 block text-lg font-semibold text-[#101820]">{lesson.title}</span>
            <span className="mt-2 flex items-center gap-1.5 text-sm text-slate-600"><Clock3 size={15} />{Math.floor(Math.round(lesson.length) / 60)} min {Math.round(lesson.length) % 60} s, about {lesson.megabytes.film} MB</span>
          </span>
        </button>
      ))}
    </section>
  );
}

function LessonPage({ lesson, Sheet, onBack }: { lesson: Lesson; Sheet: Sheet; onBack: () => void }) {
  const { scenes, files, megabytes, length, find, credit } = lesson;
  const film = useRef<HTMLVideoElement>(null), heard = useRef(0), waiting = useRef<number | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [asking, setAsking] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [problem, setProblem] = useState(false);
  const [lite, setLite] = useState(false);
  const { index, line } = placeAt(scenes, time), scene = scenes[index], last = index === scenes.length - 1;

  const play = () => {
    const player = film.current;
    if (!player) return;
    setProblem(false);
    setFinished(false);
    if (player.error) { waiting.current = heard.current; player.load(); }
    void player.play().catch((error: unknown) => {
      // A newer tap can interrupt this one. Only a real failure is worth telling the learner about.
      if ((error as { name?: string })?.name === "AbortError") return;
      setPlaying(false);
      setProblem(true);
    });
  };
  /** Moves to a second of the lesson. It keeps playing if it was playing. */
  const seek = (seconds: number, start = Boolean(film.current && !film.current.paused)) => {
    const player = film.current;
    setAsking(false);
    setPicked(null);
    setFinished(false);
    setTime(seconds);
    heard.current = seconds;
    if (!player) return;
    if (player.readyState > 0) player.currentTime = seconds;
    else waiting.current = seconds;
    if (start) play();
  };
  const go = (next: number) => seek(scenes[next].start);
  // Follow the sound closely while it plays, so each picture changes with its sentence.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const follow = () => {
      const player = film.current;
      if (player && waiting.current === null) {
        const now = player.currentTime, was = heard.current;
        heard.current = now;
        if (was < find.stopAt && now >= find.stopAt && now - was < 3) {
          player.pause();
          setTime(find.stopAt - 0.1);
          setAsking(true);
          return;
        }
        // Drawing again ten times a second is enough for the clock and the captions.
        setTime((old) => (Math.abs(now - old) >= 0.1 ? now : old));
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [playing, find.stopAt]);
  useEffect(() => {
    const player = film.current;
    return () => player?.pause();
  }, []);
  /** Swaps the film for its sound alone, at the same place. */
  const changeData = () => {
    film.current?.pause();
    waiting.current = heard.current;
    setLite(!lite);
  };

  const found = picked === find.answer;
  return (
    <article className="space-y-6">
      <button type="button" onClick={onBack} className={outline}><ArrowLeft size={16} />All lessons</button>
      <header>
        <h2 className="text-2xl font-semibold tracking-tight text-[#101820]">{lesson.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{lesson.about}</p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="Lesson player" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="relative bg-[#04090d]">
            <video ref={film} key={lite ? "sound" : "film"} src={lite ? files.sound : files.film} poster={files.question} preload="metadata" playsInline aria-label={`${scene.title}. ${scene.lines[line].text}`} className="block aspect-video h-auto w-full"
              onClick={() => (playing ? film.current?.pause() : play())} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setTime(length); setFinished(true); }}
              onSeeked={(event) => { if (!asking) { heard.current = event.currentTarget.currentTime; setTime(heard.current); } }}
              onLoadedMetadata={(event) => { if (waiting.current !== null) { event.currentTarget.currentTime = waiting.current; waiting.current = null; } }} onError={() => { setPlaying(false); setProblem(true); }} />
            {asking ? <FindPart picture={files.question} find={find} onPick={setPicked} found={found} /> : null}
            {!playing && !asking && !finished && time === 0 ? (
              <button type="button" onClick={play} aria-label="Play the lesson" className="absolute inset-0 grid w-full place-items-center"><span className="grid h-20 w-20 place-items-center rounded-full border-2 border-white/70 bg-[#101820]/85 text-white shadow-lg"><Play size={34} fill="currentColor" className="ml-1" /></span></button>
            ) : null}
          </div>
          {asking ? (
            <div className="border-t border-slate-200 p-4 sm:p-5">
              <p className="text-lg font-semibold text-[#101820]">{find.ask}</p>
              <p role="status" className={`mt-1 min-h-6 text-sm font-semibold ${found ? "text-emerald-800" : "text-red-800"}`}>{picked ? `${find.notes[picked]}${found ? "" : " Try again."}` : ""}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => seek(find.stopAt + 0.01, true)} className={found ? dark : outline}>{found ? "Continue" : "Skip"}</button>
                <button type="button" onClick={() => seek(scene.start, true)} className={outline}><RotateCcw size={16} />Watch again</button>
              </div>
            </div>
          ) : (
            <>
              {captions ? <p className="grid min-h-[5.5rem] place-items-center border-t border-slate-200 px-4 py-3 text-center text-base font-medium leading-6 text-[#101820] sm:text-lg sm:leading-7">{scene.lines[line].text}</p> : null}
              <div className="border-t border-slate-200 px-3 pb-3 pt-2 sm:px-4">
                <input type="range" min={0} max={Math.floor(length)} step={1} value={Math.min(time, length)} onChange={(event) => seek(Number(event.target.value))} aria-label="Place in the lesson" aria-valuetext={`${clock(time)}, ${scene.title}`} className="h-8 w-full accent-[#101820]" />
                <div className="flex items-center gap-1 sm:gap-2">
                  <button type="button" onClick={playing ? () => film.current?.pause() : finished ? () => seek(0, true) : play} className={dark}>{playing ? <Pause size={17} /> : <Play size={17} />}{playing ? "Pause" : finished ? "Replay" : "Play"}</button>
                  <button type="button" disabled={index === 0} onClick={() => go(index - 1)} aria-label="Previous part" className={`${button} !px-3 text-slate-900`}><ChevronLeft size={20} /></button>
                  <button type="button" disabled={last} onClick={() => go(index + 1)} aria-label="Next part" className={`${button} !px-3 text-slate-900`}><ChevronRight size={20} /></button>
                  <span className="ml-auto whitespace-nowrap text-sm tabular-nums text-slate-600">{clock(time)} / {clock(length)}</span>
                  <button type="button" onClick={() => setCaptions(!captions)} aria-pressed={captions} aria-label="Captions" className={`${button} !px-3 ${captions ? "bg-slate-100 text-slate-900" : "text-slate-600"}`}><Captions size={20} /></button>
                </div>
              </div>
            </>
          )}
          {!asking ? <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-slate-200 px-4 py-2 text-sm text-slate-700"><input type="checkbox" checked={lite} onChange={changeData} className="h-5 w-5 accent-[#101820]" />Use less data: sound and captions only, about {megabytes.sound} MB</label> : null}
          {problem ? <p role="alert" className="border-t border-slate-200 px-4 py-3 text-sm text-red-800">The lesson did not load. Check your connection and press Play again. You can also read the lesson below.</p> : null}
        </section>
        <nav aria-label="Parts of the lesson" className="rounded-xl border border-slate-200 bg-white p-2">
          <ol>{scenes.map((row, i) => (
            <li key={row.id}><button type="button" aria-current={i === index ? "step" : undefined} onClick={() => go(i)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === index ? "bg-slate-100 font-semibold text-[#101820]" : "text-slate-700 hover:bg-slate-50"}`}><span className="w-9 shrink-0 tabular-nums text-slate-600">{clock(row.start)}</span>{row.title}</button></li>
          ))}</ol>
        </nav>
      </div>
      <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <summary className="min-h-7 cursor-pointer font-semibold text-[#101820]">Read the lesson</summary>
        {scenes.map((row) => <section key={row.id} className="mt-4 max-w-3xl"><h3 className="font-semibold text-[#101820]">{row.title}</h3><p className="mt-1 leading-7 text-slate-700">{row.lines.map((item) => item.text).join(" ")}</p></section>)}
      </details>
      <QuickQuestions rows={lesson.quick} />
      <PrintWorksheet title={lesson.title} about={lesson.worksheet} Sheet={Sheet} />
      {credit ? <p className="text-xs leading-5 text-slate-600">{credit.text} <a href={credit.link} target="_blank" rel="noreferrer" className="underline">{credit.licence}</a>.</p> : null}
    </article>
  );
}

/** The question picture with each part ready to be chosen. The outlines come from the same 3D model as the film. */
function FindPart({ picture, find, onPick, found }: { picture: string; find: Lesson["find"]; onPick: (part: string) => void; found: boolean }) {
  return (
    <svg viewBox="0 0 1280 720" role="group" aria-label={find.picture} className="absolute inset-0 h-full w-full bg-[#04090d]">
      <image href={picture} width="1280" height="720" />
      {find.shapes.map(({ part, words, path }) => (
        <path key={part} d={path} role="button" tabIndex={found ? -1 : 0} aria-label={words} onClick={() => !found && onPick(part)}
          onKeyDown={(event) => { if (!found && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onPick(part); } }}
          fill="transparent" stroke={found && part === find.answer ? "#b9d421" : "transparent"} strokeWidth="8" className="cursor-pointer outline-none hover:fill-white/15 focus-visible:stroke-white" />
      ))}
    </svg>
  );
}

function QuickQuestions({ rows }: { rows: Quick[] }) {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const done = Object.keys(answers).length === rows.length;
  const right = rows.filter((row, i) => answers[i] === row.answer).length;
  return (
    <section aria-label="Quick questions" className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-[#101820]">Quick questions</h2>
      <ol className="mt-2 divide-y divide-slate-200">
        {rows.map((row, i) => {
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
      {done ? <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4"><p role="status" className="flex items-center gap-2 font-semibold text-[#101820]"><CheckCircle2 size={18} className="text-emerald-700" />{right} of {rows.length} correct</p><button type="button" onClick={() => setAnswers({})} className={outline}><RotateCcw size={16} />Try again</button></div> : null}
    </section>
  );
}

function PrintWorksheet({ title, about, Sheet }: { title: string; about: string; Sheet: Sheet }) {
  const blank = useRef<HTMLDivElement>(null), solved = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const print = async (page: HTMLDivElement | null, name: string) => {
    if (!page) return;
    setBusy(true);
    setProblem(false);
    try {
      await printRecallSheet(page, name, "@page{size:A4 portrait;margin:9mm}html{font-size:18px}");
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-label="Worksheet" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 border-l-4 border-l-[#a3bd12] bg-white p-4 sm:p-5">
      <div><h2 className="text-lg font-semibold text-[#101820]">Worksheet</h2><p className="mt-1 text-sm text-slate-600">{about}</p>{problem ? <p role="alert" className="mt-1 text-sm text-red-800">The print view could not open. Please try again.</p> : null}</div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => print(blank.current, `${title} worksheet`)} className={dark}><Printer size={16} />Print worksheet</button><button type="button" disabled={busy} onClick={() => print(solved.current, `${title} worksheet answers`)} className={outline}><Printer size={16} />Print answers</button></div>
      <div className="hidden" aria-hidden="true"><div ref={blank}><Sheet /></div><div ref={solved}><Sheet answers /></div></div>
    </section>
  );
}
