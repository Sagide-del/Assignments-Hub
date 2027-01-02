import { useEffect, useMemo, useRef, useState } from "react";
import { Download, FileText, Pause, Play } from "lucide-react";
import type { OpenTopic } from "../../../api/trainee-topic.api";

export function Understand({ t, colour, tint, start }: { t: OpenTopic; colour: string; tint: string; start: number }) {
  const [at, setAt] = useState(Math.min(start, t.cards.length - 1)), c = t.cards[at], top = useRef<HTMLDivElement>(null);
  const go = (i: number) => { setAt(i); top.current?.scrollIntoView({ block: "nearest" }); };
  return (
    <div className="space-y-5">
      <Listen t={t} colour={colour} />
      <section ref={top} aria-label="Ideas" className="scroll-mt-20 overflow-hidden rounded-lg border bg-white md:grid md:grid-cols-[230px_1fr]">
        <ol className="flex overflow-x-auto border-b bg-slate-50/70 md:block md:border-b-0 md:border-r md:py-3">{t.cards.map((x, i) => <li key={x.title} className="shrink-0 max-md:flex-1"><button aria-current={i === at ? "step" : undefined} onClick={() => go(i)} className={`flex min-h-12 w-full items-center gap-3 px-3 py-2.5 text-left text-sm max-md:justify-center md:px-4 ${i === at ? "bg-white font-semibold" : "text-slate-600"}`}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold" style={i === at ? { background: colour, color: "#fff" } : { boxShadow: "inset 0 0 0 1.5px #CBD5E1" }}>{i + 1}</span><span className="max-md:sr-only">{x.title}</span></button></li>)}</ol>
        <article className="p-5 sm:p-7"><h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{c.title}</h2><p className="mt-3 max-w-2xl text-[17px] leading-8">{c.idea}</p>
          <ol className="mt-6 max-w-2xl">{c.steps.map((s, i) => <li key={s} className="relative flex gap-4 pb-4 last:pb-0"><span className="relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-white text-[13px] font-semibold" style={{ borderColor: colour, color: colour }}>{i + 1}</span>{i < c.steps.length - 1 && <i className="absolute bottom-0 left-[13px] top-7 w-0.5 bg-slate-200" />}<span className="text-[15px] leading-7">{s}</span></li>)}</ol>
          <div className="mt-6 grid max-w-3xl gap-4 lg:grid-cols-2"><div className="rounded-md p-4" style={{ background: tint }}><h3 className="text-sm font-semibold" style={{ color: colour }}>In a real class</h3><p className="mt-1.5 text-[15px] leading-7">{c.example}</p></div><div className="rounded-md border border-slate-300 p-4"><h3 className="text-sm font-semibold">Often mixed up</h3><p className="mt-1.5 text-[15px] leading-7">{c.mixup}</p></div></div>
          <div className="mt-6 flex gap-2"><button className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-40" disabled={!at} onClick={() => go(at - 1)}>Previous idea</button><button className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-40" disabled={at === t.cards.length - 1} onClick={() => go(at + 1)}>Next idea</button></div>
        </article>
      </section>
      <section aria-label={t.compare.title} className="overflow-hidden rounded-lg border bg-white"><h2 className="p-5 text-lg font-semibold sm:px-6">{t.compare.title}</h2>
        <div className="overflow-x-auto border-t max-sm:hidden"><table className="w-full text-left text-[15px] leading-6"><thead><tr style={{ background: tint }}>{t.compare.columns.map((x) => <th key={x} scope="col" className="px-4 py-3 text-sm font-semibold sm:px-6">{x}</th>)}</tr></thead><tbody>{t.compare.rows.map((r) => <tr key={r[0]} className="border-t align-top">{r.map((x, i) => (i ? <td key={i} className="px-4 py-3 sm:px-6">{x}</td> : <th key={i} scope="row" className="px-4 py-3 font-semibold sm:px-6">{x}</th>))}</tr>)}</tbody></table></div>
        <dl className="divide-y border-t sm:hidden">{t.compare.rows.map((r) => <div key={r[0]} className="p-4"><dt className="font-semibold">{r[0]}</dt>{r.slice(1).map((x, i) => <dd key={i} className="mt-2 text-[15px] leading-6"><span className="block text-[13px] text-slate-500">{t.compare.columns[i + 1]}</span>{x}</dd>)}</div>)}</dl>
      </section>
    </div>
  );
}

/** Reads the ideas aloud with the device's own voice. Nothing is sent anywhere and nothing is paid for. */
function Listen({ t, colour }: { t: OpenTopic; colour: string }) {
  const lines = useMemo(() => [t.aim, ...t.cards.flatMap((c) => [`${c.title}.`, ...`${c.idea} ${c.steps.join(" ")} For example: ${c.example} ${c.mixup}`.split(/(?<=[.?!]["”]?)\s+/)])], [t]);
  const can = typeof window !== "undefined" && "speechSynthesis" in window, [at, setAt] = useState(0), [on, setOn] = useState(false), [speed, setSpeed] = useState(1), [words, setWords] = useState(false), run = useRef(0), now = useRef<HTMLParagraphElement>(null);
  const stop = () => { run.current++; window.speechSynthesis.cancel(); setOn(false); };
  const play = (from: number, rate = speed) => {
    const mine = ++run.current; window.speechSynthesis.cancel(); setOn(true);
    const say = (i: number) => { if (mine !== run.current) return; if (i >= lines.length) { setOn(false); setAt(0); return; } setAt(i); const u = new SpeechSynthesisUtterance(lines[i]); u.lang = "en-GB"; u.rate = rate; u.onend = () => say(i + 1); u.onerror = () => { if (mine === run.current) setOn(false); }; window.speechSynthesis.speak(u); };
    say(from);
  };
  useEffect(() => () => { run.current++; if (can) window.speechSynthesis.cancel(); }, [can]);
  useEffect(() => { if (on && words) now.current?.scrollIntoView({ block: "nearest" }); }, [at, on, words]);
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`${t.topic}\n\n${lines.join("\n")}\n\nAssignment Hub, original study text.`], { type: "text/plain" })); a.download = `${t.topic}.txt`; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return (
    <section id="listen" aria-label="Listen" className="rounded-lg border bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        {can && <button className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white" style={{ background: colour }} aria-label={on ? "Pause" : "Listen to this topic"} onClick={() => (on ? stop() : play(at))}>{on ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}</button>}
        <div className="min-w-[140px] flex-1"><p className="text-sm font-semibold">{can ? "Listen to this topic" : "Words of this topic"}</p>{can ? <div className="mt-1.5 h-1.5 max-w-md overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full" style={{ background: colour, width: `${Math.round((at / lines.length) * 100)}%` }} /></div> : <p className="text-sm text-slate-600">This browser has no reading voice.</p>}</div>
        {can && <label className="text-sm">Speed<select className="ml-2 min-h-11 rounded-lg border bg-white px-2" value={speed} onChange={(e) => { const s = Number(e.target.value); setSpeed(s); if (on) play(at, s); }}>{[0.8, 1, 1.25, 1.5].map((s) => <option key={s} value={s}>{s}x</option>)}</select></label>}
        <button className="inline-flex min-h-11 items-center gap-2 text-sm font-medium" aria-expanded={words} onClick={() => setWords(!words)}><FileText size={17} />{words ? "Hide words" : "Show words"}</button>
        <button className="inline-flex min-h-11 items-center gap-2 text-sm font-medium" onClick={save}><Download size={17} />Save words</button>
      </div>
      {words && <div className="max-h-56 overflow-y-auto border-t px-4 py-3 text-[15px] leading-7">{lines.map((l, i) => <p key={i} ref={i === at ? now : undefined} className={i === at && on ? "rounded bg-amber-100" : ""}>{l}</p>)}</div>}
    </section>
  );
}
