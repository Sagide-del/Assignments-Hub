import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { HORMONES } from "./lesson-data";

const accent = sheetAccent("Biology");
const CURVES: [letter: string, name: string][] = [["A", "Oestrogen"], ["B", "LH"], ["C", "Progesterone"], ["D", "FSH"]];
/** A row leaves blank whatever is marked with an asterisk. */
const STAGES: [stage: string, hormone: string, change: string][] = [["Menstruation", "Oestrogen and progesterone are low", "*The lining breaks down"], ["Follicular phase", "*FSH rises", "A follicle ripens in the ovary"], ["Follicular phase", "Oestrogen rises", "*The lining grows thick again"], ["Ovulation", "*LH surges", "The ovary releases an egg"], ["Luteal phase", "*Progesterone rises", "The lining stays thick"]];
const EGG: [text: string, answer: string][] = [["The corpus luteum breaks down.", "N"], ["The embryo makes hCG.", "F"], ["Progesterone stays high.", "F"], ["The next period starts.", "N"]];
const FACTS: [text: string, answer: string][] = [["Progesterone causes ovulation.", "False"], ["FSH comes from the pituitary gland.", "True"], ["The follicular phase starts on day 1.", "True"], ["LH is highest near day 21.", "False"]];
const EXPLAIN: [question: string, answer: string][] = [["Usually, only one follicle becomes fully ripe. How does oestrogen help cause this?", "It makes the pituitary release less FSH, so the other follicles stop growing."], ["In one cycle, the egg is released on day 16 and is not fertilised. About which day will the next period start? Say why.", "About day 30. The corpus luteum lasts about 14 days, then progesterone falls."]];

/** One A4 page to go with the lesson. */
export function HormonesWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-0.5 text-left", box = { className: "mt-2 rounded-xl px-3 py-2", style: panel(accent) };
  const part = (text: string) => text.startsWith("*") ? <Fill width={190}>{text.slice(1)}</Fill> : text;
  return (
    <div data-worksheet-print className="bg-white leading-snug text-[#101820] [&_h2]:leading-snug [&_li]:leading-snug [&_td]:leading-snug" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Biology worksheet, Grade 11" title="Hormones of the menstrual cycle" instructions="Watch the lesson first. The graph shows a 28-day example." />
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Name the hormone that each curve shows.</h2>
        <div className="mt-1 flex items-center gap-5">
          <img src={HORMONES.files.worksheet} alt="Four hormone curves, A to D, above the thickness of the lining, from day 1 to day 28" width={330} height={186} className="shrink-0" />
          <ol className="space-y-2 text-sm">{CURVES.map(([letter, name]) => <li key={letter}>{letter}. <Fill width={150}>{name}</Fill></li>)}</ol>
        </div>
      </section>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={2} accent={accent} />Complete the table.</h2>
        <table className="mt-2 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Stage</th><th className={cell}>Hormone</th><th className={cell}>What it changes</th></tr></thead><tbody>{STAGES.map(([stage, hormone, change]) => <tr key={stage + change}><td className={cell}>{stage}</td><td className={cell}>{part(hormone)}</td><td className={cell}>{part(change)}</td></tr>)}</tbody></table>
      </section>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Fertilised (F) or not (N)?</h2>
          <table className="mt-1 w-full text-xs"><tbody>{EGG.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}><Fill width={36}>{answer}</Fill></td></tr>)}</tbody></table>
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
