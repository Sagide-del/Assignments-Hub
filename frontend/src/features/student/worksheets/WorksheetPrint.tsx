import { ColourPicture, FigureArt, Note } from "./WorksheetArt";
import { NOTES, PICTURE, PLAN_FIELDS, type Worksheet } from "./worksheet-data";

const line = "inline-block border-b border-slate-500";

/** One A4 page. Every answer can be written, so it also works in black and white. */
export function WorksheetPrint({ sheet, showAnswers = false }: { sheet: Worksheet; showAnswers?: boolean }) {
  const allSame = sheet.kind === "questions" && sheet.items.every((item) => item.options.join() === sheet.items[0].options.join());
  return (
    <div data-worksheet-print className="bg-white text-[#101820]" style={{ fontFamily: "'Open Sans',Arial,sans-serif" }}>
      <div className="flex items-end justify-between gap-6 text-xs">
        <b>Assignment Hub</b>
        {showAnswers ? <b>Teacher’s answer page</b> : <span>Name <span className={line} style={{ width: 200 }} /> &nbsp; Class <span className={line} style={{ width: 70 }} /> &nbsp; Date <span className={line} style={{ width: 80 }} /></span>}
      </div>
      <div className="mt-3 rounded-xl border-2 px-4 py-3" style={{ borderColor: sheet.accent, background: sheet.wash }}>
        <h1 className="text-2xl font-bold">{sheet.title}</h1>
        <p className="mt-1 text-sm">{sheet.instructions}</p>
      </div>
      {sheet.kind === "colour" ? (
        <>
          <div className="mt-4 grid grid-cols-4 gap-2">
            {NOTES.map((note) => (
              <div key={note.name} className="flex items-center gap-2 rounded-lg border border-slate-400 p-2 text-xs">
                <svg viewBox="0 0 44 64" width="32" height="46" aria-hidden="true"><Note value={note.value} x={17} y={52} /></svg>
                <span><b className="block text-sm">{note.colourName}</b>{note.name}<br />{note.beats}</span>
              </div>
            ))}
          </div>
          <div className="mt-4"><ColourPicture answers={showAnswers ? Object.fromEntries(PICTURE.map((area) => [area.id, String(area.value)])) : {}} /></div>
          <p className="mt-4 text-sm font-semibold">{showAnswers ? "Minims are 2 beats each, so two minims last as long as one semibreve." : "How many minims last as long as one semibreve?"} {showAnswers ? null : <span className={line} style={{ width: 120 }} />}</p>
        </>
      ) : null}
      {sheet.kind === "questions" ? (
        <>
          {allSame ? <p className="mt-3 rounded-lg border border-slate-400 px-3 py-2 text-sm"><b>Choose from:</b> {sheet.items[0].options.join(" · ")}</p> : null}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {sheet.items.map((item, i) => (
              <div key={item.id} className="rounded-xl border border-slate-400 px-3 py-2 text-sm" style={{ breakInside: "avoid" }}>
                <p className="font-semibold">{i + 1}. {item.prompt}</p>
                {item.figure ? <div className="mx-auto mt-1" style={{ width: item.figure.kind === "steps" ? "100%" : item.figure.kind === "bar" ? 300 : sheet.items.length > 6 ? 150 : 172 }}>{item.figure.kind === "steps" ? <PrintSteps steps={item.figure.steps} accent={sheet.accent} /> : <FigureArt figure={item.figure} accent={sheet.accent} />}</div> : null}
                {allSame ? null : <p className="mt-1.5 text-xs">{item.options.join(" · ")}</p>}
                {showAnswers ? <p className="mt-1.5"><b>{item.answer}</b> <span className="text-xs">{item.why}</span></p> : <p className="mt-3">Answer <span className={line} style={{ width: 200 }}>&nbsp;</span></p>}
              </div>
            ))}
            {sheet.draw ? (
              <div className="flex flex-col rounded-xl border border-slate-400 px-3 py-2 text-sm">
                <p className="font-semibold">{sheet.items.length + 1}. {showAnswers ? "Own formation" : "Draw 8 dancers in your own formation"}</p>
                {showAnswers ? <p className="mt-1.5 text-xs">Check that all 8 dancers are shown and have room to move.</p> : <div className="mt-2 flex-1 rounded-lg border-2 border-dashed border-slate-400" />}
              </div>
            ) : null}
          </div>
        </>
      ) : null}
      {sheet.kind === "plan" ? (
        <>
          <p className="mt-5 text-sm font-semibold">Name of my dance <span className={line} style={{ width: 300 }} /></p>
          {[1, 2, 3, 4].map((part) => (
            <div key={part} className="mt-3 flex gap-4 rounded-xl border-2 p-3" style={{ borderColor: sheet.accent, breakInside: "avoid" }}>
              <div className="w-28 shrink-0"><b className="text-sm">Counts</b><p className="mt-1 text-lg font-bold" style={{ color: sheet.accent }}>{part * 4 - 3} {part * 4 - 2} {part * 4 - 1} {part * 4}</p></div>
              <div className="flex-1 space-y-1.5 text-sm">{PLAN_FIELDS.map((field) => <p key={field.key}><b>{field.label}:</b> {field.options.map((option) => <span key={option} className="mr-3 inline-block"><span className="mr-1 inline-block h-3 w-3 border border-slate-700" />{option}</span>)}</p>)}</div>
              <div className="h-28 w-40 shrink-0 rounded-lg border border-dashed border-slate-500 p-1 text-[10px]">Draw the formation</div>
            </div>
          ))}
          <p className="mt-4 text-sm font-semibold">Music or song I will use <span className={line} style={{ width: 280 }} /></p>
          <p className="mt-4 text-sm font-semibold">After performing: what worked, and what will I change?</p>
          <div className="mt-6 border-b border-slate-500" /><div className="mt-7 border-b border-slate-500" />
        </>
      ) : null}
      <p className="mt-3 text-[10px] text-slate-600">assignmenthub.co.ke</p>
    </div>
  );
}

function PrintSteps({ steps, accent }: { steps: (string | null)[]; accent: string }) {
  return (
    <div className="grid grid-cols-4 gap-1">
      {steps.map((step, i) => <span key={i} className="rounded border border-slate-500 py-0.5 text-center text-xs"><b style={{ color: accent }}>{i + 1}</b> {step ?? "____"}</span>)}
    </div>
  );
}
