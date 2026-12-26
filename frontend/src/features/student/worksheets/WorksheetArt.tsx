import { NOTES, PICTURE, type Answers, type Dance, type Figure, type Formation, type Instrument, type NoteValue } from "./worksheet-data";

const INK = "#1f2933";

export function Note({ value, x, y, size = 1, colour = INK }: { value: NoteValue; x: number; y: number; size?: number; colour?: string }) {
  const filled = value <= 1;
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <ellipse rx="10" ry="7" transform="rotate(-18)" fill={filled ? colour : "#fff"} stroke={colour} strokeWidth="3" />
      {value < 4 ? <path d="M9-3V-44" stroke={colour} strokeWidth="3" /> : null}
      {value === 0.5 ? <path d="M9-44C10-30 24-28 19-13" fill="none" stroke={colour} strokeWidth="3.5" /> : null}
    </g>
  );
}

const FORMATIONS: Record<Formation, [number, number][]> = {
  Circle: Array.from({ length: 8 }, (_, i) => [100 + 48 * Math.cos((i * Math.PI) / 4), 65 + 48 * Math.sin((i * Math.PI) / 4)]),
  "Two lines": [40, 80, 120, 160].flatMap((x) => [[x, 40], [x, 90]] as [number, number][]),
  Pairs: [[35, 35], [57, 35], [143, 35], [165, 35], [35, 95], [57, 95], [143, 95], [165, 95]],
  "V shape": [[100, 110], [80, 84], [120, 84], [60, 58], [140, 58], [40, 32], [160, 32]],
  "Half circle": Array.from({ length: 7 }, (_, i) => [100 - 62 * Math.cos((i * Math.PI) / 6), 100 - 72 * Math.sin((i * Math.PI) / 6)]),
};
const DOTS = ["#7048e8", "#f76707", "#2f9e44", "#e64980"];

