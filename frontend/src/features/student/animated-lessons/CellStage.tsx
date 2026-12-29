import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * Every picture in "The Cell". `line` is the sentence being spoken, so the picture can always be worked out from the
 * scene and the line: seeking, reading without sound and replaying all show the right thing.
 */
export type CellPart = "wall" | "membrane" | "cytoplasm" | "nucleus" | "vacuole" | "chloroplast";
type Props = { scene: string; line: number; onPick?: (part: CellPart) => void; label: string };

const INK = "#101820";
const Show = ({ when, children, from = "scale(.94)" }: { when: boolean; children: ReactNode; from?: string }) => <g className="cell-step" style={{ opacity: when ? 1 : 0, transform: when ? "none" : from, transformOrigin: "320px 220px", pointerEvents: when ? "auto" : "none" }}>{children}</g>;
const Tag = ({ x, y, children, end, big }: { x: number; y: number; children: ReactNode; end?: boolean; big?: boolean }) => <text x={x} y={y} textAnchor={end ? "end" : "start"} fontSize={big ? 26 : 21} fontWeight="700" fill={INK}>{children}</text>;
const Mid = ({ x, y, size = 21, fill = INK, children }: { x: number; y: number; size?: number; fill?: string; children: ReactNode }) => <text x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="700" fill={fill}>{children}</text>;

/** Colours and textures shared by the drawings. */
const Defs = () => (
  <defs>
    <radialGradient id="cs-nucleus" cx=".35" cy=".3" r=".8"><stop offset="0" stopColor="#d79be0" /><stop offset=".6" stopColor="#9a4fb0" /><stop offset="1" stopColor="#6b2d84" /></radialGradient>
    <radialGradient id="cs-vacuole" cx=".35" cy=".25" r=".95"><stop offset="0" stopColor="#e9f7ff" /><stop offset=".55" stopColor="#a9d9f2" /><stop offset="1" stopColor="#6fb4da" /></radialGradient>
    <radialGradient id="cs-green" cx=".35" cy=".25" r=".9"><stop offset="0" stopColor="#a6df6a" /><stop offset=".6" stopColor="#4c9f2f" /><stop offset="1" stopColor="#2a6f1d" /></radialGradient>
    <linearGradient id="cs-plasm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3f9d8" /><stop offset="1" stopColor="#d5e8a6" /></linearGradient>
    <radialGradient id="cs-animal" cx=".4" cy=".35" r=".8"><stop offset="0" stopColor="#fff0e4" /><stop offset="1" stopColor="#f6c3a4" /></radialGradient>
    <linearGradient id="cs-leaf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7cc04a" /><stop offset="1" stopColor="#3b8a2b" /></linearGradient>
    <linearGradient id="cs-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#33424e" /><stop offset=".4" stopColor="#6d7f8d" /><stop offset="1" stopColor="#26323c" /></linearGradient>
    <linearGradient id="cs-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2fbff" stopOpacity=".95" /><stop offset="1" stopColor="#bfe0ee" stopOpacity=".8" /></linearGradient>
    <linearGradient id="cs-back" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3f9f1" /><stop offset="1" stopColor="#dcebe4" /></linearGradient>
    <pattern id="cs-skin" width="46" height="40" patternUnits="userSpaceOnUse"><rect width="46" height="40" fill="#f3c6a6" />{[[0, 0], [-23, 20], [23, 20]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><rect x="1.5" y="1.5" width="43" height="17" rx="7" fill="#fbe3d3" stroke="#c96f3e" strokeWidth="2" /><circle cx="23" cy="10" r="3.6" fill="#9a4fb0" /></g>)}</pattern>
    <pattern id="cs-onion" width="118" height="92" patternUnits="userSpaceOnUse">
      <rect width="118" height="92" fill="#fbeecb" />
      {[[0, 0], [-59, 46], [59, 46]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><rect x="2" y="2" width="114" height="42" rx="9" fill="#fdf5dd" stroke="#b9822d" strokeWidth="3.5" /><circle cx="84" cy="25" r="7.5" fill="#a5641a" /></g>)}
    </pattern>
    <pattern id="cs-leafcells" width="78" height="60" patternUnits="userSpaceOnUse">
      <rect width="78" height="60" fill="#dcefb4" />
      {[[0, 0], [-39, 30], [39, 30]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><rect x="1.5" y="1.5" width="75" height="27" rx="6" fill="#e6f4c8" stroke="#6d9c37" strokeWidth="3" />{[14, 31, 49, 65].map((c, i) => <ellipse key={c} cx={c} cy={i % 2 ? 21 : 9} rx="6" ry="3.6" fill="#4c9f2f" />)}</g>)}
    </pattern>
  </defs>
);

