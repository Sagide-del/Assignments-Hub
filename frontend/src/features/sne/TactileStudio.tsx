import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CircleDashed, Eye, EyeOff, Hand, Lightbulb, PencilRuler, Printer, Save } from "lucide-react";
import { apiErrorMessage } from "../../api/axios";
import { PageHeader } from "../../components/ui/Saas";
import { AssignmentHubWordmark } from "../../components/ui/Logo";
import { useAuthStore } from "../../store/auth.store";
import { button, field, primary, useOwnDocuments } from "../trainee/use-own-documents";
import { DIAGRAMS, PAGE, type Diagram, type Part } from "./diagrams";
import { Drawing, Textures } from "./Drawing";
import { AGES, MATERIALS, SOURCE, STYLES, check, labelText, printCopy, type Choice, type Design } from "./rules";
import { TouchTest } from "./TouchTest";

const DOC = "Tactile diagram: ";
type Saved = { id: string; designs: Record<string, Design> };
/** Designs stay on this device, one for each diagram and person. */
function useDesigns() {
  const key = `tactile-studio:${useAuthStore((s) => s.user?.id)}`;
  const [state, setState] = useState<Saved>(() => { try { const s = JSON.parse(localStorage.getItem(key) ?? "") as Saved; if (DIAGRAMS.some((d) => d.id === s.id)) return s; } catch { /* first visit, or storage is blocked */ } return { id: DIAGRAMS[0].id, designs: {} }; });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* storage is blocked */ } }, [key, state]);
  return [state, setState] as const;
}