const INSTRUMENTS: Record<Instrument, JSX.Element> = {
  Nyatiti: <><path d="M62 82L42 14M138 82L158 14" stroke="#8a5a2b" strokeWidth="7" /><path d="M34 18H166" stroke="#8a5a2b" strokeWidth="8" /><path d="M60 80Q100 70 140 80Q138 122 100 124Q62 122 60 80Z" fill="#e8a552" stroke={INK} strokeWidth="3" />{[72, 84, 96, 108, 120, 130].map((x, i) => <path key={x} d={`M${56 + i * 18} 18L${86 + i * 6} 100`} stroke={INK} strokeWidth="1.5" />)}<circle cx="82" cy="108" r="4" fill={INK} /><circle cx="118" cy="108" r="4" fill={INK} /></>,
  Orutu: <><path d="M70 122L112 12" stroke="#8a5a2b" strokeWidth="7" /><ellipse cx="78" cy="98" rx="27" ry="21" fill="#e8a552" stroke={INK} strokeWidth="3" /><path d="M107 20L78 98" stroke={INK} strokeWidth="1.6" /><path d="M28 72Q95 28 166 70" fill="none" stroke="#b5482a" strokeWidth="5" /><path d="M28 72L166 70" stroke={INK} strokeWidth="1.6" /></>,
  Chivoti: <g transform="rotate(-14 100 65)"><rect x="18" y="52" width="164" height="25" rx="12" fill="#e2b13c" stroke={INK} strokeWidth="3" /><ellipse cx="45" cy="64" rx="7" ry="5" fill={INK} />{[90, 108, 126, 144, 162].map((x) => <circle key={x} cx={x} cy="64" r="4" fill={INK} />)}</g>,
  Abu: <><path d="M20 58Q80 40 118 52Q142 58 156 32L184 88Q160 96 128 84Q80 68 22 72Z" fill="#d98236" stroke={INK} strokeWidth="3" strokeLinejoin="round" /><ellipse cx="170" cy="60" rx="13" ry="30" transform="rotate(-26 170 60)" fill="#f6c98b" stroke={INK} strokeWidth="3" /><path d="M66 49L64 70M108 50L106 76" stroke={INK} strokeWidth="3" /></>,
  "Isukuti drum": <><path d="M66 28L82 118H118L134 28Z" fill="#d6603a" stroke={INK} strokeWidth="3" /><ellipse cx="100" cy="28" rx="34" ry="12" fill="#fdf0d5" stroke={INK} strokeWidth="3" /><path d="M71 52L86 40L98 54L112 40L130 52" fill="none" stroke="#ffd43b" strokeWidth="4" /></>,
  "Snare drum": <><path d="M42 52V96Q100 122 158 96V52Z" fill="#3b82d6" stroke={INK} strokeWidth="3" /><ellipse cx="100" cy="52" rx="58" ry="18" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M64 70V104M100 74V112M136 70V104" stroke="#ffd43b" strokeWidth="5" /><path d="M58 10L104 48M150 8L112 50" stroke="#a8702f" strokeWidth="6" strokeLinecap="round" /></>,
  Kayamba: <><rect x="26" y="32" width="148" height="66" rx="5" fill="#f0c95a" stroke={INK} strokeWidth="3" />{Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${38 + i * 12.4} 32V98`} stroke="#a8702f" strokeWidth="2.5" />)}<path d="M26 48H174M26 82H174" stroke="#c2412d" strokeWidth="6" /></>,
  Maracas: <><g transform="rotate(-24 70 60)"><path d="M70 66V122" stroke="#a8702f" strokeWidth="9" strokeLinecap="round" /><ellipse cx="70" cy="42" rx="25" ry="31" fill="#e64980" stroke={INK} strokeWidth="3" /><path d="M47 42H93" stroke="#ffd43b" strokeWidth="6" /></g><g transform="rotate(24 130 60)"><path d="M130 66V122" stroke="#a8702f" strokeWidth="9" strokeLinecap="round" /><ellipse cx="130" cy="42" rx="25" ry="31" fill="#2f9e44" stroke={INK} strokeWidth="3" /><path d="M107 42H153" stroke="#ffd43b" strokeWidth="6" /></g></>,
};

const SKIN = "#8d5524";
const limb = { stroke: SKIN, strokeWidth: 7, strokeLinecap: "round" as const, fill: "none" };
const head = (x: number, y: number) => <circle cx={x} cy={y} r="11" fill={SKIN} stroke={INK} strokeWidth="2" />;
const DANCES: Record<Dance, JSX.Element> = {
  Adumu: <><path d="M20 122H180" stroke="#c9b28a" strokeWidth="4" /><path d="M95 78V104M105 78V104" {...limb} /><path d="M84 36H116L122 82H78Z" fill="#d6332b" stroke={INK} strokeWidth="2" /><path d="M86 44L78 72M114 44L128 66" {...limb} /><path d="M132 8V112" stroke="#8a5a2b" strokeWidth="4" />{head(100, 22)}<path d="M66 112V96M60 102L66 95L72 102M150 112V96M144 102L150 95L156 102" stroke="#f76707" strokeWidth="3" fill="none" /></>,
  Chakacha: <><path d="M92 100L86 120M112 100L118 120" {...limb} /><path d="M86 34H114L112 62H88Z" fill="#f59f00" stroke={INK} strokeWidth="2" /><path d="M86 62H114L128 104H76Z" fill="#1c7ed6" stroke={INK} strokeWidth="2" /><path d="M78 66Q102 80 124 64L128 78Q102 92 74 80Z" fill="#e64980" stroke={INK} strokeWidth="2" /><path d="M87 40Q62 42 64 20M113 40Q138 42 136 20" {...limb} />{head(100, 20)}</>,
  Mwomboko: <>{[62, 138].map((x) => <g key={x}><path d={`M${x - 6} 92V120M${x + 6} 92V120`} {...limb} /><path d={x === 62 ? "M48 38H76V94H48Z" : "M126 38H150L160 96H116Z"} fill={x === 62 ? "#2f9e44" : "#ae3ec9"} stroke={INK} strokeWidth="2" />{head(x, 24)}</g>)}<path d="M76 50L124 50" {...limb} /><path d="M84 84H92L98 78L104 84L110 78L116 84V110L110 104L104 110L98 104L92 110H84Z" fill="#fff" stroke={INK} strokeWidth="2.5" /></>,
  Isukuti: <><path d="M58 88L50 120M72 88L84 118" {...limb} /><path d="M50 38H80L78 90H52Z" fill="#f08c00" stroke={INK} strokeWidth="2" />{head(66, 22)}<path d="M100 60L112 108H132L142 60Z" fill="#d6603a" stroke={INK} strokeWidth="2.5" /><ellipse cx="121" cy="60" rx="21" ry="7" fill="#fdf0d5" stroke={INK} strokeWidth="2.5" /><path d="M80 46L112 52M78 52L126 54" {...limb} /><path d="M154 40Q164 50 154 62M166 32Q182 50 166 70" stroke="#2f9e44" strokeWidth="4" fill="none" /></>,
};

const names: Record<string, string> = { "4": "semibreve", "2": "minim", "1": "crotchet", "0.5": "quaver" };
export function describe(figure: Figure) {
  if (figure.kind === "bar") return `Bar: ${figure.notes.map((note) => (note ? names[note] : "missing note")).join(", ")}`;
  if (figure.kind === "staff") return `A note on ${figure.step % 2 ? "space" : "line"} ${Math.floor(figure.step / 2) + 1} of the treble staff, counting from the bottom`;
  if (figure.kind === "instrument") return `Drawing of a ${figure.name}`;
  if (figure.kind === "formation") return "Dancers seen from above";
  if (figure.kind === "steps") return figure.steps.map((step, i) => `${i + 1} ${step ?? "missing"}`).join(", ");
  return "Dancers performing the dance in the clue";
}

export function FigureArt({ figure, accent }: { figure: Figure; accent: string }) {
  const label = describe(figure);
  if (figure.kind === "steps")
    return (
      <div role="img" aria-label={label} className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" data-steps>
        {figure.steps.map((step, i) => (
          <span key={i} className="rounded-lg border-2 bg-white px-0.5 py-1.5 text-center" style={{ borderColor: step ? DOTS[i % 4] : accent, borderStyle: step ? "solid" : "dashed" }}>
            <b className="block text-[11px]" style={{ color: accent }}>{i + 1}</b>
            <span className="block text-xs font-semibold text-slate-900">{step ?? "?"}</span>
          </span>
        ))}
      </div>
    );
  if (figure.kind === "bar") {
    const width = 300 / figure.notes.length;
    return (
      <svg viewBox="0 0 340 90" role="img" aria-label={label} className="block w-full">
        <path d="M18 66H322" stroke={INK} strokeWidth="2" /><path d="M18 40V88M322 40V88" stroke={INK} strokeWidth="3" />
        {figure.notes.map((note, i) => {
          const x = 20 + width * (i + 0.5);
          return note ? <Note key={i} value={note} x={x} y={66} /> : <g key={i}><rect x={x - 19} y="18" width="38" height="62" rx="8" fill="#fff" stroke={accent} strokeWidth="3" strokeDasharray="7 5" /><text x={x} y="58" textAnchor="middle" fontSize="26" fontWeight="700" fill={accent}>?</text></g>;
        })}
      </svg>
    );
  }
  if (figure.kind === "staff")
    return (
      <svg viewBox="0 0 200 110" role="img" aria-label={label} className="block w-full">
        {[0, 1, 2, 3, 4].map((line) => <path key={line} d={`M10 ${85 - line * 14}H190`} stroke={INK} strokeWidth="2" />)}
        {/* The G clef curls around the second line. */}
        <path d="M36 98C26 102 22 90 31 88M36 98C44 94 41 74 38 52C36 36 38 20 44 18C51 24 47 38 36 48C24 58 20 76 35 81C50 83 55 66 42 63C31 62 29 74 38 76" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
        <ellipse cx="120" cy={85 - figure.step * 7} rx="10.5" ry="7" transform={`rotate(-18 120 ${85 - figure.step * 7})`} fill={accent} />
        <path d={figure.step < 4 ? `M130 ${83 - figure.step * 7}v-42` : `M110 ${87 - figure.step * 7}v42`} stroke={accent} strokeWidth="3" />
      </svg>
    );
  return (
    <svg viewBox="0 0 200 130" role="img" aria-label={label} className="block w-full">
      {figure.kind === "instrument" ? INSTRUMENTS[figure.name] : figure.kind === "dance" ? DANCES[figure.name] : (
        <>
          <rect x="6" y="6" width="188" height="118" rx="10" fill="#fff" stroke="#cbd2d9" strokeWidth="2" />
          {FORMATIONS[figure.shape].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={DOTS[i % 4]} stroke={INK} strokeWidth="1.5" />)}
        </>
      )}
    </svg>
  );
}

export function ColourPicture({ answers, checked, onArea }: { answers: Answers; checked?: boolean; onArea?: (id: string) => void }) {
  return (
    <svg viewBox="0 0 600 420" className="block w-full" role={onArea ? "group" : "img"} aria-label="Village picture to colour">
      {PICTURE.map((area) => {
        const chosen = NOTES.find((note) => String(note.value) === answers[area.id]);
        const wrong = checked && answers[area.id] !== String(area.value);
        return (
          <g
            key={area.id}
            {...(onArea
              ? {
                  role: "button", tabIndex: 0, className: "worksheet-area",
                  "aria-label": `${area.label}, ${names[area.value]}, ${chosen ? chosen.colourName.toLowerCase() : "not coloured"}${wrong ? ", try again" : ""}`,
                  onClick: () => onArea(area.id),
                  onKeyDown: (event: React.KeyboardEvent) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onArea(area.id); } },
                }
              : {})}
          >
            <path d={area.path} fill={chosen?.colour ?? "#fff"} stroke={wrong ? "#c92a2a" : INK} strokeWidth={wrong ? 5 : 3} strokeDasharray={wrong ? "9 6" : undefined} strokeLinejoin="round" />
            <circle cx={area.x} cy={area.y - 9} r="20" fill="#fff" opacity=".9" />
            <Note value={area.value} x={area.x - 3} y={area.y + 3} size={0.6} />
          </g>
        );
      })}
    </svg>
  );
}