const WALL = "M196 62 H446 Q484 62 484 100 V336 Q484 374 446 374 H196 Q158 374 158 336 V100 Q158 62 196 62Z";
const PLASM = "M200 80 H442 Q466 80 466 104 V332 Q466 356 442 356 H200 Q176 356 176 332 V104 Q176 80 200 80Z";
const GREENS: [number, number, number][] = [[214, 108, 12], [286, 100, -8], [356, 102, 6], [426, 116, 30], [446, 190, 86], [444, 264, 94], [420, 330, -24], [344, 338, 5], [270, 336, -6], [208, 322, 28]];
const Chloroplast = ({ x, y, turn, r = 1 }: { x: number; y: number; turn: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${r})`}><ellipse rx="23" ry="12" fill="url(#cs-green)" stroke="#235c18" strokeWidth="1.6" /><path d="M-13-4v8M-5-6v12M4-6v12M12-4v8" stroke="#1f5a17" strokeWidth="3" strokeLinecap="round" opacity=".55" /></g>
);
const Nucleus = ({ x, y, r = 34 }: { x: number; y: number; r?: number }) => <g><circle cx={x} cy={y} r={r} fill="url(#cs-nucleus)" stroke="#5a2470" strokeWidth="2.5" /><circle cx={x + r * 0.2} cy={y + r * 0.12} r={r * 0.3} fill="#5a2470" opacity=".7" /></g>;

/** `seen` parts are drawn, the `now` part stands out, and in a question each part can be chosen. */
function PlantCell({ seen, now, onPick }: { seen: (part: CellPart) => boolean; now?: CellPart; onPick?: (part: CellPart) => void }) {
  const part = (name: CellPart, words: string, children: ReactNode) => (
    <g className={`cell-step ${now === name ? "cell-now" : ""}`} style={{ opacity: !seen(name) ? 0 : now && now !== name ? 0.42 : 1, cursor: onPick ? "pointer" : undefined }}
      {...(onPick ? { role: "button", tabIndex: 0, "aria-label": words, onClick: () => onPick(name), onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(name); } } } : {})}>{children}</g>
  );
  return (
    <g>
      {part("wall", "The firm outer layer", <path d={WALL} fill="#a8c95c" stroke="#5d8a24" strokeWidth="4" />)}
      {part("cytoplasm", "The jelly that fills the cell", <path d={PLASM} fill="url(#cs-plasm)" />)}
      {part("membrane", "The thin layer inside the firm outer layer", <><path d={PLASM} fill="none" stroke="transparent" strokeWidth="16" /><path d={PLASM} fill="none" stroke="#d9731a" strokeWidth="4.5" /></>)}
      {part("vacuole", "The large blue space in the middle", <path d="M286 142 Q340 122 398 146 Q420 160 416 220 Q418 286 390 300 Q330 318 284 298 Q262 286 268 222 Q264 156 286 142Z" fill="url(#cs-vacuole)" stroke="#4b93bb" strokeWidth="3" />)}
      {part("nucleus", "The round purple part", <Nucleus x={222} y={212} />)}
      {part("chloroplast", "The green parts", <g className="cell-drift">{GREENS.map(([x, y, turn]) => <Chloroplast key={`${x}${y}`} x={x} y={y} turn={turn} />)}</g>)}
    </g>
  );
}
const BLOB = "M206 104 Q262 54 334 74 Q420 62 462 128 Q506 190 470 262 Q458 344 372 356 Q296 390 232 346 Q152 326 158 238 Q140 156 206 104Z";
function AnimalCell({ line = 9 }: { line?: number }) {
  const dim = (on: boolean) => (line > 0 && line < 3 && !on ? 0.4 : 1);
  return (
    <g className="cell-breathe">
      <path className="cell-step" d={BLOB} fill="url(#cs-animal)" style={{ opacity: dim(line === 2) }} />
      <path className={`cell-step ${line === 1 ? "cell-now" : ""}`} d={BLOB} fill="none" stroke="#d9731a" strokeWidth="6" style={{ opacity: dim(line === 1) }} />
      <g className={`cell-step ${line === 2 ? "cell-now" : ""}`} style={{ opacity: dim(line === 2) }}><Nucleus x={318} y={212} r={42} /></g>
      <g className="cell-step" style={{ opacity: line >= 4 ? 1 : 0.55 }}>{[[232, 160, 13], [404, 286, 15], [396, 142, 10]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="url(#cs-vacuole)" stroke="#4b93bb" strokeWidth="2" />)}</g>
    </g>
  );
}
/** A name with a line to the part it belongs to. */
function Pointer({ show, now, x, y, toX, toY, children }: { show: boolean; now?: boolean; x: number; y: number; toX: number; toY: number; children: [string, string?] }) {
  const right = x > 320;
  return (
    <g className="cell-step" style={{ opacity: show ? 1 : 0 }}>
      <path d={`M${right ? x - 6 : x + 6} ${y - 7} L${toX} ${toY}`} stroke={INK} strokeWidth={now ? 3 : 1.8} /><circle cx={toX} cy={toY} r={now ? 6 : 4.5} fill={INK} stroke="#fff" strokeWidth="1.5" />
      <text x={x} y={y} textAnchor={right ? "start" : "end"} fontSize="21" fontWeight={now ? 800 : 600} fill={INK}>{children[0]}{children[1] ? <tspan x={x} dy="23">{children[1]}</tspan> : null}</text>
    </g>
  );
}

function Microscope({ x, y, scale = 1, high = false }: { x: number; y: number; scale?: number; high?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-70 150 H86 Q96 150 96 162 V170 H-80 V162 Q-80 150-70 150Z" fill="#1c2831" />
      <path d="M44 152 Q104 96 74 14 Q66-14 34-22 L22 8 Q46 18 50 44 Q56 100 14 152Z" fill="url(#cs-metal)" />
      <g transform="rotate(-14 0 0)"><rect x="-14" y="-104" width="30" height="100" rx="6" fill="url(#cs-metal)" /><rect x="-18" y="-128" width="38" height="28" rx="6" fill="#1c2831" /><rect x="-20" y="-8" width="42" height="18" rx="7" fill="#1c2831" /></g>
      <g className="cell-step" style={{ transform: high ? "rotate(36deg)" : "none", transformOrigin: "4px 8px" }}><rect x="-4" y="8" width="17" height="30" rx="3" fill="#a3bd12" stroke={INK} strokeWidth="1.5" /><g transform="rotate(-36 4 8)"><rect x="-4" y="8" width="17" height="46" rx="3" fill="#f0a43c" stroke={INK} strokeWidth="1.5" /></g></g>
      <rect x="-58" y="66" width="104" height="11" rx="3" fill="#1c2831" /><rect x="-46" y="61" width="80" height="5" rx="1" fill="#9fd4ea" stroke="#4b93bb" /><rect x="-10" y="77" width="28" height="12" fill="#6d7f8d" />
      <circle cx="4" cy="122" r="15" fill="#ffe27a" stroke="#c99a10" strokeWidth="3" /><path className="cell-glow" d="M-6 106 L-2 80 H10 L14 106Z" fill="#ffe27a" opacity=".6" /><circle cx="62" cy="86" r="15" fill="#1c2831" stroke="#6d7f8d" strokeWidth="4" />
    </g>
  );
}
/** The round picture seen through the eyepiece. */
function Field({ x, y, r, pattern, zoom = 1, id, tint }: { x: number; y: number; r: number; pattern: string; zoom?: number; id: string; tint?: string }) {
  return (
    <g>
      <clipPath id={id}><circle cx={x} cy={y} r={r} /></clipPath>
      <circle cx={x} cy={y} r={r + 9} fill="#0c1319" />
      <g clipPath={`url(#${id})`}><rect className="cell-zoom" x={x - 700} y={y - 700} width="1400" height="1400" fill={`url(#${pattern})`} style={{ transform: `scale(${zoom})`, transformOrigin: `${x}px ${y}px` }} />{tint ? <circle cx={x} cy={y} r={r} fill={tint} /> : null}<circle cx={x} cy={y} r={r} fill="none" stroke="#0c1319" strokeOpacity=".22" strokeWidth="22" /></g>
    </g>
  );
}

