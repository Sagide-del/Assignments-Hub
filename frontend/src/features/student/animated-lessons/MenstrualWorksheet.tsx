import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { MENSTRUAL } from "./lesson-data";
import points from "./menstrual-points.json";

const accent = sheetAccent("Integrated Science");
/** Where each number sits on the 1280 x 720 picture. The point it names comes from the 3D model. */
const PARTS: [name: string, x: number, y: number, at: number[]][] = [["Fallopian tube (oviduct)", 90, 90, points.tubes], ["Uterus (womb)", 390, 400, points.uterus], ["Lining", 890, 400, points.lining], ["Ovary", 1130, 440, points.ovaries], ["Cervix", 890, 560, points.cervix]];
const STAGES: [text: string, order: number][] = [["An ovary releases an egg (ovulation).", 3], ["The lining breaks down and leaves the body (menstruation).", 1], ["The lining stays thick while the egg moves along the tube.", 4], ["The lining grows thick again and an egg gets ready.", 2]];
const DATES: [started: string, next: string, days: string][] = [["5 May", "2 June", "28"], ["10 July", "14 August", "35"]];
const FACTS: [text: string, answer: string][] = [["A period is an illness.", "False"], ["A healthy cycle can be 35 days long.", "True"], ["Counting days always shows ovulation.", "False"], ["Boys should learn about periods too.", "True"]];
const HELP: [challenge: string, help: string][] = [["Cramps", "Warmth, rest, gentle exercise"], ["Irregular periods", "Mark day 1 on a calendar"], ["Very heavy bleeding", "Get a check at a clinic"]];
const PLAN: [question: string, answer: string][] = [["What should be in her kit?", "Clean pads, spare underwear, soap"], ["How often should she change the pad?", "Every 4 to 6 hours"], ["Give one reason to go to a clinic.", "Pain keeps her from school"], ["How can her classmates help?", "Be kind. Never tease."]];

/** One A4 page to go with the lesson. The plan is for a made-up learner, so nobody has to write about themselves. */
export function MenstrualWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-0.5 text-left", box = { className: "rounded-xl px-3 py-2.5", style: panel(accent) };
  return (
    <div data-worksheet-print className="bg-white leading-snug text-[#101820] [&_h2]:leading-snug [&_li]:leading-snug [&_td]:leading-snug" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Integrated Science worksheet, Grade 8" title="The menstrual cycle" instructions="Watch the lesson first. You do not need to write anything about yourself." />
      <section {...box} className="mt-2.5 rounded-xl px-3 py-2.5">
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Name each numbered part. The organs are seen from the front.</h2>
        <div className="mt-1 flex items-center gap-4">
          <svg viewBox="20 0 1240 700" width="285" className="shrink-0" role="img" aria-label="The organs where the cycle happens, with five numbered parts"><image href={MENSTRUAL.files.worksheet} width="1280" height="720" />
            {PARTS.map(([name, x, y, [toX, toY]], i) => <g key={name}><path d={`M${x} ${y}L${toX} ${toY}`} stroke="#101820" strokeWidth="4" /><circle cx={toX} cy={toY} r="9" fill="#101820" stroke="#fff" strokeWidth="3" /><circle cx={x} cy={y} r="36" fill={accent} /><text x={x} y={y + 15} textAnchor="middle" fontSize="42" fontWeight="700" fill="#fff">{i + 1}</text></g>)}
          </svg>
          <ol className="space-y-1.5 text-sm">{PARTS.map(([name], i) => <li key={name}>{i + 1}. <Fill width={160}>{name}</Fill></li>)}</ol>
        </div>
      </section>
      <section {...box} className="mt-2.5 rounded-xl p-3 text-sm">
        <h2 className="font-bold"><Num n={2} accent={accent} />Number the stages from 1 to 4. Stage 1 starts on day 1.</h2>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">{STAGES.map(([text, order]) => <li key={text} className="flex items-center gap-2"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 bg-white font-bold" style={{ borderColor: accent, color: accent }}>{answers ? order : ""}</span>{text}</li>)}</ul>
      </section>
      <div className="mt-2.5 grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Work out each cycle length.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Period started</th><th className={cell}>Next one started</th><th className={cell}>Days</th></tr></thead><tbody>{DATES.map(([from, to, days]) => <tr key={from}><td className={cell}>{from}</td><td className={cell}>{to}</td><td className={cell}><Fill width={50}>{days}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={4} accent={accent} />Write true or false.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{FACTS.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}><Fill width={48}>{answer}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={5} accent={accent} />What can help?</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Challenge</th><th className={cell}>What can help</th></tr></thead><tbody>{HELP.map(([challenge, help]) => <tr key={challenge}><td className={`${cell} py-1.5`}>{challenge}</td><td className={`${cell} py-1.5`}><Fill width={150}>{help}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={6} accent={accent} />Make a plan for Zawadi, aged 13.</h2>
          <ul className="mt-2 space-y-1 text-xs">{PLAN.map(([question, answer]) => <li key={question}>{question}<span className="mt-0.5 block"><Fill width={225}>{answer}</Fill></span></li>)}</ul>
        </section>
      </div>
      <SheetFooter />
    </div>
  );
}
