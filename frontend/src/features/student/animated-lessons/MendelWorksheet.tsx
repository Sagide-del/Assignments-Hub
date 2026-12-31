import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { MENDEL } from "./lesson-data";

const accent = sheetAccent("Biology");
const PEAS: [letter: string, phenotype: string, genotypes: string][] = [["A", "Round", "RR or Rr"], ["B", "Wrinkled", "rr"]];
const WORDS: [meaning: string, word: string][] = [["One of the different forms of a gene", "Allele"], ["The alleles that an organism has", "Genotype"], ["The characteristic that you can see", "Phenotype"], ["Having two different alleles of a gene", "Heterozygous"]];
const SQUARE: [gamete: string, first: string, second: string][] = [["r", "Rr", "rr"], ["r", "Rr", "rr"]];
const FACTS: [text: string, answer: string][] = [["The two alleles separate when gametes form.", "True"], ["Two wrinkled peas can have round offspring.", "False"], ["RR × rr gives only Rr offspring.", "True"], ["A recessive allele shows with one copy.", "False"]];
const EXPLAIN: [question: string, answer: string][] = [["Two heterozygous round pea plants produce 400 peas. About how many do you expect to be wrinkled? Show how you know.", "About 100. Rr × Rr gives a ratio of 3 : 1, so one quarter are wrinkled, and 400 ÷ 4 = 100. The real number may differ a little."], ["A farmer has a round pea. How can the farmer find out if it is RR or Rr?", "Grow it and cross the plant with a wrinkled one (rr). Any wrinkled offspring show that it is Rr. If there are many offspring and all are round, it is almost certainly RR."]];

/** One A4 page to go with the lesson. */
export function MendelWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-0.5 text-left", box = { className: "mt-2 rounded-xl px-3 py-2", style: panel(accent) }, square = "h-9 w-16 border border-slate-400 text-center text-base";
  return (
    <div data-worksheet-print className="bg-white leading-snug text-[#101820] [&_h2]:leading-snug [&_li]:leading-snug [&_td]:leading-snug" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Biology worksheet, Grade 12" title="Mendel's first law" instructions="Watch the lesson first. R is the allele for round peas and r is the allele for wrinkled peas." />
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />Look at each pea. Write its phenotype and every genotype it could have.</h2>
        <div className="mt-1 flex items-center gap-5">
          <img src={MENDEL.files.worksheet} alt="Pea A is smooth. Pea B has deep folds." width={220} height={110} className="shrink-0" />
          <table className="text-xs"><thead><tr style={washed(accent)}><th className={cell}>Pea</th><th className={cell}>Phenotype</th><th className={cell}>Genotypes</th></tr></thead><tbody>{PEAS.map(([letter, phenotype, genotypes]) => <tr key={letter}><td className={cell}>{letter}</td><td className={cell}><Fill width={100}>{phenotype}</Fill></td><td className={cell}><Fill width={110}>{genotypes}</Fill></td></tr>)}</tbody></table>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={2} accent={accent} />Write the correct word.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{WORDS.map(([meaning, word]) => <tr key={word}><td className={cell}>{meaning}</td><td className={cell}><Fill width={90}>{word}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Write true or false.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{FACTS.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}><Fill width={48}>{answer}</Fill></td></tr>)}</tbody></table>
        </section>
      </div>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={4} accent={accent} />Complete the Punnett square for Rr × rr. Then write the ratios.</h2>
        <div className="mt-1.5 flex items-center gap-8">
          <table className="shrink-0"><tbody><tr><td className={square} /><th className={square} style={washed(accent)}>R</th><th className={square} style={washed(accent)}>r</th></tr>{SQUARE.map(([gamete, first, second], row) => <tr key={row}><th className={square} style={washed(accent)}>{gamete}</th>{[first, second].map((genotype) => <td key={genotype} className={square}>{answers ? <b style={{ color: accent }}>{genotype}</b> : null}</td>)}</tr>)}</tbody></table>
          <ul className="space-y-2.5 text-xs"><li>Genotypic ratio: <Fill width={170}>1 Rr : 1 rr</Fill></li><li>Phenotypic ratio: <Fill width={170}>1 round : 1 wrinkled</Fill></li></ul>
        </div>
      </section>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={5} accent={accent} />Explain in your own words.</h2>
        <ol className="mt-1.5 space-y-1.5 text-xs">{EXPLAIN.map(([question, answer]) => <li key={question}>{question}{answers ? <b className="mt-1 block" style={{ color: accent }}>{answer}</b> : <><span className="mt-1 block"><Rule width="100%" /></span><span className="mt-1 block"><Rule width="100%" /></span></>}</li>)}</ol>
      </section>
      <SheetFooter />
    </div>
  );
}
