/** One beat of written notes. m is a minim, 1 a crotchet, e one quaver, 2 two quavers, 4 four semiquavers, 6 two semiquavers, q and s the mixed patterns, 3 a triplet. */
export type Beat = "m" | "1" | "e" | "2" | "4" | "6" | "q" | "s" | "3";
const HEADS: Record<Beat, number[]> = { m: [0.5], "1": [0.5], e: [0.5], "2": [0.25, 0.75], "4": [0.14, 0.38, 0.62, 0.86], "6": [0.3, 0.7], q: [0.16, 0.6, 0.84], s: [0.16, 0.4, 0.84], "3": [0.18, 0.5, 0.82] };
/** Which heads each beam joins, from the top down. */
const BEAMS: Partial<Record<Beat, [number, number][]>> = { "2": [[0, 1]], "4": [[0, 3], [0, 3]], "6": [[0, 1], [0, 1]], q: [[0, 2], [1, 2]], s: [[0, 2], [0, 1]], "3": [[0, 2]] };
const R = 5.4, STEM = 29, right = (x: number) => x + R * 0.93;

function Head({ x, y, open, tails = 0, stem = true }: { x: number; y: number; open?: boolean; tails?: number; stem?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx={open ? R - 0.6 : R} ry={R * (open ? 0.6 : 0.72)} transform={`rotate(-20 ${x} ${y})`} fill={open ? "none" : "currentColor"} stroke={open ? "currentColor" : "none"} strokeWidth="1.8" />
      {stem ? <path d={`M${right(x)} ${y - 1}V${y - STEM}`} stroke="currentColor" strokeWidth="1.5" /> : null}
      {Array.from({ length: tails }, (_, i) => <path key={i} d={`M${right(x)} ${y - STEM + 0.8 + i * 7}c1 6 8 7 5 15`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />)}
    </g>
  );
}
export function Notes({ beat, x, y, width, loose }: { beat: Beat; x: number; y: number; width: number; loose?: boolean }) {
  const heads = HEADS[beat].map((part) => x + part * width), beams = loose ? [] : BEAMS[beat] ?? [];
  return (
    <g>
      {heads.map((head, i) => <Head key={i} x={head} y={y} open={beat === "m"} tails={beat === "e" ? 1 : loose ? 2 : 0} />)}
      {beams.map(([from, to], i) => <path key={i} d={`M${right(heads[from]) - 0.75} ${y - STEM + i * 6.5}H${right(heads[to]) + 0.75}v3.8H${right(heads[from]) - 0.75}z`} fill="currentColor" />)}
      {beat === "3" ? <text x={(heads[0] + heads[2]) / 2 + R} y={y - STEM - 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">3</text> : null}
    </g>
  );
}
/** A row of bars on one line. An empty beat is left for the learner to write in. */
export function Bars({ time, bars, beatWidth, loose, words, answer }: { time: [number, number]; bars: (Beat | null)[][]; beatWidth: number; loose?: boolean; words: string; answer?: { bar: number; beat: number; color: string } }) {
  const y = 44, start = 30;
  let x = start;
  const ends: number[] = [], drawn = bars.flatMap((bar, i) => {
    const row = bar.map((beat, j) => {
      const at = x, wide = beatWidth * (beat === "m" ? 2 : 1);
      x += wide;
      return beat ? <g key={`${i}-${j}`} color={answer?.bar === i && answer.beat === j ? answer.color : undefined}><Notes beat={beat} x={at} y={y} width={wide} loose={loose} /></g> : null;
    });
    x += 8;
    ends.push(x - 4);
    return row;
  });
  const end = ends[ends.length - 1];
  return (
    <svg viewBox={`0 0 ${end + 6} 58`} width={end + 6} height="58" role="img" aria-label={words} className="block max-w-full">
      <path d={`M${start - 4} ${y}H${end}`} stroke="#94a3b8" strokeWidth="0.8" />
      <g fontSize="19" fontWeight="700" textAnchor="middle" fill="currentColor"><text x="12" y={y - 9}>{time[0]}</text><text x="12" y={y + 8}>{time[1]}</text></g>
      {drawn}
      {ends.map((at, i) => i === ends.length - 1 ? <path key={at} d={`M${at - 2} ${y - 16}v32M${at + 3} ${y - 16}v32`} stroke="currentColor" strokeWidth="1.5" /> : <path key={at} d={`M${at} ${y - 16}v32`} stroke="currentColor" strokeWidth="1.2" />)}
    </svg>
  );
}
