import type { ReactNode } from "react";
import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import type { SeriesSheet } from "./genetics-sheets";

const RAISED: Record<string, string> = { "ᴬ": "A", "ᴮ": "B", "ᴼ": "O", "ᵇ": "b" };
/** Raised allele letters as real superscripts, so they print in the same font as the rest. */
const raise = (text: string): ReactNode => text.split(/([ᴬᴮᴼᵇ])/).map((part, i) => (RAISED[part] ? <sup key={i} className="text-[0.7em] leading-none">{RAISED[part]}</sup> : part));

/** One A4 page for a lesson in the genetics, organic chemistry or Grade 10 Biology series. */
export function SeriesWorksheet({ sheet, image, subject, grade, answers = false }: { sheet: SeriesSheet; image?: string; subject: string; grade: number; answers?: boolean }) {
  const { title, instructions, picture, words, facts, square, table, explain } = sheet, accent = sheetAccent(subject);
  const fill = (text: string, width: number | string = "100%") => (answers ? <b style={{ color: accent }}>{raise(text)}</b> : <Rule width={width} />);
  const cell = "px-2 py-0.5 text-left", box = { className: "mt-2 rounded-xl px-3 py-2", style: panel(accent) }, corner = "h-8 w-16 border border-slate-400 text-center text-sm";
  const grid = (head: string[], rows: string[][], given: (column: number) => boolean) => (
    <table className="w-full text-xs"><thead><tr style={washed(accent)}>{head.map((text, i) => <th key={i} className={cell}>{text}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row[0]}>{row.map((text, i) => <td key={i} className={cell}>{given(i) ? raise(text) : fill(text)}</td>)}</tr>)}</tbody></table>
  );
  return (
    <div data-worksheet-print className="bg-white leading-snug text-[#101820] [&_h2]:leading-snug [&_li]:leading-snug [&_td]:leading-snug" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker={`${subject} worksheet, Grade ${grade}`} title={title} instructions={instructions.replace(/[ᴬᴮᴼᵇ]/g, (letter) => RAISED[letter])} />
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={1} accent={accent} />{picture.ask}</h2>
        <div className="mt-1 flex items-center gap-4">
          <img src={image} alt={picture.alt} width={224} height={126} className="shrink-0 rounded" />
          <div className="min-w-0 flex-1">{grid(picture.head, picture.rows, (i) => i === 0 || picture.head[i] === "Person")}</div>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={2} accent={accent} />Write the correct word.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{words.map(([meaning, word]) => <tr key={word}><td className={cell}>{meaning}</td><td className={cell}>{fill(word, 90)}</td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={3} accent={accent} />Write true or false.</h2>
          <table className="mt-1 w-full text-xs"><tbody>{facts.map(([text, answer]) => <tr key={text}><td className={cell}>{text}</td><td className={cell}>{fill(answer, 48)}</td></tr>)}</tbody></table>
        </section>
      </div>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={4} accent={accent} />{raise((square ?? table!).ask)}</h2>
        {square ? (
          <div className="mt-1.5 flex items-center gap-8">
            <table className="shrink-0"><tbody>
              <tr><td className={corner} />{square.top.map((gamete, i) => <th key={i} className={corner} style={washed(accent)}>{raise(gamete)}</th>)}</tr>
              {square.side.map((gamete, row) => <tr key={row}><th className={corner} style={washed(accent)}>{raise(gamete)}</th>{[0, 1].map((column) => <td key={column} className={corner}>{answers ? <b style={{ color: accent }}>{raise(square.cells[row * 2 + column])}</b> : null}</td>)}</tr>)}
            </tbody></table>
            <ul className="space-y-2.5 text-xs">{square.then.map(([question, answer]) => <li key={question}>{question}: {fill(answer, 130)}</li>)}</ul>
          </div>
        ) : <div className="mt-1">{grid(table!.head, table!.rows, (i) => i === 0)}</div>}
      </section>
      <section {...box}>
        <h2 className="text-sm font-bold"><Num n={5} accent={accent} />Explain in your own words.</h2>
        <ol className="mt-1.5 space-y-1.5 text-xs">{explain.map(([question, answer]) => <li key={question}>{question}{answers ? <b className="mt-1 block" style={{ color: accent }}>{raise(answer)}</b> : <><span className="mt-1 block"><Rule width="100%" /></span><span className="mt-1 block"><Rule width="100%" /></span></>}</li>)}</ol>
      </section>
      <SheetFooter />
    </div>
  );
}
