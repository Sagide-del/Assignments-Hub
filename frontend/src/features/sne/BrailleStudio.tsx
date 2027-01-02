import { useEffect, useState } from "react";
import { Delete, FlipHorizontal2, Printer } from "lucide-react";
import { PageHeader } from "../../components/ui/Saas";
import { useAuthStore } from "../../store/auth.store";
import { button, primary } from "../trainee/use-own-documents";
import { printSheet } from "../trainee/workspace/print";
import { toCells } from "./braille";

const COLOUR = "#0B6B5D", TINT = "#E9F4F1", POS = [1, 4, 2, 5, 3, 6];
/** Uncontracted braille only: letters, numbers and capitals. Contractions are left to a qualified teacher. */
const LESSONS = [
  { name: "a to j", tip: "The first ten letters use only the top four dots: 1, 2, 4 and 5.", signs: [..."abcdefghij"], words: ["bag", "bad", "head", "face", "cab", "bead", "jade", "hide", "badge", "fig"] },
  { name: "k to t", tip: "Take a to j in order and add dot 3. So a becomes k, and b becomes l.", signs: [..."klmnopqrst"], words: ["maps", "lamp", "milk", "desk", "point", "goat", "field", "respect", "snake", "post"] },
  { name: "u to z", tip: "Take a to e and add dots 3 and 6 to get u, v, x, y and z. The letter w does not follow the pattern.", signs: [..."uvwxyz"], words: ["voice", "water", "box", "zebra", "yellow", "quiz", "week", "extra", "value", "maize"] },
  { name: "Numbers", tip: "The number sign, dots 3 4 5 6, turns the letters a to j into 1 to 9 and 0.", signs: [..."1234567890"], words: ["7", "12", "45", "306", "2030", "98", "150", "64", "500", "81"] },
  { name: "Capitals", tip: "Dot 6 before a letter makes that one letter a capital.", signs: ["A", "K", "M", "N", "S"], words: ["Kenya", "Nairobi", "Amina", "Kisumu", "Otieno", "Mombasa", "Wanjiku", "Nakuru", "Chebet", "Garissa"] },
] as const;
const say = (c: string) => (c ? [...c].join(" ") : "no dots");
type Mode = "LEARN" | "READ" | "WRITE";

