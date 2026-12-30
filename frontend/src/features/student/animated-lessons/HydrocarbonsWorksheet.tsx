import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { HYDROCARBONS } from "./lesson-data";

const accent = sheetAccent("Chemistry");
const STRUCTURES: [letter: string, name: string, family: string][] = [["A", "Propane", "alkane"], ["B", "Ethene", "alkene"], ["C", "Ethyne", "alkyne"], ["D", "But-1-ene", "alkene"]];
/** A row leaves blank whatever is marked with an asterisk. */
const FORMULAS: [name: string, carbons: string, general: string, formula: string][] = [["Pentane", "5", "CₙH₂ₙ₊₂", "*C₅H₁₂"], ["Propene", "*3", "CₙH₂ₙ", "C₃H₆"], ["*Heptane", "7", "CₙH₂ₙ₊₂", "C₇H₁₆"], ["But-2-yne", "4", "*CₙH₂ₙ₋₂", "C₄H₆"]];
const KINDS: [text: string, answer: string][] = [["Butane", "S"], ["Ethene", "U"], ["Propyne", "U"], ["Hexane", "S"]];
const FACTS: [text: string, answer: string][] = [["A carbon atom makes four bonds.", "True"], ["Ethane turns bromine water colourless.", "False"], ["Members of a homologous series differ by CH₂.", "True"], ["Methane boils at a higher temperature than butane.", "False"]];
const EXPLAIN: [question: string, answer: string][] = [["Two gas jars have lost their labels. One gas is ethane and the other is ethene. How can bromine water show which is which?", "Bubble each gas through bromine water. Ethene turns it from orange to colourless. With ethane it stays orange."], ["At 25 °C, butane is a gas but pentane is a liquid. Explain why.", "Pentane has longer molecules, which attract each other more strongly. It boils at 36 °C, above 25 °C. Butane boils at about 0 °C."]];

/** One A4 page to go with the lesson. */
export function HydrocarbonsWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-0.5 text-left", box = { className: "mt-2 rounded-xl px-3 py-2", style: panel(accent) };
  const part = (text: string) => text.startsWith("*") ? <Fill width={110}>{text.slice(1)}</Fill> : text;
  return (
    <div data-worksheet-print className="bg-white leading-snug text-[#101820] [&_h2]:leading-snug [&_li]:leading-snug [&_td]:leading-snug" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Chemistry worksheet, Grade 11" title="Hydrocarbons: alkanes, alkenes and alkynes" instructions="Watch the lesson first. In the pictures, each line is one bond." />
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Name each hydrocarbon and its family.</h2>
        <div className="mt-1 flex items-center gap-5">
          <img src={HYDROCARBONS.files.worksheet} alt="Four structures, A to D, drawn with every atom and bond" width={330} height={186} className="shrink-0" />
          <ol className="space-y-2 text-sm">{STRUCTURES.map(([letter, name, family]) => <li key={letter}>{letter}. <Fill width={150}>{`${name}, ${family}`}</Fill></li>)}</ol>
        </div>
      </section>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={2} accent={accent} />Complete the table.</h2>
        <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Name</th><th className={cell}>Carbon atoms</th><th className={cell}>General formula</th><th className={cell}>Molecular formula</th></tr></thead><tbody>{FORMULAS.map((row) => <tr key={row[3]}>{row.map((text) => <td key={text} className={cell}>{part(text)}</td>)}</tr>)}</tbody></table>
      </section>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Saturated (S) or unsaturated (U)?</h2>
          <table className="mt-1 w-full text-xs"><tbody>{KINDS.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}><Fill width={36}>{answer}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={4} accent={accent} />Write true or false.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{FACTS.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}><Fill width={48}>{answer}</Fill></td></tr>)}</tbody></table>
        </section>
      </div>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={5} accent={accent} />Explain in your own words.</h2>
        <ol className="mt-1.5 space-y-1.5 text-xs">{EXPLAIN.map(([question, answer]) => <li key={question}>{question}{answers ? <b className="mt-1 block" style={{ color: accent }}>{answer}</b> : <><span className="mt-1 block"><Rule width="100%" /></span><span className="mt-1 block"><Rule width="100%" /></span></>}</li>)}</ol>
      </section>
      <SheetFooter />
    </div>
  );
}