const HEAD = "M320 74 Q372 74 372 134 Q372 192 320 196 Q268 192 268 134 Q268 74 320 74Z", BODY = "M296 186 H344 V214 Q420 224 436 290 L446 440 H194 L204 290 Q220 224 296 214Z";
/** A learner in school uniform; `cells` opens a close look at the cells in their skin. */
function Learner({ cells, id }: { cells: boolean; id: string }) {
  return (
    <>
    <g className="cell-step cell-glide" style={{ transform: cells ? "translateX(-150px)" : "none" }}>
      <path d={BODY} fill="#1f7a3d" /><path d="M296 186 H344 V214 L320 246 L296 214Z" fill="#7a4a2b" /><path d="M294 212 L320 246 L346 212 L362 222 L330 276 L320 258 L310 276 L278 222Z" fill="#fff" />
      <circle cx="267" cy="136" r="11" fill="#7a4a2b" /><circle cx="373" cy="136" r="11" fill="#7a4a2b" /><path d={HEAD} fill="#8a5633" /><path d="M264 126 Q258 58 320 56 Q382 58 376 126 Q364 96 320 94 Q276 96 264 126Z" fill="#1d1512" />
      <circle cx="300" cy="134" r="5.5" fill="#1d1512" /><circle cx="340" cy="134" r="5.5" fill="#1d1512" /><path d="M302 162 Q320 176 338 162" stroke="#1d1512" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
    <g className="cell-step cell-glide" style={{ opacity: cells ? 1 : 0, transform: cells ? "none" : "scale(.05)", transformOrigin: "214px 158px" }}>
      <path d="M214 158 L396 84 M214 158 L396 322" stroke={INK} strokeWidth="2" strokeDasharray="6 6" /><circle cx="214" cy="158" r="9" fill="none" stroke={INK} strokeWidth="3" />
      <Field id={id} x={470} y={204} r={130} pattern="cs-skin" zoom={1.5} /><Mid x={470} y={384}>Your skin cells</Mid>
    </g>
    </>
  );
}
/** The full brand mark on white, so it reads on any background. */
const Logo = ({ x, y, width }: { x: number; y: number; width: number }) => <g><rect x={x} y={y} width={width} height={width * 0.33} rx={width * 0.05} fill="#fff" stroke="#d6dee4" strokeWidth="1.5" /><svg x={x + width * 0.07} y={y + width * 0.058} width={width * 0.86} height={width * 0.214} viewBox="64 376 1336 332"><image href="/logo.webp" width="1448" height="1086" /></svg></g>;
const Bud = ({ x, y, r }: { x: number; y: number; r: number }) => <g><circle cx={x} cy={y} r={r} fill="url(#cs-animal)" stroke="#d9731a" strokeWidth="4" /><circle cx={x} cy={y} r={r * 0.34} fill="url(#cs-nucleus)" /></g>;
const SPLITS: [number, number, number][][] = [[[320, 200, 62]], [[276, 200, 50], [364, 200, 50]], [[282, 162, 42], [358, 162, 42], [282, 238, 42], [358, 238, 42]], [[320, 126, 34], [382, 150, 34], [408, 210, 34], [376, 264, 34], [310, 280, 34], [252, 248, 34], [250, 180, 34], [326, 206, 38]]];

