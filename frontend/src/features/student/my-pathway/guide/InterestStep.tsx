import { useEffect, useRef, useState } from "react";
import { ActionBar, FitMark, NextBar, Panel, StepHeading, primary, secondary, type Guide, type StepProps } from "./shared";

const SCALE = ["Strongly dislike", "Dislike", "Unsure", "Like", "Strongly like"];
const PAGE = 12;

export function InterestStep({ guide, save, saving, next }: StepProps) {
  const [again, setAgain] = useState(false);
  if (guide.interests.complete && !again) return <InterestResult guide={guide} next={next} onAgain={() => setAgain(true)} />;
  return <Questions guide={guide} save={save} saving={saving} onDone={() => setAgain(false)} />;
}

function Questions({ guide, save, saving, onDone }: Pick<StepProps, "guide" | "save" | "saving"> & { onDone: () => void }) {
  const [answers, setAnswers] = useState<number[]>(() => guide.items.map((_, i) => guide.saved.answers[i] ?? -1));
  const pages = Math.ceil(guide.items.length / PAGE);
  const [page, setPage] = useState(() => { const first = answers.indexOf(-1); return first < 0 ? 0 : Math.floor(first / PAGE); });
  const [missing, setMissing] = useState(false);
  const top = useRef<HTMLDivElement>(null), moved = useRef(false);
  useEffect(() => { if (moved.current) top.current?.scrollIntoView({ block: "start" }); moved.current = true; }, [page]);
  const from = page * PAGE, items = guide.items.slice(from, from + PAGE);
  const left = items.filter((_, i) => answers[from + i] < 0).length, done = answers.filter((a) => a >= 0).length;
  const go = (to: number) => { setMissing(false); save({ answers }, () => (to >= pages ? onDone() : setPage(to))); };
  return (
    <div ref={top} className="scroll-mt-24 space-y-5">
      <StepHeading title="What do you enjoy?">60 activities, about 10 minutes. Say how much you would like doing each one. Do not think about pay, marks or whether you can do it yet. There are no wrong answers.</StepHeading>
      <Panel>
        <div className="border-b border-slate-200 px-4 py-3 sm:px-6">
          <div className="flex justify-between text-sm"><span className="font-semibold text-[#101820]">Page {page + 1} of {pages}</span><span className="tabular-nums text-slate-500">{done} of {guide.items.length} answered</span></div>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#4f6b00] transition-[width]" style={{ width: `${(done / guide.items.length) * 100}%` }} /></div>
        </div>
        <ol>
          {items.map((text, i) => {
            const index = from + i, unanswered = missing && answers[index] < 0;
            return (
              <li key={index} id={`activity-${index}`} className={`border-b border-slate-100 px-4 py-4 last:border-0 sm:px-6 ${unanswered ? "bg-amber-50" : ""}`}>
                <fieldset className="items-center gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto]">
                  <legend className="float-left mb-3 w-full text-[15px] font-medium text-[#101820] lg:mb-0">{text}{unanswered ? <span className="ml-2 text-sm font-semibold text-amber-800">Choose one</span> : null}</legend>
                  <div className="clear-both grid grid-cols-5 gap-1.5 lg:clear-none lg:w-[430px]">
                    {SCALE.map((label, value) => (
                      <label key={label} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-lg border px-1 text-center text-xs leading-tight transition focus-within:ring-2 focus-within:ring-[#4f6b00] focus-within:ring-offset-1 ${answers[index] === value ? "border-[#101820] bg-[#101820] font-semibold text-white" : "border-slate-200 text-slate-600 hover:border-slate-400"}`}>
                        <input type="radio" className="sr-only" name={`activity-${index}`} checked={answers[index] === value} onChange={() => setAnswers((old) => old.map((a, n) => (n === index ? value : a)))} />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ol>
      </Panel>
      {missing && left ? <p role="alert" className="text-sm font-medium text-amber-800">{left} {left === 1 ? "activity still needs" : "activities still need"} an answer on this page.</p> : null}
      <p className="text-xs leading-5 text-slate-500">O*NET® Interest Profiler Short Form by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used word for word under the <a className="underline" href="https://creativecommons.org/licenses/by-nd/4.0/" target="_blank" rel="noreferrer">CC BY-ND 4.0</a> licence.</p>
      <ActionBar note={<><span className="sm:hidden">{items.length - left} of {items.length}</span><span className="hidden sm:inline">{items.length - left} of {items.length} answered on this page</span></>}>
        {page > 0 ? <button type="button" className={secondary} disabled={saving} onClick={() => go(page - 1)}>Back</button> : null}
        <button type="button" className={secondary} disabled={saving} onClick={() => save({ answers })}>Save<span className="hidden sm:inline"> for later</span></button>
        <button type="button" className={primary} disabled={saving} onClick={() => { if (!left) return go(page + 1); setMissing(true); document.getElementById(`activity-${answers.indexOf(-1, from)}`)?.scrollIntoView({ block: "center" }); }}>{saving ? "Saving" : page + 1 === pages ? "See my result" : "Next page"}</button>
      </ActionBar>
    </div>
  );
}

function InterestResult({ guide, next, onAgain }: { guide: Guide; next: () => void; onAgain: () => void }) {
  const { scores, order, clear } = guide.interests;
  return (
    <div className="space-y-5">
      <StepHeading title={clear ? `You lean towards ${guide.types[order[0]].plain.toLowerCase()} and ${guide.types[order[1]].plain.toLowerCase()} work` : "No clear pattern yet"}>
        {clear ? "This shows what you enjoy today. It does not measure how clever you are, and it can change as you try new things." : "Your six scores are close together, so we will not match you to careers by interest. That is normal at your age. Try some new activities, then answer again. You can still use your results and career choices."}
      </StepHeading>
      <Panel className="grid lg:grid-cols-2">
        <div className="p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[#101820]">Your scores out of 40</h3>
          <dl className="mt-4 space-y-3">
            {order.map((type) => (
              <div key={type} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
                <dt className="font-medium text-[#101820]">{guide.types[type].plain}</dt>
                <dd aria-hidden="true" className="h-2.5 rounded bg-slate-100"><div className="h-full rounded bg-[#4f6b00]" style={{ width: `${(scores[type] / 40) * 100}%` }} /></dd>
                <dd className="text-right font-semibold tabular-nums">{scores[type]}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="border-t border-slate-200 p-5 sm:p-6 lg:border-l lg:border-t-0">
          <h3 className="text-sm font-semibold text-[#101820]">{clear ? "Your strongest three" : "What each one means"}</h3>
          <ul className="mt-4 space-y-4">{order.slice(0, clear ? 3 : 6).map((type) => <li key={type}><p className="text-sm font-semibold text-[#101820]">{guide.types[type].plain} <span className="font-normal text-slate-500">({guide.types[type].name})</span></p><p className="mt-0.5 text-sm leading-6 text-slate-600">{guide.types[type].meaning}</p></li>)}</ul>
        </div>
      </Panel>
      {clear ? (
        <Panel className="p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-[#101820]">Pathways</h3>
          <div className="mt-3 divide-y divide-slate-100">{guide.pathways.map((p) => <div key={p.name} className="grid gap-1 py-3 sm:grid-cols-[14rem_minmax(0,1fr)_8rem] sm:items-center"><p className="text-sm font-semibold text-[#101820]">{p.name}</p><p className="text-sm text-slate-600">{p.tracks.join(", ")}</p><FitMark fit={p.fit} /></div>)}</div>
          <p className="mt-3 text-xs text-slate-500">Shows the closest match found inside each pathway.</p>
        </Panel>
      ) : null}
      <button type="button" className="text-sm font-semibold text-[#4f6b00] underline underline-offset-4" onClick={onAgain}>Review or change my answers</button>
      <NextBar label="Next: my results" onClick={next} />
    </div>
  );
}