export function Cell({ dots, size = 15, onDot, mirror = false, label }: { dots: string; size?: number; onDot?: (d: string) => void; mirror?: boolean; label?: string }) {
  const order = mirror ? [4, 1, 5, 2, 6, 3] : POS;
  return <span role={onDot ? "group" : "img"} aria-label={label ?? `Dots ${say(dots)}`} className="inline-grid grid-cols-2 rounded-md border border-slate-300 bg-white" style={{ gap: size * 0.45, padding: size * 0.55 }}>{order.map((n) => { const on = dots.includes(String(n)), look = { width: size, height: size, background: on ? "#101820" : "#fff", boxShadow: on ? "inset 1px 1px 2px rgba(255,255,255,.45), 0 1px 2px rgba(16,24,32,.45)" : "inset 0 0 0 1.5px #CBD5E1" }; return onDot ? <button key={n} aria-pressed={on} aria-label={`Dot ${n}`} onClick={() => onDot(String(n))} className="rounded-full text-xs font-semibold" style={{ ...look, color: on ? "#fff" : "#64748B" }}>{n}</button> : <i key={n} className="rounded-full" style={look} />; })}</span>;
}
const Word = ({ text, size, mirror }: { text: string; size?: number; mirror?: boolean }) => { const cells = toCells(text); return <span role="img" aria-label={`${cells.length} braille ${cells.length === 1 ? "cell" : "cells"}`} className="inline-flex flex-wrap gap-1.5">{(mirror ? [...cells].reverse() : cells).map((c, i) => <Cell key={i} dots={c} size={size} mirror={mirror} label="" />)}</span>; };
const svg = (text: string, empty = false) => { const cells = toCells(text), u = 26; return `<svg viewBox="0 0 ${cells.length * u} 34" width="${cells.length * 9}mm" height="${(34 / u) * 9}mm">${cells.map((c, i) => [1, 2, 3, 4, 5, 6].map((d) => `<circle cx="${i * u + 6 + (d > 3 ? 9 : 0)}" cy="${6 + ((d - 1) % 3) * 10}" r="3.3" fill="${!empty && c.includes(String(d)) ? "#101820" : "#fff"}" stroke="${!empty && c.includes(String(d)) ? "#101820" : "#94a3b8"}" stroke-width=".7"/>`).join("")).join("")}</svg>`; };

export function BrailleStudio() {
  const me = useAuthStore((s) => s.user?.id), key = `braille-studio:${me}`, [at, setAt] = useState(0), [mode, setMode] = useState<Mode>("LEARN"), [mirror, setMirror] = useState(false), l = LESSONS[at];
  const [best, setBest] = useState<Record<string, number>>(() => { try { return JSON.parse(localStorage.getItem(key) ?? "{}"); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(best)); } catch { /* storage is blocked */ } }, [key, best]);
  const score = (n: number) => setBest((b) => ({ ...b, [`${at}${mode}`]: Math.max(b[`${at}${mode}`] ?? 0, n) }));
  const sheet = () => printSheet({ title: `Braille practice: ${l.name}`, meta: "Uncontracted braille, letters and numbers", colour: COLOUR, tint: TINT, columns: 2, intro: "Questions 1 to 5: write the print word. Questions 6 to 10: fill in the dots. In each cell, dots 1 2 3 go down the left and 4 5 6 down the right.", items: l.words.map((w, i) => (i < 5 ? { question: "Write this in print.", svg: svg(w), lines: 1, answer: [`${w}. Dots: ${toCells(w).map(say).join(", ")}.`] } : { question: `Write "${w}" in braille.`, svg: svg(w, true), answer: [`Dots: ${toCells(w).map(say).join(", ")}.`] })) });
  return (
    <div className="space-y-5 pb-12">
      <PageHeader title="Braille Studio" meta="Learn the cells, read them, then write them yourself." actions={<button className={button} onClick={sheet}><Printer size={17} className="mr-2" />Print a worksheet</button>} />
      <nav aria-label="Lessons" className="grid grid-cols-5 overflow-hidden rounded-lg border bg-white">{LESSONS.map((x, i) => { const full = best[`${i}READ`] === 10 && best[`${i}WRITE`] === 10; return <button key={x.name} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)} className={`min-h-16 border-b-[3px] border-l px-1 py-2 text-[13px] first:border-l-0 sm:text-sm ${i === at ? "font-semibold" : "text-slate-600 hover:bg-slate-50"}`} style={{ borderBottomColor: i === at ? COLOUR : "transparent" }}>{x.name}<span className="block text-[11px] font-normal leading-4 text-slate-500 sm:text-xs">{full ? "All correct" : `Lesson ${i + 1}`}</span></button>; })}</nav>
      <div className="flex flex-wrap items-center justify-between gap-3"><div role="tablist" aria-label="Activity" className="inline-flex rounded-lg border bg-white p-1">{([["LEARN", "Learn"], ["READ", "Read"], ["WRITE", "Write"]] as const).map(([k, label]) => <button key={k} role="tab" aria-selected={mode === k} onClick={() => setMode(k)} className={`min-h-11 rounded-md px-5 text-sm font-semibold ${mode === k ? "text-white" : ""}`} style={mode === k ? { background: COLOUR } : undefined}>{label}</button>)}</div>
        <button className="inline-flex min-h-11 items-center gap-2 text-sm font-medium" aria-pressed={mirror} onClick={() => setMirror(!mirror)}><FlipHorizontal2 size={18} />{mirror ? "Show the reading side" : "Show the slate side"}</button></div>
      {mirror && <p className="rounded-md border-l-[3px] bg-white p-3 text-sm leading-6" style={{ borderColor: COLOUR }}>With a slate and stylus you punch from the back, from right to left. Dots 1 2 3 are then on the right. Turn the paper over and it reads normally.</p>}
      {mode === "LEARN" ? <Learn key={at} l={l} mirror={mirror} /> : mode === "READ" ? <Read key={`r${at}`} words={l.words} mirror={mirror} onEnd={score} /> : <Write key={`w${at}`} words={l.words} mirror={mirror} onEnd={score} />}
      <p className="max-w-3xl text-xs leading-5 text-slate-500">This studio covers uncontracted letters, numbers and capitals. Contractions, mathematics braille and reading by touch need a qualified braille teacher and real braille paper. Your best scores stay on this device only.</p>
    </div>
  );
}