function Wonder({ line }: { line: number }) {
  return (
    <>
      <Show when={line === 0 || line === 2} from="scale(1.25)"><Learner id="cs-f5" cells={line === 2} />
        <g className="cell-step" style={{ opacity: line === 0 ? 1 : 0 }}>{[[140, 170, 92, -12], [500, 150, 110, 10], [96, 320, 58, 8], [552, 300, 66, -8]].map(([x, y, size, turn], i) => <g key={x} transform={`rotate(${turn} ${x} ${y})`}><text className="cell-ask" style={{ animationDelay: `${i * 0.25}s` }} x={x} y={y} textAnchor="middle" fontSize={size} fontWeight="800" fill={i % 2 ? "#0e6e6e" : "#a3bd12"}>?</text></g>)}</g>
      </Show>
      <Show when={line === 1} from="scale(.3)">{line === 1 ? SPLITS.map((cells, i) => <g key={i} className={i === 3 ? "cell-split-last" : "cell-split"} style={{ animationDelay: `${i * 1.25}s`, opacity: i ? 0 : undefined }}>{cells.map(([x, y, r]) => <Bud key={`${x}${y}`} x={x} y={y} r={r} />)}</g>) : null}<Mid x={320} y={386} size={25}>You, at the very start</Mid></Show>
      <Show when={line >= 3} from="scale(.7)"><Logo x={130} y={104} width={380} /><Mid x={320} y={302} size={46}>Inside the cell</Mid><Mid x={320} y={342} size={22}>Integrated Science, Grade 8</Mid></Show>
    </>
  );
}
function End({ line }: { line: number }) {
  return (
    <>
      <Show when={line === 0}><Learner id="cs-f6" cells /></Show>
      <Show when={line >= 1} from="scale(.7)"><Logo x={110} y={120} width={420} /><Mid x={320} y={312} size={30}>Learn with understanding.</Mid><Mid x={320} y={352} size={24} fill="#0e6e6e">assignmenthub.co.ke</Mid></Show>
    </>
  );
}

