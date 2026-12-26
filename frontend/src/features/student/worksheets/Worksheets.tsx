import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Play, Printer, RotateCcw, Square } from "lucide-react";
import { useAuthStore } from "../../../store/auth.store";
import { printRecallSheet } from "../recall-print";
import { ColourPicture, FigureArt } from "./WorksheetArt";
import { WorksheetPrint } from "./WorksheetPrint";
import { noteStarts, playTaps } from "./rhythm";
import { mark, NOTES, PICTURE, PLAN_FIELDS, WORKSHEETS, type Answers, type Item, type Worksheet } from "./worksheet-data";

const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-40";
const outline = `${button} border border-slate-300 bg-white text-slate-900`;

/** Colourful practice pages. Teachers also get an answer page. */
export function Worksheets({ teacher = false }: { teacher?: boolean }) {
  const [params, setParams] = useSearchParams();
  const sheet = WORKSHEETS.find((row) => row.slug === params.get("sheet"));
  const open = (slug: string | null) => {
    const next = new URLSearchParams(params);
    if (slug) next.set("sheet", slug);
    else next.delete("sheet");
    setParams(next);
    window.scrollTo({ top: 0 });
  };
  if (sheet) return <WorksheetPage key={sheet.slug} sheet={sheet} teacher={teacher} onBack={() => open(null)} />;
  return (
    <div className="space-y-8">
      {(["Music", "Dance"] as const).map((subject) => (
        <section key={subject} aria-label={`${subject} worksheets`}>
          <h2 className="text-xl font-bold text-[#101820]">{subject}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {WORKSHEETS.filter((row) => row.subject === subject).map((row) => (
              <button key={row.slug} type="button" onClick={() => open(row.slug)} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:shadow-lg">
                <span aria-hidden="true" className="grid h-40 w-full place-items-center p-4" style={{ background: row.wash }}><Cover sheet={row} /></span>
                <span className="block p-4">
                  <span className="block font-bold text-[#101820]">{row.title}</span>
                  <span className="mt-1 block text-sm text-slate-600">{row.goal}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Cover({ sheet }: { sheet: Worksheet }) {
  if (sheet.kind === "colour") return <span className="block w-44"><ColourPicture answers={{ sky: "4", sun: "2", hills: "1", roof: "0.5", wall: "2", leaves: "1", river: "4", ground: "1", trunk: "0.5", drum: "0.5", skin: "2" }} /></span>;
  if (sheet.kind === "plan") return <span className="block w-44"><FigureArt accent={sheet.accent} figure={{ kind: "formation", shape: "V shape" }} /></span>;
  return <span className="block w-44"><FigureArt accent={sheet.accent} figure={sheet.slug === "count-in-eights" ? { kind: "dance", name: "Isukuti" } : sheet.items[0].figure!} /></span>;
}

function readSaved(key: string): Answers {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function WorksheetPage({ sheet, teacher, onBack }: { sheet: Worksheet; teacher: boolean; onBack: () => void }) {
  const userId = useAuthStore((state) => state.user?.id);
  const storageKey = `ah-worksheet:${userId ?? "guest"}:${sheet.slug}`;
  const [answers, setAnswers] = useState<Answers>(() => readSaved(storageKey));
  const [checked, setChecked] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [problem, setProblem] = useState("");
  const blank = useRef<HTMLDivElement>(null), solved = useRef<HTMLDivElement>(null);
  const change = (next: Answers) => {
    setAnswers(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Work stays on the page when this browser cannot save it.
    }
  };
  const set = (id: string, value: string) => {
    setChecked(false);
    change({ ...answers, [id]: value });
  };
  const print = async (page: HTMLDivElement | null, title: string) => {
    if (!page) return;
    setPrinting(true);
    setProblem("");
    try {
      await printRecallSheet(page, title, "@page{size:A4 portrait;margin:9mm}html{font-size:18px}");
    } catch {
      setProblem("The print view could not open. Please try again.");
    } finally {
      setPrinting(false);
    }
  };
  const result = mark(sheet, answers);
  const started = Object.keys(answers).length > 0;
  return (
    <article className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className={outline}><ArrowLeft size={16} />All worksheets</button>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={printing} onClick={() => print(blank.current, sheet.title)} className={outline}><Printer size={16} />Print worksheet</button>
          {teacher && result.total ? <button type="button" disabled={printing} onClick={() => print(solved.current, `${sheet.title} answers`)} className={outline}><Printer size={16} />Print answers</button> : null}
        </div>
      </div>
      {problem ? <p role="alert" className="text-sm text-red-700">{problem}</p> : null}
      <header className="rounded-2xl p-5 sm:p-7" style={{ background: sheet.wash }}>
        <p className="text-sm font-bold" style={{ color: sheet.accent }}>{sheet.subject}</p>
        <h2 className="mt-1 text-2xl font-bold text-[#101820] sm:text-3xl">{sheet.title}</h2>
        <p className="mt-2 max-w-2xl leading-7 text-slate-800">{sheet.instructions}</p>
      </header>
      {sheet.kind === "colour" ? <Colouring answers={answers} checked={checked} onChange={set} /> : null}
      {sheet.kind === "questions" ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {sheet.items.map((item, i) => <Question key={item.id} item={item} number={i + 1} accent={sheet.accent} value={answers[item.id]} checked={checked} onChoose={(value) => set(item.id, value)} />)}
          </div>
          {sheet.draw ? <Placement title={sheet.draw} accent={sheet.accent} value={answers.dancers ?? ""} onChange={(value) => change({ ...answers, dancers: value })} /> : null}
        </>
      ) : null}
      {sheet.kind === "plan" ? <DancePlan accent={sheet.accent} wash={sheet.wash} answers={answers} onChange={set} /> : null}
      <div className="flex flex-wrap items-center gap-3">
        {result.total ? <button type="button" disabled={!started} onClick={() => setChecked(true)} className={`${button} bg-[#101820] text-white`}><CheckCircle2 size={16} />Check my answers</button> : null}
        {started ? <button type="button" onClick={() => { change({}); setChecked(false); }} className={outline}><RotateCcw size={16} />Start again</button> : null}
        {checked ? <p role="status" className="font-semibold text-slate-900">{result.score === result.total ? `All ${result.total} correct. Well done!` : `${result.score} of ${result.total} correct. Change the others and check again.`}</p> : null}
      </div>
      <div className="hidden" aria-hidden="true">
        <div ref={blank}><WorksheetPrint sheet={sheet} /></div>
        {teacher ? <div ref={solved}><WorksheetPrint sheet={sheet} showAnswers /></div> : null}
      </div>
    </article>
  );
}

function Question({ item, number, accent, value, checked, onChoose }: { item: Item; number: number; accent: string; value?: string; checked: boolean; onChoose: (value: string) => void }) {
  const right = value === item.answer;
  const figure = item.figure;
  return (
    <fieldset className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <legend className="sr-only">Question {number}: {item.prompt}</legend>
      <p aria-hidden="true" className="flex items-center gap-3 font-semibold text-[#101820]">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm text-white" style={{ background: accent }}>{number}</span>{item.prompt}
      </p>
      {figure ? <div className={`mx-auto mt-4 ${figure.kind === "bar" || figure.kind === "steps" ? "max-w-md" : "max-w-[230px]"}`}><FigureArt figure={figure} accent={accent} /></div> : null}
      {figure?.kind === "bar" || figure?.kind === "steps" ? <Listen taps={figure.kind === "bar" ? noteStarts(figure.notes) : figure.steps.flatMap((step, i) => (step ? [i] : []))} beats={figure.kind === "bar" ? 4 : 8} /> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {item.options.map((option) => (
          <button key={option} type="button" aria-pressed={value === option} onClick={() => onChoose(option)} className="min-h-11 min-w-11 rounded-xl border-2 px-3 text-sm font-semibold" style={value === option ? { background: accent, borderColor: accent, color: "#fff" } : { borderColor: "#d5dbe1", color: "#1f2933" }}>{option}</button>
        ))}
      </div>
      {checked && value ? <p className={`mt-3 text-sm leading-6 ${right ? "text-emerald-800" : "text-red-800"}`}>{right ? `Correct. ${item.why}` : "Not yet. Look again and choose another answer."}</p> : null}
      {checked && !value ? <p className="mt-3 text-sm text-slate-600">Choose an answer.</p> : null}
    </fieldset>
  );
}

function useTaps() {
  const stop = useRef<(() => void) | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => stop.current?.(), []);
  const toggle = (taps: number[], beats: number) => {
    if (playing) return stop.current?.();
    setPlaying(true);
    stop.current = playTaps(taps, beats, (value) => {
      setCount(value);
      if (value === null) setPlaying(false);
    });
  };
  return { count, playing, toggle };
}
function Listen({ taps, beats }: { taps: number[]; beats: number }) {
  const { count, playing, toggle } = useTaps();
  if (!taps.length) return null;
  return (
    <button type="button" onClick={() => toggle(taps, beats)} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-800 underline underline-offset-4">
      {playing ? <Square size={15} /> : <Play size={15} />}{playing ? `Stop${count ? ` · count ${count}` : ""}` : "Hear it without the missing part"}
    </button>
  );
}

function Colouring({ answers, checked, onChange }: { answers: Answers; checked: boolean; onChange: (id: string, value: string) => void }) {
  const [brush, setBrush] = useState(String(NOTES[0].value));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <p className="font-semibold text-[#101820]">Choose a colour, then tap a part of the picture.</p>
      <div role="radiogroup" aria-label="Colour key" className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {NOTES.map((note) => {
          const chosen = brush === String(note.value);
          return (
            <button key={note.name} type="button" role="radio" aria-checked={chosen} onClick={() => setBrush(String(note.value))} className={`flex min-h-14 items-center gap-3 rounded-xl border-2 p-2 text-left ${chosen ? "border-[#101820]" : "border-slate-200"}`}>
              <span className="h-9 w-9 shrink-0 rounded-lg border border-black/20" style={{ background: note.colour }} />
              <span className="min-w-0 text-sm leading-5"><b className="block text-[#101820]">{note.colourName}</b><span className="text-slate-700">{note.name}, {note.beats}</span></span>
            </button>
          );
        })}
      </div>
      <div className="mx-auto mt-5 max-w-3xl"><ColourPicture answers={answers} checked={checked} onArea={(id) => onChange(id, brush)} /></div>
      {checked && PICTURE.some((area) => answers[area.id] !== String(area.value)) ? <p className="mt-3 text-sm text-slate-700">Areas with a dashed red outline need another look.</p> : null}
    </section>
  );
}

/** Eight dancers on a stage, stored as grid positions such as "3,10". */
function Placement({ title, accent, value, onChange }: { title: string; accent: string; value: string; onChange: (value: string) => void }) {
  const places = value ? value.split(",").map(Number) : [];
  const toggle = (cell: number) => onChange((places.includes(cell) ? places.filter((place) => place !== cell) : [...places, cell]).join(","));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="font-bold text-[#101820]">{title}</h3>
      <p role="status" className="mt-1 text-sm text-slate-700">{places.length} of 8 dancers placed. Tap a dancer to remove them.</p>
      <div className="mt-4 grid max-w-md grid-cols-6 gap-1 rounded-xl p-2" style={{ background: "#f1edff" }}>
        {Array.from({ length: 30 }, (_, cell) => {
          const on = places.includes(cell);
          return <button key={cell} type="button" aria-pressed={on} disabled={!on && places.length >= 8} aria-label={`Row ${Math.floor(cell / 6) + 1}, place ${(cell % 6) + 1}`} onClick={() => toggle(cell)} className="grid aspect-square place-items-center rounded-lg bg-white/70"><span className="rounded-full" style={on ? { width: "60%", height: "60%", background: accent } : { width: 6, height: 6, background: "#b8b0d9" }} /></button>;
        })}
      </div>
    </section>
  );
}

function DancePlan({ accent, wash, answers, onChange }: { accent: string; wash: string; answers: Answers; onChange: (id: string, value: string) => void }) {
  const { count, playing, toggle } = useTaps();
  return (
    <section className="space-y-4">
      <label className="block max-w-md text-sm font-semibold text-slate-800">Name of my dance
        <input value={answers.name ?? ""} maxLength={60} onChange={(event) => onChange("name", event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal" />
      </label>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((part) => {
          const active = count !== null && Math.ceil(count / 4) === part;
          return (
            <fieldset key={part} className="min-w-0 rounded-2xl border-2 bg-white p-4" style={{ borderColor: active ? accent : "#e2e8f0", background: active ? wash : "#fff" }}>
              <legend className="sr-only">Counts {part * 4 - 3} to {part * 4}</legend>
              <p aria-hidden="true" className="flex gap-1.5">{[3, 2, 1, 0].map((back) => part * 4 - back).map((beat) => <b key={beat} className="grid h-8 w-8 place-items-center rounded-full text-sm" style={count === beat ? { background: accent, color: "#fff" } : { background: wash, color: accent }}>{beat}</b>)}</p>
              {PLAN_FIELDS.map((field) => (
                <label key={field.key} className="mt-3 block text-sm font-semibold text-slate-800">{field.label}
                  <select value={answers[`${field.key}-${part}`] ?? ""} onChange={(event) => onChange(`${field.key}-${part}`, event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal">
                    <option value="">Choose</option>
                    {field.options.map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
              ))}
            </fieldset>
          );
        })}
      </div>
      <button type="button" onClick={() => toggle(Array.from({ length: 16 }, (_, beat) => beat), 16)} className={`${button} text-white`} style={{ background: accent }}>{playing ? <Square size={16} /> : <Play size={16} />}{playing ? "Stop" : "Play 16 counts"}</button>
    </section>
  );
}

export function TeacherWorksheetsPage() {
  return (
    <div className="space-y-5 pb-12">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-[#101820] sm:text-3xl">Music and dance worksheets</h1>
        <p className="mt-2 max-w-2xl text-slate-600">Print them for class or practise on screen. Each marked worksheet has an answer page.</p>
      </header>
      <Worksheets teacher />
    </div>
  );
}