function Learn({ l, mirror }: { l: (typeof LESSONS)[number]; mirror: boolean }) {
  const [at, setAt] = useState(0), s = l.signs[at], cells = toCells(s);
  return (
    <section aria-label="Learn" className="overflow-hidden rounded-lg border bg-white md:grid md:grid-cols-[300px_1fr]">
      <div className="flex flex-col items-center justify-center gap-4 p-6" style={{ background: TINT }} aria-live="polite"><span className="text-6xl font-semibold">{s}</span><span className="flex gap-2">{(mirror ? [...cells].reverse() : cells).map((c, i) => <Cell key={i} dots={c} size={30} mirror={mirror} />)}</span><span className="text-center text-[15px] font-medium">{cells.map((c, i) => <span key={i} className="block">{cells.length > 1 ? (i ? "then dots " : c === "6" ? "capital sign, dot " : "number sign, dots ") : c.length === 1 ? "dot " : "dots "}{say(c)}</span>)}</span></div>
      <div className="p-5 sm:p-6"><p className="text-[17px] font-medium leading-8">{l.tip}</p><ul className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5">{l.signs.map((x, i) => <li key={x}><button aria-pressed={i === at} onClick={() => setAt(i)} className="flex w-full flex-col items-center gap-2 rounded-md border-2 py-3" style={{ borderColor: i === at ? COLOUR : "#E2E8F0" }}><Word text={x} size={9} mirror={mirror} /><b className="text-lg font-semibold leading-none">{x}</b></button></li>)}</ul></div>
    </section>
  );
}

const Progress = ({ at, of }: { at: number; of: number }) => <p className="text-sm font-semibold" style={{ color: COLOUR }}>{at + 1} of {of}</p>;
const Finished = ({ right, of, onAgain }: { right: number; of: number; onAgain: () => void }) => <section role="status" className="rounded-lg border bg-white p-8 text-center"><p className="text-4xl font-semibold tabular-nums">{right} of {of}</p><p className="mt-2 text-[15px] text-slate-600">{right === of ? "All correct at the first try. Go to the next lesson." : "Right at the first try. Do it again until every word is right."}</p><button className={`${primary} mt-5`} onClick={onAgain}>Practise again</button></section>;
interface Round { words: readonly string[]; mirror: boolean; onEnd: (right: number) => void }
function useRound({ words, onEnd }: Round) {
  const [at, setAt] = useState(0), [right, setRight] = useState(0), [tries, setTries] = useState(0);
  return { at, right, tries, word: words[at] as string | undefined, miss: () => setTries(tries + 1), next: () => { const n = right + (tries ? 0 : 1); setRight(n); setTries(0); setAt(at + 1); if (at === words.length - 1) onEnd(n); }, again: () => { setAt(0); setRight(0); setTries(0); } };
}

function Read(p: Round) {
  const r = useRound(p), [text, setText] = useState(""), [note, setNote] = useState("");
  if (!r.word) return <Finished right={r.right} of={p.words.length} onAgain={r.again} />;
  const check = () => {
    const typed = text.trim(); if (!typed) return;
    if (typed === r.word) { setText(""); setNote(""); r.next(); return; }
    const i = [...r.word!].findIndex((c, k) => c !== typed[k]); r.miss();
    setNote(typed.toLowerCase() === r.word!.toLowerCase() ? "Look for the capital sign, dot 6, before the letter." : i < 0 ? "You have typed more than there is. Count the cells." : `Look again at character ${i + 1}. Its dots are ${say(toCells(r.word![i]).at(-1)!)}.${typed[i] && toCells(typed[i]).length ? ` You typed "${typed[i]}", which is ${say(toCells(typed[i]).at(-1)!)}.` : ""}`);
  };
  return <section aria-label="Read" className="rounded-lg border bg-white p-5 sm:p-8"><Progress at={r.at} of={p.words.length} /><div className="my-6 flex justify-center"><Word text={r.word} size={18} mirror={p.mirror} /></div><form className="mx-auto flex max-w-md flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); check(); }}><label className="min-w-[180px] flex-1 text-sm font-semibold">Type what it says<input className="mt-1 min-h-12 w-full rounded-lg border border-slate-300 px-3 !text-lg font-normal" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} /></label><button className={`${primary} min-h-12 self-end px-6`}>Check</button></form>{note && <p role="status" className="mx-auto mt-4 max-w-md rounded-md bg-amber-50 p-3 text-[15px] leading-6">{note}</p>}</section>;
}