function Cells({ line }: { line: number }) {
  return (
    <>
      <Show when={line <= 1}>
        <g className="cell-step" style={{ transform: line === 1 ? "translate(-96px,20px) scale(.62)" : "none", transformOrigin: "320px 220px" }}>
          <path d="M36 322 Q120 226 300 190 Q470 158 606 206 Q480 214 330 246 Q180 280 36 322Z" fill="url(#cs-leaf)" stroke="#2a6f1d" strokeWidth="3" />
          <path d="M40 320 Q150 254 315 218 Q475 186 604 206" stroke="#eef8cf" strokeWidth="6" fill="none" />
          {[0, 1, 2].map((i) => <g key={i} stroke="#cfe99a" strokeWidth="1.8" fill="none" opacity=".75"><path d={`M${84 + i * 14} ${288 - i * 12} Q${270 + i * 6} ${208 - i * 7} ${560 - i * 26} ${199 - i * 7}`} /><path d={`M${84 + i * 14} ${301 - i} Q${300 + i * 8} ${227 + i * 7} ${560 - i * 40} ${209 + i * 3}`} /></g>)}
        </g>
        <Mid x={320} y={394}>{line === 0 ? "A maize leaf" : ""}</Mid>
      </Show>
      <Show when={line === 1} from="scale(.2)">
        <path d="M200 244 L330 118 M200 244 L340 338" stroke={INK} strokeWidth="2" strokeDasharray="6 6" /><circle cx="200" cy="244" r="10" fill="none" stroke={INK} strokeWidth="3" />
        <Field id="cs-f1" x={450} y={212} r={140} pattern="cs-leafcells" zoom={1.15} /><Mid x={450} y={404}>Leaf cells</Mid>
      </Show>
      <Show when={line === 2}>
        <Field id="cs-f2" x={180} y={196} r={122} pattern="cs-leafcells" zoom={0} tint="#f7d2bb" />
        <g className="cell-breathe">{[[150, 150, 0], [216, 162, 50], [140, 226, 100], [212, 238, 20]].map(([x, y, turn]) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}><path d="M-34-8Q-20-32 8-27Q36-24 35 4Q30 32-2 29Q-36 28-34-8Z" fill="#fbe3d3" stroke="#c96f3e" strokeWidth="3" /><circle r="8" fill="#9a4fb0" /></g>)}</g>
        <Mid x={180} y={364}>Your cells: trillions</Mid>
        <g className="cell-breathe"><path d="M392 210 Q380 150 430 148 Q452 96 496 136 Q560 126 546 184 Q596 222 540 252 Q530 304 478 278 Q420 304 414 256 Q372 250 392 210Z" fill="#cfe7ef" stroke="#3f86a3" strokeWidth="4" /><Nucleus x={470} y={204} r={22} />{[[426, 190], [516, 178], [506, 242], [440, 250]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" fill="#8fc6dc" />)}</g>
        <Mid x={470} y={364}>One cell: an amoeba</Mid>
      </Show>
      <Show when={line >= 3}><Microscope x={300} y={200} scale={1.2} /><Mid x={470} y={80}>Eyepiece lens</Mid><path d="M388 74 L294 64" stroke={INK} strokeWidth="2" /><Mid x={128} y={250}>Objective lens</Mid><path d="M205 243 L293 228" stroke={INK} strokeWidth="2" /><Mid x={130} y={300}>Slide</Mid><path d="M160 292 L243 277" stroke={INK} strokeWidth="2" /></Show>
    </>
  );
}

function Slide({ line }: { line: number }) {
  return (
    <>
      <Show when={line === 0}>
        <path d="M130 250 Q110 130 230 108 Q240 70 252 52 Q262 72 268 108 Q384 130 366 250 Q350 340 248 344 Q148 340 130 250Z" fill="#c2577d" stroke="#8b2f55" strokeWidth="3" />
        <path d="M156 250 Q144 154 248 140 Q350 154 340 250 Q328 318 248 322 Q168 318 156 250Z" fill="#fbf4f7" stroke="#d58aa7" strokeWidth="3" />{[30, 56, 78].map((d) => <ellipse key={d} cx="248" cy="236" rx={92 - d} ry={90 - d} fill="none" stroke="#dca0b8" strokeWidth="3" />)}
        <g className="cell-peel"><path d="M392 172 Q466 132 540 164 Q560 214 538 262 Q470 236 398 268 Q378 220 392 172Z" fill="#fff" fillOpacity=".85" stroke="#d58aa7" strokeWidth="3" /></g>
        <path d="M338 214 H384" stroke={INK} strokeWidth="3" strokeDasharray="5 6" /><Mid x={248} y={390}>Onion</Mid><Mid x={468} y={310}>Very thin layer</Mid>
      </Show>
      <Show when={line >= 1 && line <= 3}>
        <path d="M70 286 H570 L600 326 H40Z" fill="url(#cs-glass)" stroke="#6b9fb6" strokeWidth="3" /><path d="M40 326 H600 V336 H40Z" fill="#a8d0e0" stroke="#6b9fb6" strokeWidth="2" />
        <ellipse cx="320" cy="305" rx={line >= 2 ? 116 : 104} ry="15" className="cell-step" fill={line >= 2 ? "#e2a03e" : "#8ed0ee"} opacity=".8" />
        <path d="M242 304 Q320 286 398 303 Q330 320 242 304Z" fill="#fff" fillOpacity=".9" stroke="#d58aa7" strokeWidth="2" />
        <Mid x={320} y={384}>{line === 1 ? "Glass slide with a drop of water" : line === 2 ? "Iodine solution stains the cells" : "Cover slip, one edge first"}</Mid>
        <Show when={line === 2} from="translateY(-60px)"><rect x="304" y="40" width="32" height="54" rx="14" fill="#33424e" /><path d="M308 92 H332 V170 L324 206 H316 L308 170Z" fill="#fff4dc" stroke="#6d7f8d" strokeWidth="2.5" /><path d="M310 130 H330 V169 L323 202 H317 L310 169Z" fill="#b8671a" /><path className="cell-drop" d="M320 214 Q332 232 320 240 Q308 232 320 214Z" fill="#b8671a" /></Show>
        <Show when={line === 3} from="translateY(-40px)"><path className="cell-cover" d="M214 298 H426 V292 H214Z" fill="#d9f1fb" stroke="#4b93bb" strokeWidth="2.5" /><path d="M446 178 q34 40 6 84 m-10-12 l9 15 l15-9" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" /></Show>
      </Show>
      <Show when={line >= 4}><Microscope x={150} y={210} scale={1.1} /><path d="M142 64 L412 64 M142 94 L314 262" stroke={INK} strokeWidth="2" strokeDasharray="6 6" /><Field id="cs-f3" x={450} y={212} r={146} pattern="cs-onion" /><Mid x={450} y={406}>Onion cells, stained</Mid></Show>
    </>
  );
}

function Plant({ line, onPick }: { line: number; onPick?: (part: CellPart) => void }) {
  const order: CellPart[] = ["wall", "membrane", "cytoplasm", "nucleus", "vacuole", "chloroplast"], now = onPick || line < 1 || line > 6 ? undefined : order[line - 1];
  const at = (part: CellPart) => !onPick && line > order.indexOf(part);
  return (
    <>
      <PlantCell seen={() => true} now={now} onPick={onPick} />
      <Pointer show={at("wall")} now={now === "wall"} x={128} y={78} toX={170} toY={88}>{["Cell wall"]}</Pointer>
      <Pointer show={at("membrane")} now={now === "membrane"} x={128} y={300} toX={176} toY={300}>{["Cell", "membrane"]}</Pointer>
      <Pointer show={at("cytoplasm")} now={now === "cytoplasm"} x={512} y={330} toX={400} toY={318}>{["Cytoplasm"]}</Pointer>
      <Pointer show={at("nucleus")} now={now === "nucleus"} x={128} y={200} toX={204} toY={206}>{["Nucleus"]}</Pointer>
      <Pointer show={at("vacuole")} now={now === "vacuole"} x={512} y={228} toX={384} toY={222}>{["Vacuole"]}</Pointer>
      <Pointer show={at("chloroplast")} now={now === "chloroplast"} x={504} y={110} toX={432} toY={116}>{["Chloroplast"]}</Pointer>
      {line === 0 && !onPick ? <Mid x={320} y={418} size={24}>Plant cell</Mid> : null}
    </>
  );
}

function Animal({ line }: { line: number }) {
  return (
    <>
      <Show when={line === 3} from="none"><path d={WALL} fill="none" stroke="#5d8a24" strokeWidth="7" strokeDasharray="14 12" transform="translate(-46 -30) scale(1.14)" opacity=".7" /></Show>
      <AnimalCell line={line} />
      <Pointer show={line >= 1 && line !== 3} now={line === 1} x={126} y={110} toX={196} toY={114}>{["Cell", "membrane"]}</Pointer>
      <Pointer show={line >= 2 && line !== 3} now={line === 2} x={126} y={226} toX={284} toY={218}>{["Nucleus"]}</Pointer>
      <Pointer show={line >= 2 && line !== 3} now={line === 2} x={516} y={190} toX={436} toY={206}>{["Cytoplasm"]}</Pointer>
      <Pointer show={line >= 4 && line !== 3} now={line === 4} x={516} y={312} toX={412} toY={288}>{["Small", "vacuole"]}</Pointer>
      <Mid x={320} y={424} size={24}>{line === 3 ? "No cell wall" : line >= 4 ? "No chloroplasts" : "Animal cell"}</Mid>
    </>
  );
}

const ROWS: [string, boolean, boolean, number][] = [["Cell membrane", true, true, 1], ["Cytoplasm", true, true, 1], ["Nucleus", true, true, 1], ["Cell wall", true, false, 2], ["One large vacuole", true, false, 2], ["Chloroplasts", true, false, 3]];
function Compare({ line }: { line: number }) {
  const mark = (yes: boolean, x: number, y: number) => yes ? <path d={`M${x - 11} ${y} l8 9 l15-18`} stroke="#1f7a3d" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /> : <path d={`M${x - 9} ${y - 9} l18 18 M${x + 9} ${y - 9} l-18 18`} stroke="#b3261e" strokeWidth="5" strokeLinecap="round" />;
  return (
    <>
      <g className="cell-step" style={{ transform: line === 0 ? "none" : "translate(290px,-14px) scale(.42)", transformOrigin: "0 0" }}><g transform={line === 0 ? "translate(-48 64) scale(.62)" : "translate(-140 -10) scale(.8)"} ><PlantCell seen={() => true} /></g></g>
      <g className="cell-step" style={{ transform: line === 0 ? "none" : "translate(458px,-14px) scale(.42)", transformOrigin: "0 0" }}><g transform={line === 0 ? "translate(270 64) scale(.62)" : "translate(-130 -10) scale(.8)"}><AnimalCell /></g></g>
      {line === 0 ? <><Mid x={151} y={338} size={24}>Plant cell</Mid><Mid x={466} y={338} size={24}>Animal cell</Mid></> : null}
      <Show when={line >= 1} from="translateY(16px)">
        <Mid x={372} y={136} size={19}>Plant</Mid><Mid x={534} y={136} size={19}>Animal</Mid>
        {ROWS.map(([name, plant, animal, from], i) => <g key={name} className="cell-step" style={{ opacity: line >= from ? 1 : 0 }}><rect x="36" y={148 + i * 46} width="568" height="40" rx="8" fill={line === from ? "#fff6cf" : "#ffffff"} stroke="#d6dee4" /><Tag x={54} y={175 + i * 46}>{name}</Tag>{mark(plant, 372, 168 + i * 46)}{mark(animal, 534, 168 + i * 46)}{name === "Chloroplasts" ? <text x="396" y={175 + i * 46} fontSize="19" fontWeight="600" fill={INK}>green parts</text> : null}</g>)}
      </Show>
    </>
  );
}

function Magnify({ line }: { line: number }) {
  const high = line >= 3;
  return (
    <>
      <Microscope x={128} y={176} scale={1.1} high={high} />
      <Show when={line >= 1}><rect x="178" y="26" width="112" height="42" rx="10" fill="#fff" stroke={INK} strokeWidth="2" /><Mid x={234} y={54} size={22}>× 10</Mid><path d="M176 48 L124 52" stroke={INK} strokeWidth="2" /></Show>
      <Show when={line >= 1}><rect x="8" y="176" width="80" height="42" rx="10" fill={high ? "#f0a43c" : "#a3bd12"} stroke={INK} strokeWidth="2" className="cell-step" /><Mid x={48} y={204} size={22}>{high ? "× 40" : "× 10"}</Mid><path d="M89 200 L124 204" stroke={INK} strokeWidth="2" /></Show>
      <Field id="cs-f4" x={450} y={176} r={138} pattern="cs-onion" zoom={line === 0 ? 0.25 : high ? 2 : 0.5} />
      <rect x="70" y="376" width="500" height="52" rx="12" fill={INK} />
      <Mid x={320} y={411} size={26} fill="#fff">{line === 0 ? "Eyepiece × objective" : line === 1 ? "10 × 10 = ?" : line === 2 ? "10 × 10 = 100 times" : line === 3 ? "10 × 40 = 400 times" : "Looks bigger, same real size"}</Mid>
    </>
  );
}

function Matter({ line }: { line: number }) {
  const card = (i: number, x: number, words: [string, string], art: ReactNode) => <g className="cell-step" style={{ opacity: line >= i ? 1 : 0, transform: line >= i ? "none" : "translateY(24px)" }}><rect x={x} y="70" width="186" height="280" rx="16" fill="#fff" stroke={line === i ? "#a3bd12" : "#d6dee4"} strokeWidth={line === i ? 5 : 2} />{art}<Mid x={x + 93} y={294} size={20}>{words[0]}</Mid><text x={x + 93} y={322} textAnchor="middle" fontSize="20" fill={INK}>{words[1]}</text></g>;
  return (
    <>
      {card(0, 26, ["Root hair cell", "takes in water"], <><path d="M66 126 H112 V176 Q176 172 190 184 Q198 194 184 202 Q160 208 112 206 V252 H66Z" fill="#fdf3dc" stroke="#a9762b" strokeWidth="4" /><circle cx="88" cy="156" r="11" fill="url(#cs-nucleus)" />{[0, 1, 2].map((i) => <path key={i} className="cell-water" style={{ animationDelay: `${i * 0.5}s` }} d={`M${150 + i * 18} ${236} q7 11 0 16 q-7-5 0-16Z`} fill="#3f9bd0" />)}</>)}
      {card(1, 227, ["Red blood cell", "carries oxygen"], <g className="cell-drift">{[[290, 150], [350, 186], [294, 222]].map(([x, y]) => <g key={y} transform={`translate(${x} ${y}) rotate(-18)`}><ellipse rx="33" ry="23" fill="#d23b3b" stroke="#8d1c1c" strokeWidth="3" /><ellipse rx="16" ry="9" fill="#a62727" /></g>)}</g>)}
      {card(2, 428, ["Leaf cell", "makes food"], <><rect x="466" y="122" width="110" height="130" rx="14" fill="#e6f4c8" stroke="#6d9c37" strokeWidth="6" /><rect x="492" y="156" width="58" height="62" rx="16" fill="url(#cs-vacuole)" />{[[492, 140, 0], [548, 140, 10], [562, 190, 90], [548, 236, 0], [492, 236, 6], [479, 190, 90]].map(([x, y, turn]) => <Chloroplast key={`${x}${y}`} x={x} y={y} turn={turn} r={0.62} />)}<g className="cell-glow"><circle cx="586" cy="102" r="17" fill="#ffcf3f" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M0-23V-30" transform={`translate(586 102) rotate(${a})`} stroke="#e0a313" strokeWidth="4" strokeLinecap="round" />)}</g></>)}
      <Show when={line >= 3} from="translateY(14px)"><Mid x={320} y={402} size={25}>Cells keep living things alive</Mid></Show>
    </>
  );
}

const SCENES: Record<string, (props: { line: number; onPick?: (part: CellPart) => void }) => ReactNode> = { wonder: Wonder, cells: Cells, slide: Slide, plant: Plant, animal: Animal, compare: Compare, magnify: Magnify, matter: Matter, end: End };
type Shot = { scene: string; line: number };

export function CellStage({ scene, line, onPick, label }: Props) {
  // The last scene stays for a moment, so one picture grows into the next instead of cutting.
  const [shot, setShot] = useState<{ now: Shot; leaving?: Shot }>({ now: { scene, line } });
  if (shot.now.scene !== scene) setShot({ now: { scene, line }, leaving: shot.now });
  else if (shot.now.line !== line) setShot({ ...shot, now: { scene, line } });
  const leaving = shot.leaving;
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setShot((old) => (old.leaving === leaving ? { now: old.now } : old)), 1200);
    return () => window.clearTimeout(timer);
  }, [leaving]);
  const layers = leaving && leaving.scene !== scene ? [{ ...leaving, out: true }, { scene, line, out: false }] : [{ scene, line, out: false }];
  return (
    <svg viewBox="0 0 640 440" className="cell-stage block h-auto w-full" role={onPick ? "group" : "img"} aria-label={label} style={{ fontFamily: "'Assignment Hub Sans',Arial,sans-serif" }}>
      <Defs /><rect width="640" height="440" fill="url(#cs-back)" />
      <g aria-hidden="true" fill="#0e6e6e" opacity=".055">{[[70, 80, 60], [560, 370, 84], [590, 60, 34], [40, 380, 40], [330, 24, 26]].map(([x, y, r], i) => <circle key={x} className="cell-float" style={{ animationDelay: `${-i * 3}s` }} cx={x} cy={y} r={r} />)}</g>
      {layers.map((row) => {
        const Scene = SCENES[row.scene];
        return <g key={row.scene} className={`cell-layer ${row.out ? "cell-out" : "cell-in"}`} aria-hidden={row.out || undefined}><Scene line={row.line} onPick={row.out ? undefined : onPick} /></g>;
      })}
    </svg>
  );
}
export { PlantCell, Defs as CellDefs };
