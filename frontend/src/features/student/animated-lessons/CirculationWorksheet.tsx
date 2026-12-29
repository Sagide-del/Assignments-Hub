import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { CIRCULATION } from "./lesson-data";
import points from "./circulation-points.json";

const accent = sheetAccent("Integrated Science");
/** Where each number sits on the 1280 × 720 picture. The point it names comes from the 3D model. */
const PARTS: [name: string, x: number, y: number, at: number[]][] = [["Right atrium", 210, 250, points["right-atrium"]], ["Right ventricle", 210, 590, points["right-ventricle"]], ["Left atrium", 1030, 130, points["left-atrium"]], ["Valve", 1030, 400, points.valve], ["Left ventricle", 1030, 600, points["left-ventricle"]]];
const TRIP: [text: string, given: boolean][] = [["Body", true], ["Right atrium", false], ["Right ventricle", false], ["Lungs", true], ["Left atrium", false], ["Left ventricle", false], ["Body", true]];
const VESSELS: [string, string, string][] = [["Artery", "Away from the heart", "Thick"], ["Vein", "Back to the heart", "Thinner"], ["Capillary", "Between arteries and veins", "One cell thick"]];
const BLOOD: [string, string][] = [["Plasma", "Carries food and wastes"], ["Red blood cells", "Carry oxygen"], ["White blood cells", "Help to fight germs"], ["Platelets", "Help blood to clot"]];
const PULSE: [string, string, string][] = [["Sitting", "36", "72"], ["After walking", "48", "96"], ["After jogging", "61", "122"]];
const HABITS: [string, string][] = [["Activity", "Play football or skip, 60 minutes a day"], ["Food", "Sukuma wiki and fruit, less salt"], ["Drink", "Clean water through the day"]];

/** One A4 page to go with the lesson. */
export function CirculationWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-1 text-left", box = { className: "rounded-xl p-3", style: panel(accent) };
  return (
    <div data-worksheet-print className="bg-white text-[#101820]" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Integrated Science worksheet, Grade 8" title="The circulatory system" instructions="Watch the lesson first. Then answer without looking back." />
      <section {...box} className="mt-3 rounded-xl p-3">
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Name each numbered part. The heart is facing you.</h2>
        <div className="mt-1 flex items-center gap-4">
          <svg viewBox="150 0 940 700" width="330" className="shrink-0" role="img" aria-label="A heart cut open, with five numbered parts"><image href={CIRCULATION.files.worksheet} width="1280" height="720" />
            {PARTS.map(([name, x, y, [toX, toY]], i) => <g key={name}><path d={`M${x} ${y}L${toX} ${toY}`} stroke="#101820" strokeWidth="4" /><circle cx={toX} cy={toY} r="9" fill="#101820" stroke="#fff" strokeWidth="3" /><circle cx={x} cy={y} r="34" fill={accent} /><text x={x} y={y + 14} textAnchor="middle" fontSize="40" fontWeight="700" fill="#fff">{i + 1}</text></g>)}
          </svg>
          <ol className="space-y-3 text-sm">{PARTS.map(([name], i) => <li key={name}>{i + 1}. <Fill width={170}>{name}</Fill></li>)}</ol>
        </div>
      </section>
      <section {...box} className="mt-3 rounded-xl p-3 text-sm">
        <h2 className="font-bold"><Num n={2} accent={accent} />Follow the blood. Write the four chambers in order.</h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">{TRIP.map(([text, given], i) => <span key={i} className="inline-flex items-center gap-2">{i ? <span aria-hidden="true">&rarr;</span> : null}{given ? <b>{text}</b> : <Fill width={92}>{text}</Fill>}</span>)}</p>
      </section>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Compare the vessels.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Vessel</th><th className={cell}>Where blood goes</th><th className={cell}>Wall</th></tr></thead><tbody>{VESSELS.map(([name, way, wall]) => <tr key={name}><td className={cell}>{name}</td><td className={cell}>{name === "Capillary" ? way : <Fill width={100}>{way}</Fill>}</td><td className={cell}><Fill width={62}>{wall}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={4} accent={accent} />What does each part of blood do?</h2>
          <table className="mt-2 w-full text-xs"><tbody>{BLOOD.map(([name, job]) => <tr key={name}><td className={cell}>{name}</td><td className={cell}><Fill width={130}>{job}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={5} accent={accent} />Work out the pulse.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Activity</th><th className={cell}>Taps in 30 seconds</th><th className={cell}>Beats in 1 minute</th></tr></thead><tbody>{PULSE.map(([when, taps, beats]) => <tr key={when}><td className={cell}>{when}</td><td className={cell}>{taps}</td><td className={cell}><Fill width={62}>{beats}</Fill></td></tr>)}</tbody></table>
          <p className="mt-2 text-xs">Why does it go up? {answers ? <b style={{ color: accent }}>The muscles need more oxygen.</b> : <Rule width={118} />}</p>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={6} accent={accent} />Plan for a healthy heart.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Habit</th><th className={cell}>{answers ? "Example" : "What I will do this week"}</th></tr></thead><tbody>{HABITS.map(([habit, plan]) => <tr key={habit}><td className={`${cell} py-2`}>{habit}</td><td className={`${cell} py-2`}><Fill width={170}>{plan}</Fill></td></tr>)}</tbody></table>
        </section>
      </div>
      <p className="mt-2 text-[9px]">Heart picture: Z-Anatomy, derived from BodyParts3D (DBCLS), CC BY-SA 4.0, adapted.</p>
      <SheetFooter />
    </div>
  );
}