export function TactileStudio() {
  const [state, setState] = useDesigns(), diagram = DIAGRAMS.find((d) => d.id === state.id)!, design = state.designs[diagram.id] ?? printCopy(diagram);
  const [mode, setMode] = useState<"design" | "touch" | "print">("design"), [picked, setPicked] = useState<string | null>(null), [checked, setChecked] = useState(false), [words, setWords] = useState(true), [touch, setTouch] = useState("");
  const change = (d: Partial<Design>) => { setTouch(""); setState((s) => ({ ...s, designs: { ...s.designs, [diagram.id]: { ...(s.designs[diagram.id] ?? printCopy(diagram)), ...d } } })); };
  const part = (id: string, d: Partial<Choice>) => change({ parts: { ...design.parts, [id]: { ...design.parts[id], ...d } } });
  const open = (id: string) => { setState((s) => ({ ...s, id })); setPicked(null); setChecked(false); setMode("design"); setTouch(""); };
  const result = check(diagram, design), fixes = result.findings.filter((f) => f.level === "fix").length, total = result.passed.length + new Set(result.findings.map((f) => f.id.split("-")[0])).size;
  const ready = fixes === 0;
  const tab = (key: typeof mode, label: string, icon: ReactNode) => (
    <button role="tab" aria-selected={mode === key} onClick={() => setMode(key)} className={`flex min-h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-1 text-sm font-semibold sm:px-3 ${mode === key ? "bg-[#101820] text-white" : "text-slate-600 hover:bg-slate-100"}`}>{icon}{label}</button>
  );
  return (
    <div className="space-y-5">
      <PageHeader title="Tactile Graphics Lab" meta="Turn a print picture into a diagram a blind learner can read by touch." />
      <ul aria-label="Choose a diagram" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {DIAGRAMS.map((d) => {
          const on = d.id === diagram.id, done = state.designs[d.id] && !check(d, state.designs[d.id]).findings.some((f) => f.level === "fix");
          return (
            <li key={d.id}>
              <button aria-pressed={on} onClick={() => open(d.id)} className={`h-full w-full overflow-hidden rounded-xl border bg-white text-left ${on ? "border-[#101820] ring-2 ring-[#B5E61D]" : "hover:border-slate-400"}`}>
                <Drawing id={`thumb-${d.id}`} diagram={d} design={{ ...printCopy(d), parts: Object.fromEntries(d.parts.map((p) => [p.id, { ...printCopy(d).parts[p.id], x: 900 }])) }} className="block w-full border-b" aria-hidden />
                <span className="block p-3"><span className="block text-sm font-semibold leading-snug">{d.title}</span><span className="mt-1 flex items-center gap-1 text-xs text-slate-500">{done ? <><Check size={14} className="text-[#5f7d00]" />Passes the checks</> : d.subject}</span></span>
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-label="The learner's task" className="grid gap-3 rounded-xl border-l-4 border-l-[#B5E61D] bg-white p-4 shadow-sm md:grid-cols-[1fr_1fr_auto] md:items-center">
        <div><h2 className="font-semibold">What the picture is for</h2><p className="mt-1 text-sm text-slate-600">{diagram.purpose}</p></div>
        <div><h3 className="text-sm font-semibold">The learner must answer</h3><ul className="mt-1 list-disc pl-5 text-sm text-slate-600">{diagram.questions.map((q) => <li key={q}>{q}</li>)}</ul></div>
        <label className="text-sm font-medium">Learner<select className={`${field} min-h-11`} value={design.age} onChange={(e) => change({ age: e.target.value as Design["age"] })}>{AGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </section>

      <div role="tablist" aria-label="Studio steps" className="flex gap-1 rounded-xl border bg-white p-1">
        {tab("design", "Design", <PencilRuler size={17} />)}{tab("touch", "Touch test", <Hand size={17} />)}{tab("print", "Make it", <Printer size={17} />)}
      </div>

      {mode === "design" ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-4">
            <Board diagram={diagram} design={design} words={words} setWords={setWords} picked={picked} pick={setPicked} part={part} />
            <PageSettings diagram={diagram} design={design} change={change} />
            <Checks result={result} total={total} checked={checked} onCheck={() => setChecked(true)} onPick={(id) => { setPicked(id); document.getElementById(`part-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }); }} />
          </div>
          <Parts diagram={diagram} design={design} picked={picked} pick={setPicked} part={part} checked={checked} />
        </div>
      ) : mode === "touch" ? (
        diagram.parts.every((p) => !p.need || !p.label || (design.parts[p.id].keep && design.parts[p.id].style)) ? (
          <div className="mx-auto max-w-4xl"><TouchTest key={diagram.id} diagram={diagram} design={design} onDone={setTouch} /></div>
        ) : <Empty text="Give every part the learner needs a texture first. A flat picture has nothing to feel." action={<button className={primary} onClick={() => setMode("design")}>Go to design</button>} />
      ) : <MakeIt diagram={diagram} design={design} ready={ready} fixes={fixes} touch={touch} onDesign={() => { setMode("design"); setChecked(true); }} />}
      <p className="text-xs leading-5 text-slate-500">Measurements follow the {SOURCE}. Section numbers are shown so you can read more. This studio is not endorsed by the Authority. Kenyan schools may use other braille formats, so check with your tutor.</p>
    </div>
  );
}

function Empty({ text, action }: { text: string; action: ReactNode }) {
  return <div className="rounded-xl border bg-white p-8 text-center"><p className="mx-auto mb-4 max-w-md text-sm text-slate-600">{text}</p>{action}</div>;
}

type PartSetter = (id: string, d: Partial<Choice>) => void;
function Board({ diagram, design, words, setWords, picked, pick, part }: { diagram: Diagram; design: Design; words: boolean; setWords: (v: boolean) => void; picked: string | null; pick: (id: string | null) => void; part: PartSetter }) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const at = (e: PointerEvent) => { const b = svg.current!.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * PAGE.w, ((e.clientY - b.top) / b.height) * PAGE.h]; };
  const chosen = diagram.parts.find((p) => p.id === picked && p.label && design.parts[p.id].keep);
  const nudge = (x: number, y: number) => chosen && part(chosen.id, { x: design.parts[chosen.id].x + x, y: design.parts[chosen.id].y + y });
  const arrow = (label: string, icon: ReactNode, x: number, y: number) => <button className="grid h-11 w-11 place-items-center rounded-lg border bg-white" aria-label={`Move label ${label}`} onClick={() => nudge(x, y)}>{icon}</button>;
  return (
    <section aria-label="Drawing" className="overflow-hidden rounded-xl border bg-white">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2">
        <p className="text-sm text-slate-600">{chosen ? <>Drag the label for <b className="text-[#101820]">{chosen.name}</b>, or use the arrows</> : "Tap a part to change it. Drag a label to move it."}</p>
        <button className="flex min-h-11 shrink-0 items-center gap-2 text-sm font-medium" aria-pressed={words} onClick={() => setWords(!words)}>{words ? <EyeOff size={17} /> : <Eye size={17} />}<span className="max-sm:sr-only">{words ? "Hide print words" : "Show print words"}</span></button>
      </div>
      <Drawing ref={svg} id="board" diagram={diagram} design={design} words={words} picked={picked} className="block w-full select-none" role="img" aria-label={`${diagram.title}. Use the list of parts to change it.`}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const [x, y] = at(e); part(d.id, { x: Math.round((x - d.dx) * 2) / 2, y: Math.round((y - d.dy) * 2) / 2 }); }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
        partProps={(p) => ({ onClick: () => pick(p.id), style: { cursor: "pointer" }, opacity: picked && picked !== p.id ? 0.55 : 1 })}
        labelProps={(p) => ({ style: { cursor: "grab", touchAction: "none" }, onPointerDown: (e) => { const [x, y] = at(e), c = design.parts[p.id]; drag.current = { id: p.id, dx: x - c.x, dy: y - c.y }; pick(p.id); svg.current!.setPointerCapture(e.pointerId); } })} />
      {chosen && <div className="flex items-center justify-center gap-2 border-t bg-slate-50 p-2">{arrow("left", <ArrowLeft size={18} />, -2, 0)}{arrow("up", <ArrowUp size={18} />, 0, -2)}{arrow("down", <ArrowDown size={18} />, 0, 2)}{arrow("right", <ArrowRight size={18} />, 2, 0)}<button className={`${button} ml-2`} onClick={() => pick(null)}>Done</button></div>}
    </section>
  );
}

function PageSettings({ diagram, design, change }: { diagram: Diagram; design: Design; change: (d: Partial<Design>) => void }) {
  return (
    <section aria-label="Page settings" className="grid gap-4 rounded-xl border bg-white p-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Size of the drawing <span className="font-normal text-slate-500">{Math.round(design.scale * 100)}%</span><input type="range" className="mt-2 h-8 w-full accent-[#101820]" min={0.5} max={1.1} step={0.05} value={design.scale} onChange={(e) => change({ scale: Number(e.target.value) })} /></label>
      {diagram.touching.length > 0 && <label className="text-sm font-medium">Space between areas <span className="font-normal text-slate-500">{design.gap} mm</span><input type="range" className="mt-2 h-8 w-full accent-[#101820]" min={0} max={6} step={0.5} value={design.gap} onChange={(e) => change({ gap: Number(e.target.value) })} /></label>}
      <label className="flex min-h-11 items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-[#101820]" checked={design.corner} onChange={(e) => change({ corner: e.target.checked })} />Cut off the top right corner</label>
      <label className="text-sm font-medium sm:col-span-2">Reading note for the learner<textarea className={field} rows={2} maxLength={600} placeholder="What does the picture show? What did you leave out?" value={design.note} onChange={(e) => change({ note: e.target.value })} /></label>
    </section>
  );
}

function Swatch({ kind, style }: { kind: Part["kind"]; style: string }) {
  const id = `sw-${kind}-${style.replace(" ", "-")}`;
  return (
    <svg viewBox="0 0 30 16" className="h-8 w-full" aria-hidden>
      <Textures id={id} />
      {kind === "area" ? <rect x="1" y="1" width="28" height="14" fill={style === "smooth" ? "#fff" : `url(#${id}-${style.replace(" ", "-")})`} stroke="#111" strokeWidth="1" />
        : kind === "line" ? <path d="M2 8H28" stroke="#111" strokeWidth={style === "thin" ? 0.9 : 2.2} strokeLinecap={style === "dotted" ? "round" : "butt"} strokeDasharray={style === "dashed" ? "6 3" : style === "dotted" ? "0.1 3.6" : undefined} />
          : style === "square" ? <rect x="10" y="3" width="10" height="10" /> : style === "triangle" ? <path d="M15 2L21 13H9Z" /> : <circle cx="15" cy="8" r="5.5" />}
    </svg>
  );
}

function Parts({ diagram, design, picked, pick, part, checked }: { diagram: Diagram; design: Design; picked: string | null; pick: (id: string | null) => void; part: PartSetter; checked: boolean }) {
  return (
    <section aria-label="Parts of the picture" className="rounded-xl border bg-white">
      <div className="border-b p-4"><h2 className="font-semibold">Parts of the picture</h2><p className="mt-1 text-sm text-slate-600">Keep only what the learner needs, then choose how it feels.</p></div>
      <ul className="divide-y">
        {diagram.parts.map((p) => {
          const c = design.parts[p.id], on = picked === p.id;
          return (
            <li key={p.id} id={`part-${p.id}`} className={on ? "bg-[#f7fbea]" : ""}>
              <div className="flex items-center gap-2 px-4 py-2">
                <button className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={on} disabled={!c.keep} onClick={() => pick(on ? null : p.id)}>
                  <span className="w-10 shrink-0">{c.keep && c.style ? <Swatch kind={p.kind} style={c.style} /> : <CircleDashed size={22} className="mx-auto text-slate-400" />}</span>
                  <span className={`min-w-0 text-sm font-medium ${c.keep ? "" : "text-slate-400 "}`}>{p.name}<span className="block text-xs font-normal text-slate-500">{!c.keep ? "Left out" : c.style ?? "No texture yet"}</span></span>
                </button>
                <button className={button} aria-label={`${c.keep ? "Leave out" : "Keep"} ${p.name}`} onClick={() => { part(p.id, { keep: !c.keep }); if (on) pick(null); }}>{c.keep ? "Leave out" : "Keep"}</button>
              </div>
              {on && c.keep && (
                <div className="space-y-4 px-4 pb-4">
                  <fieldset><legend className="text-sm font-medium">How it feels</legend>
                    <div className="mt-2 grid grid-cols-3 gap-2">{STYLES[p.kind].map((s) => (
                      <button key={s} type="button" aria-pressed={c.style === s} onClick={() => part(p.id, { style: s })} className={`rounded-lg border bg-white p-2 text-xs font-medium ${c.style === s ? "border-[#101820] ring-2 ring-[#B5E61D]" : ""}`}><Swatch kind={p.kind} style={s} /><span className="mt-1 block">{s}</span></button>
                    ))}</div>
                  </fieldset>
                  {p.label && (
                    <fieldset><legend className="text-sm font-medium">Braille label</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {(p.key ? (["word", "key"] as const) : (["word"] as const)).map((k) => <button key={k} type="button" aria-pressed={c.label === k} onClick={() => part(p.id, { label: k })} className={`${button} ${c.label === k ? "!border-[#101820] bg-slate-100" : ""}`}>{k === "word" ? "Full word" : `Key: ${p.key}`}</button>)}
                        <label className="flex min-h-11 items-center gap-2 px-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[#101820]" checked={c.lead} onChange={(e) => part(p.id, { lead: e.target.checked })} />Lead line</label>
                      </div>
                    </fieldset>
                  )}
                  {checked && <p className="flex gap-2 text-sm text-slate-600"><Lightbulb size={17} className="mt-0.5 shrink-0 text-[#5f7d00]" />{p.why}</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Checks({ result, total, checked, onCheck, onPick }: { result: ReturnType<typeof check>; total: number; checked: boolean; onCheck: () => void; onPick: (id: string) => void }) {
  const fixes = result.findings.filter((f) => f.level === "fix").length;
  if (!checked) return (
    <section aria-label="Check my design" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
      <p className="min-w-0 flex-1 text-sm text-slate-600">Make your own decisions first. Then measure the design against the standard.</p>
      <button className={primary} onClick={onCheck}>Check my design</button>
    </section>
  );
  return (
    <section aria-label="Design checks" className="rounded-xl border bg-white">
      <div className="flex items-center gap-4 border-b p-4">
        <p className="text-3xl font-semibold tabular-nums">{result.passed.length}<span className="text-lg text-slate-400"> of {total}</span></p>
        <div className="min-w-0 flex-1"><h2 className="font-semibold">{fixes ? `${fixes} ${fixes === 1 ? "thing" : "things"} to fix` : "The measurements are right"}</h2>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-[#5f7d00] transition-all" style={{ width: `${(result.passed.length / total) * 100}%` }} /></div></div>
      </div>
      <ul className="divide-y" aria-live="polite">
        {result.findings.map((f) => (
          <li key={f.id}><button disabled={!f.part} onClick={() => f.part && onPick(f.part)} className="flex w-full gap-3 p-4 text-left text-sm enabled:hover:bg-slate-50">
            {f.level === "fix" ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-label="Fix" /> : <Lightbulb size={18} className="mt-0.5 shrink-0 text-slate-500" aria-label="Could be better" />}
            <span><span className="block font-semibold">{f.title}</span><span className="text-slate-600">{f.detail}</span><span className="ml-1 whitespace-nowrap text-xs text-slate-400">{f.section ? `Section ${f.section}` : "Good practice"}</span></span>
          </button></li>
        ))}
        {result.passed.map((t) => <li key={t} className="flex gap-3 px-4 py-3 text-sm text-slate-600"><Check size={18} className="shrink-0 text-[#5f7d00]" aria-label="Passed" />{t}</li>)}
      </ul>
      {!fixes && <p className="border-t bg-[#f7fbea] p-4 text-sm">A computer can measure a diagram, but it cannot feel one. Ask someone who reads braille to check it by touch before a learner uses it.</p>}
    </section>
  );
}

function MakeIt({ diagram, design, ready, fixes, touch, onDesign }: { diagram: Diagram; design: Design; ready: boolean; fixes: number; touch: string; onDesign: () => void }) {
  const { save } = useOwnDocuments(DOC), kept = diagram.parts.filter((p) => design.parts[p.id].keep && design.parts[p.id].style), out = diagram.parts.filter((p) => !design.parts[p.id].keep);
  const keep = () => save.mutate({ type_code: "TEACHING_AIDS", title: DOC + diagram.title, body: [
    `## Purpose\n${diagram.purpose}`, `## Questions\n${diagram.questions.map((q) => `- ${q}`).join("\n")}`,
    `## Parts and materials\n${kept.map((p) => `- ${p.name}: ${design.parts[p.id].style}. ${MATERIALS[design.parts[p.id].style!]}.${p.label ? ` Braille label: ${labelText(p, design.parts[p.id])}.` : ""}`).join("\n")}`,
    out.length ? `## Left out\n${out.map((p) => `- ${p.name}: ${p.why}`).join("\n")}` : "", design.note.trim() ? `## Reading note\n${design.note.trim()}` : "",
    `## Checks\n${ready ? "All measurements passed." : `${fixes} still to fix.`}${touch ? ` ${touch}` : ""} Not yet checked by a braille reader.`,
  ].filter(Boolean).join("\n\n") });
  const rows = [...new Map(kept.map((p) => [design.parts[p.id].style!, p])).entries()];
  return (
    <div className="space-y-5">
      {!ready && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"><p>{fixes} {fixes === 1 ? "thing" : "things"} still to fix. A learner may not be able to read this yet.</p><button className={button} onClick={onDesign}>See what to fix</button></div>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="overflow-hidden rounded-xl border bg-white"><Drawing id="final" diagram={diagram} design={design} className="block w-full" role="img" aria-label={`Finished design: ${diagram.title}`} /></section>
        <section className="space-y-4 rounded-xl border bg-white p-4">
          <h2 className="font-semibold">Ways to make it</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600"><li><b className="text-[#101820]">Swell paper.</b> Copy page 1 onto swell paper and heat it in a fuser. The black parts rise.</li><li><b className="text-[#101820]">By hand from behind.</b> Use page 2. It is reversed, so the marks come out the right way round on the front.</li><li><b className="text-[#101820]">Local materials.</b> Glue the materials on page 3 onto page 1.</li></ol>
          <button className={`${primary} w-full`} onClick={() => window.print()}><Printer size={17} className="mr-2" />Print or save as PDF</button>
          <button className={`${button} w-full`} disabled={save.isPending} onClick={keep}><Save size={17} className="mr-2" />{save.isPending ? "Saving…" : "Save plan to My documents"}</button>
          {save.isSuccess && <p role="status" className="text-sm">Saved to My documents.</p>}
          {save.error && <p role="alert" className="text-sm text-red-700">{apiErrorMessage(save.error, "Your plan could not be saved.")}</p>}
          <p className="text-xs leading-5 text-slate-500">Print at 100% size on A4, or the braille will be too small to read.</p>
        </section>
      </div>
      {createPortal(
        <div className="tactile-print">
          <style>{"@media screen{.tactile-print{display:none}}@media print{@page{size:297mm 210mm;margin:0}body>*:not(.tactile-print){display:none!important}.tactile-print{-webkit-print-color-adjust:exact;print-color-adjust:exact}.tactile-sheet{width:297mm;height:209mm;overflow:hidden;break-after:page}.tactile-sheet:last-child{break-after:auto}}"}</style>
          <div className="tactile-sheet"><Drawing id="p1" diagram={diagram} design={design} width="297mm" height="210mm" /></div>
          <div className="tactile-sheet"><Drawing id="p2" diagram={diagram} design={design} mirror width="297mm" height="210mm" /></div>
          <div className="tactile-sheet" style={{ padding: "12mm", background: "#fff", color: "#101820" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.2mm solid #B5E61D", paddingBottom: "4mm" }}><div><p style={{ fontSize: "9pt", color: "#476000", fontWeight: 700 }}>Tactile Graphics Lab, making guide</p><h2 style={{ fontSize: "20pt", fontWeight: 700 }}>{diagram.title}</h2></div><AssignmentHubWordmark size="md" /></div>
            <div style={{ display: "grid", gridTemplateColumns: "1.35fr 1fr", gap: "8mm", marginTop: "5mm", fontSize: "10pt", lineHeight: 1.45 }}>
              <div><h3 style={{ fontWeight: 700, fontSize: "12pt" }}>What to use</h3><table style={{ width: "100%", marginTop: "2mm" }}><tbody>{rows.map(([style, p]) => <tr key={p.kind + style} style={{ borderBottom: "0.2mm solid #cbd5e1" }}><td style={{ width: "24mm", padding: "1.5mm 0" }}><Swatch kind={p.kind} style={style} /></td><td style={{ padding: "1.5mm 3mm" }}><b>{kept.filter((q) => design.parts[q.id].style === style).map((q) => q.name).join(", ")}</b><br />{MATERIALS[style]}</td></tr>)}</tbody></table></div>
              <div style={{ background: "#f7fbea", borderRadius: "3mm", padding: "5mm" }}>
                <h3 style={{ fontWeight: 700 }}>The learner must answer</h3><ul style={{ listStyle: "disc", paddingLeft: "5mm" }}>{diagram.questions.map((q) => <li key={q}>{q}</li>)}</ul>
                {design.note.trim() && <><h3 style={{ fontWeight: 700, marginTop: "4mm" }}>Reading note</h3><p>{design.note}</p></>}
                {!!kept.filter((p) => design.parts[p.id].label === "key").length && <><h3 style={{ fontWeight: 700, marginTop: "4mm" }}>Key</h3><p>{kept.filter((p) => design.parts[p.id].label === "key").map((p) => `${p.key} is ${p.name}`).join(", ")}</p></>}
                <h3 style={{ fontWeight: 700, marginTop: "4mm" }}>Before a learner uses it</h3><ul style={{ listStyle: "none" }}>{["Cut off the top right corner", "Feel for sharp edges and loose pieces", "Keep small pieces away from young children", "Ask a braille reader to check it by touch"].map((t) => <li key={t}>☐ {t}</li>)}</ul>
              </div>
            </div>
          </div>
        </div>, document.body)}
    </div>
  );
}
