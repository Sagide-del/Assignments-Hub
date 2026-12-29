import { Num, panel, Rule, SheetFooter, SheetHeader, washed } from "../../../components/print/Sheet";
import { sheetAccent } from "../../../components/print/sheet-theme";
import { Bars, Notes, type Beat } from "./RhythmNotes";

const accent = sheetAccent("Music and Dance");
const NOTES: [beat: Beat, name: string, many: string][] = [["1", "Crotchet", "1"], ["e", "Quaver", "2"], ["6", "Semiquavers", "4"], ["3", "Triplet", "3"]];
const NAMES: [beat: Beat, name: string][] = [["2", "ta-te"], ["4", "ta-fa-te-fe"], ["q", "ta, te-fe"], ["s", "ta-fa, te"], ["3", "ta-te-ti"]];
/** Each bar is one beat short. Any pattern worth one beat is right. */
const SHORT: { time: [number, number]; bar: Beat[]; words: string }[] = [
  { time: [2, 4], bar: ["4"], words: "A bar of 2/4 with four semiquavers and one empty beat" },
  { time: [3, 4], bar: ["1", "s"], words: "A bar of 3/4 with a crotchet, two semiquavers and a quaver, and one empty beat" },
  { time: [4, 4], bar: ["2", "3", "1"], words: "A bar of 4/4 with two quavers, a triplet, a crotchet and one empty beat" },
];

/** One A4 page to go with the lesson. */
export function RhythmWorksheet({ answers = false }: { answers?: boolean }) {
  const Fill = ({ children, width = 90 }: { children: string; width?: number }) => answers ? <b style={{ color: accent }}>{children}</b> : <Rule width={width} />;
  const cell = "px-2 py-0.5 text-left", box = { className: "rounded-xl p-2.5", style: panel(accent) };
  const blank = (count: number): null[][] => Array.from({ length: count }, () => [null, null]);
  return (
    <div data-worksheet-print className="bg-white text-[#101820]" style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <SheetHeader heading="h1" accent={accent} answers={answers} kicker="Music and Dance worksheet, Grade 10" title="Semiquavers and triplets" instructions="Watch the lesson first. Tap the beat with your foot as you work." />
      <div className="mt-2.5 grid grid-cols-2 gap-3 text-sm">
        <section {...box}>
          <h2 className="font-bold"><Num n={1} accent={accent} />Name the notes.</h2>
          <table className="mt-1.5 w-full text-xs"><thead><tr style={washed(accent)}><th className={cell}>Note</th><th className={cell}>Name</th><th className={cell}>How many in a crotchet beat?</th></tr></thead>
            <tbody>{NOTES.map(([beat, name, many]) => <tr key={beat}><td className="px-2"><svg viewBox="0 0 64 48" width="51" height="38" role="img" aria-label="Written notes"><Notes beat={beat} x={2} y={41} width={56} /></svg></td><td className={cell}><Fill width={105}>{name}</Fill></td><td className={cell}><Fill width={40}>{many}</Fill></td></tr>)}</tbody></table>
        </section>
        <section {...box}>
          <h2 className="font-bold"><Num n={2} accent={accent} />Write the rhythm name.</h2>
          <table className="mt-1.5 w-full text-xs"><tbody>{NAMES.map(([beat, name]) => <tr key={beat}><td className="px-2"><svg viewBox="0 0 84 48" width="70" height="40" role="img" aria-label="One beat of written notes"><Notes beat={beat} x={2} y={41} width={76} /></svg></td><td className={cell}><Fill width={165}>{name}</Fill></td></tr>)}</tbody></table>
        </section>
      </div>
      <section {...box} className="mt-2 rounded-xl p-2.5 text-sm">
        <h2 className="font-bold"><Num n={3} accent={accent} />Each bar is one beat short. Write notes to complete it.</h2>
        <div className="mt-1 flex items-center justify-between">{SHORT.map(({ time, bar, words }) => <Bars key={words} time={time} bars={[[...bar, answers ? "1" : null]]} beatWidth={48} words={words} answer={{ bar: 0, beat: bar.length, color: accent }} />)}</div>
        {answers ? <p className="text-xs" style={{ color: accent }}><b>Any notes worth one crotchet beat are correct.</b></p> : null}
      </section>
      <section {...box} className="mt-2 rounded-xl p-2.5 text-sm">
        <h2 className="font-bold"><Num n={4} accent={accent} />{answers ? "The beams now show each beat." : "Draw beams so that the reader can see each beat."}</h2>
        <div className="mt-1 flex items-center justify-between">
          <Bars time={[2, 4]} bars={[["4", "4"]]} beatWidth={120} loose={!answers} words={answers ? "Two groups of four semiquavers in 2/4" : "Eight separate semiquavers in 2/4"} />
          <Bars time={[3, 8]} bars={[["6", "6", "6"]]} beatWidth={76} loose={!answers} words={answers ? "Three groups of two semiquavers in 3/8" : "Six separate semiquavers in 3/8"} />
        </div>
      </section>
      <section {...box} className="mt-2 rounded-xl p-2.5 text-sm">
        <h2 className="font-bold"><Num n={5} accent={accent} />{answers ? "Examples of four-bar rhythms. Check that every bar has two beats." : "Write two rhythms of four bars. Every bar has two beats."}</h2>
        <div className="mt-1 grid grid-cols-[5.5rem_1fr] items-center text-xs font-bold"><p>Use semiquavers</p>
        <Bars time={[2, 4]} bars={answers ? [["2", "4"], ["2", "4"], ["2", "1"], ["m"]] : blank(4)} beatWidth={64} words={answers ? "Four bars with semiquavers" : "Four empty bars in 2/4"} />
        <p>Use triplets</p>
        <Bars time={[2, 4]} bars={answers ? [["1", "3"], ["1", "3"], ["2", "1"], ["m"]] : blank(4)} beatWidth={64} words={answers ? "Four bars with triplets" : "Four empty bars in 2/4"} /></div>
      </section>
      <section {...box} className="mt-2 rounded-xl p-2.5 text-sm">
        <h2 className="font-bold"><Num n={6} accent={accent} />Perform one rhythm to a friend. Write what they say.</h2>
        {answers ? <p className="mt-1.5 text-xs" style={{ color: accent }}><b>Answers will vary. Look for a comment about the beat, the patterns or the ending.</b></p> : <div className="mt-2 grid grid-cols-2 gap-6 text-xs"><p>I liked <Rule width={265} /></p><p>Next time, change <Rule width={200} /></p></div>}
      </section>
      <SheetFooter />
    </div>
  );
}