const KEYS: Record<string, string> = { f: "1", d: "2", s: "3", j: "4", k: "5", l: "6" };
function Write(p: Round) {
  const r = useRound(p), [made, setMade] = useState<string[]>([]), [cell, setCell] = useState(""), [note, setNote] = useState(""), want = r.word ? toCells(r.word) : [], i = made.length;
  const dot = (d: string) => { setNote(""); setCell((c) => (c.includes(d) ? c.replace(d, "") : [...c, d].sort().join(""))); };
  const add = () => {
    if (!cell) return;
    if (cell !== want[i]) { r.miss(); const extra = [...cell].filter((d) => !want[i].includes(d)), missing = [...want[i]].filter((d) => !cell.includes(d)), named = [..."abcdefghijklmnopqrstuvwxyz"].find((c) => toCells(c)[0] === cell); setNote(`${named ? `That cell is "${named}". ` : ""}${extra.length ? `Lower dot ${extra.join(" and ")}. ` : ""}${missing.length ? `Raise dot ${missing.join(" and ")}.` : ""}`); return; }
    setCell(""); setNote(""); if (i === want.length - 1) { setMade([]); r.next(); } else setMade([...made, cell]);
  };
  useEffect(() => { const press = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea")) return; const d = KEYS[e.key.toLowerCase()]; if (d) { e.preventDefault(); dot(d); } else if (e.key === " " || e.key === "Enter") { if ((e.target as HTMLElement).closest("button,a")) return; e.preventDefault(); add(); } }; window.addEventListener("keydown", press); return () => window.removeEventListener("keydown", press); });
  if (!r.word) return <Finished right={r.right} of={p.words.length} onAgain={r.again} />;
  const first = want[0] === "3456" ? "Begin with the number sign." : want[0] === "6" ? "Begin with the capital sign." : "";
  return (
    <section aria-label="Write" className="rounded-lg border bg-white p-5 sm:p-8"><Progress at={r.at} of={p.words.length} /><div className="mt-4 text-center"><p className="text-sm text-slate-600">Write in braille</p><p className="text-4xl font-semibold tracking-wide">{r.word}</p><p className="mt-1 min-h-6 text-sm text-slate-600">{!i && first}</p></div>
      <div className="mt-4 flex flex-wrap justify-center gap-1.5">{(p.mirror ? [...want.keys()].reverse() : [...want.keys()]).map((n) => <span key={n} className="rounded-md" style={n === i ? { boxShadow: `0 0 0 2.5px ${COLOUR}` } : undefined}><Cell dots={n < i ? made[n] : n === i ? cell : ""} size={12} mirror={p.mirror} /></span>)}</div>
      <div className="mt-6 flex flex-col items-center gap-4"><Cell dots={cell} size={52} mirror={p.mirror} onDot={dot} label="The cell you are writing" /><div className="flex gap-2"><button className={button} disabled={!cell && !made.length} onClick={() => { if (cell) setCell(""); else setMade(made.slice(0, -1)); setNote(""); }}><Delete size={18} className="mr-2" />Undo</button><button className={`${primary} min-h-12 px-8`} disabled={!cell} onClick={add}>Next cell</button></div>{note && <p role="status" className="max-w-md rounded-md bg-amber-50 p-3 text-center text-[15px] leading-6">{note}</p>}<p className="hidden text-sm text-slate-500 md:block">On a keyboard, use F D S for dots 1 2 3, J K L for dots 4 5 6, and the space bar for the next cell.</p></div>
    </section>
  );
}
