import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { CELL_FILES } from "./lesson-data";
import points from "./cell-points.json";

const accent = sheetAccent("Integrated Science");
/** Where each number sits on the 1280 × 720 picture. The point it names comes from the 3D model. */
const PARTS: [name: string, x: number, y: number, at: number[]][] = [["Cell wall", 150, 130, points.wall], ["Nucleus", 150, 300, points.nucleus], ["Cell membrane", 150, 470, points.membrane], ["Chloroplast", 1130, 130, points.chloroplast], ["Vacuole", 1130, 300, points.vacuole], ["Cytoplasm", 1130, 600, points.cytoplasm]];
const COMPARE: [string, string, string][] = [["Cell membrane", "Yes", "Yes"], ["Cell wall", "Yes", "No"], ["Nucleus", "Yes", "Yes"], ["One large vacuole", "Yes", "No"], ["Chloroplasts", "In green parts", "No"]];
const LENSES: [string, string, string][] = [["×10", "×4", "×40"], ["×10", "×10", "×100"], ["×10", "×40", "×400"], ["×5", "×40", "×200"]];

/** One A4 page to go with the lesson. */
export function CellWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-1 text-left";
  return (
    <div data-worksheet-print className="bg-white text-[#101820]" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Integrated Science worksheet, Grade 8" title="The cell" instructions="Watch the lesson first. Then answer without looking back." />
      <section className="mt-3 rounded-xl p-3" style={panel(accent)}>
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Name each part of this plant cell from a leaf.</h2>
        <div className="mt-1 flex items-center gap-4">
          <svg viewBox="110 30 1060 650" width="370" className="shrink-0" role="img" aria-label="A plant cell with six numbered parts"><image href={CELL_FILES.worksheet} width="1280" height="720" />
            {PARTS.map(([name, x, y, [toX, toY]], i) => <g key={name}><path d={`M${x} ${y}L${toX} ${toY}`} stroke="#101820" strokeWidth="4" /><circle cx={toX} cy={toY} r="9" fill="#101820" stroke="#fff" strokeWidth="3" /><circle cx={x} cy={y} r="34" fill={accent} /><text x={x} y={y + 14} textAnchor="middle" fontSize="40" fontWeight="700" fill="#fff">{i + 1}</text></g>)}
          </svg>
          <ol className="space-y-2 text-sm">{PARTS.map(([name], i) => <li key={name}>{i + 1}. <Fill width={150}>{name}</Fill></li>)}</ol>
        </div>
      </section>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <section className="rounded-xl p-3" style={panel(accent)}>
          <h2 className="font-bold"><Num n={2} accent={accent} />Write Yes or No.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Part</th><th className={cell}>Plant cell</th><th className={cell}>Animal cell</th></tr></thead><tbody>{COMPARE.map(([part, plant, animal]) => <tr key={part}><td className={cell}>{part}</td><td className={cell}><Fill width={56}>{plant}</Fill></td><td className={cell}><Fill width={56}>{animal}</Fill></td></tr>)}</tbody></table>
        </section>
        <section className="rounded-xl p-3" style={panel(accent)}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Work out the magnification.</h2>
          <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Eyepiece</th><th className={cell}>Objective</th><th className={cell}>Magnification</th></tr></thead><tbody>{LENSES.map(([eye, objective, total]) => <tr key={eye + objective}><td className={cell}>{eye}</td><td className={cell}>{objective}</td><td className={cell}><Fill width={70}>{total}</Fill></td></tr>)}</tbody></table>
        </section>
      </div>
      <section className="mt-3 rounded-xl p-3 text-sm" style={panel(accent)}>
        <h2 className="font-bold"><Num n={4} accent={accent} />Why do you lower the cover slip slowly, one edge first?</h2>
        {answers ? <p className="mt-2 font-semibold" style={{ color: accent }}>To keep air bubbles out of the slide.</p> : <p className="mt-2"><Rule width="100%" /></p>}
      </section>
      <section className="mt-3 rounded-xl p-3 text-sm" style={panel(accent)}>
        <h2 className="font-bold"><Num n={5} accent={accent} />Draw an animal cell. Label three parts.</h2>
        {answers ? <p className="mt-2 font-semibold" style={{ color: accent }}>A rounded or uneven shape with the cell membrane, cytoplasm and nucleus labelled. It has no cell wall and no chloroplasts.</p> : <div style={{ height: 105 }} />}
      </section>
      <SheetFooter />
    </div>
  );
}
