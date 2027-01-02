/** Original practice diagrams. Every size is in millimetres on an A4 page turned sideways. */
export const PAGE = { w: 297, h: 210 };
export type XY = [number, number];
export type Kind = "area" | "line" | "point";
export interface Part {
  id: string; name: string; kind: Kind;
  /** One or more outlines, paths or positions. */
  shapes: XY[][];
  /** Does the learner need it to answer the questions? */
  need: boolean; why: string;
  /** Where the print copy puts the label. Parts without one are not named in print. */
  label?: XY; key?: string;
  /** Parts that stand for the same thing and should feel the same. */
  group?: string;
}
export interface Diagram {
  id: string; title: string; subject: string; purpose: string; questions: string[];
  parts: Part[];
  /** Areas that touch, so they must feel different. */
  touching: [string, string][];
  /** The narrowest width that must stay wide enough to feel, as drawn at full size. */
  narrow?: { name: string; mm: number };
}

const box = (x: number, y: number, w: number, h: number): XY[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const oval = (cx: number, cy: number, rx: number, ry: number, turn = 0): XY[] =>
  Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry, t = (turn * Math.PI) / 180;
    return [cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t)];
  });
const wave = (x1: number, x2: number, y: number, h: number, n: number): XY[] =>
  Array.from({ length: n * 8 + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / (n * 8), y + Math.sin((i / 8) * Math.PI * 2) * h]);

export const DIAGRAMS: Diagram[] = [
  {
    id: "soil", title: "Layers of soil", subject: "Science", purpose: "Name the layers in order and compare how deep they are.",
    questions: ["Which layer is at the top?", "Which layer is the deepest?"],
    parts: [
      { id: "top", name: "topsoil", kind: "area", shapes: [box(50, 55, 120, 24)], need: true, why: "The questions ask about the order of the layers.", label: [190, 60], key: "ts" },
      { id: "sub", name: "subsoil", kind: "area", shapes: [box(50, 79, 120, 36)], need: true, why: "The questions ask about the order of the layers.", label: [214, 92], key: "ss" },
      { id: "stones", name: "broken rock", kind: "area", shapes: [box(50, 115, 120, 30)], need: true, why: "The questions ask about the order of the layers.", label: [171, 125], key: "br" },
      { id: "rock", name: "solid rock", kind: "area", shapes: [box(50, 145, 120, 38)], need: true, why: "It is the answer to the second question.", label: [200, 160], key: "sr" },
      { id: "grass", name: "grass", kind: "line", shapes: Array.from({ length: 12 }, (_, i) => [[55 + i * 10, 54], [53 + i * 10, 46]] as XY[]), need: false, why: "Many short lines feel like clutter, and no question asks about grass." },
      { id: "worms", name: "worms", kind: "line", shapes: [wave(70, 92, 67, 2, 2), wave(120, 142, 68, 2, 2)], need: false, why: "Lines inside a texture are hard to follow. Say it in the reading note if it matters." },
      { id: "sun", name: "sun", kind: "area", shapes: [oval(150, 30, 10, 10)], need: false, why: "It is decoration in print." },
      { id: "frame", name: "picture frame", kind: "line", shapes: [[[40, 15], [182, 15], [182, 190], [40, 190], [40, 15]]], need: false, why: "An extra line around the picture has no meaning for the fingers." },
    ],
    touching: [["top", "sub"], ["sub", "stones"], ["stones", "rock"]],
  },
  {
    id: "school", title: "Map of a school compound", subject: "Finding your way", purpose: "Walk safely from the gate to the classrooms and find water.",
    questions: ["What do you pass on the way from the gate to the classrooms?", "Where is the water tap?"],
    parts: [
      { id: "class", name: "classrooms", kind: "area", shapes: [box(60, 30, 85, 28)], need: true, why: "It is where the walk ends.", label: [160, 24], key: "cl" },
      { id: "office", name: "office", kind: "area", shapes: [box(145, 98, 42, 30)], need: true, why: "The path passes it, so it tells the walker where they are.", label: [200, 104], key: "of" },
      { id: "field", name: "field", kind: "area", shapes: [box(38, 98, 48, 62)], need: true, why: "It is a large open space beside the path.", label: [28, 168], key: "fd" },
      { id: "path", name: "path", kind: "line", shapes: [[[115, 186], [115, 59]]], need: true, why: "It is the route.", label: [119, 74], key: "pa" },
      { id: "gate", name: "gate", kind: "point", shapes: [[[115, 190]]], need: true, why: "It is where the walk starts.", label: [136, 190], key: "ga" },
      { id: "tap", name: "tap", kind: "point", shapes: [[[165, 72]]], need: true, why: "The second question asks for it.", label: [171, 69], key: "tp" },
      { id: "trees", name: "trees", kind: "point", shapes: [[[48, 78]], [[62, 82]], [[76, 77]], [[205, 60]], [[214, 76]], [[202, 88]], [[200, 150]], [[212, 162]], [[196, 170]]], need: false, why: "Nine extra points hide the two points that matter." },
      { id: "car", name: "parked car", kind: "area", shapes: [box(150, 150, 26, 12)], need: false, why: "It moves, so it should never be on a map." },
      { id: "beds", name: "flower beds", kind: "line", shapes: [wave(60, 105, 65, 1.6, 5)], need: false, why: "It is decoration and sits where the path should be clear." },
    ],
    touching: [],
  },
  {
    id: "rain", title: "Rainfall in five months", subject: "Mathematics", purpose: "Compare the months and find the wettest one.",
    questions: ["Which month had the most rain?", "Which two months had the same rain?"],
    parts: [
      ...([["Jan", 40, 30], ["Feb", 25, 62], ["Mar", 70, 94], ["Apr", 110, 126], ["May", 70, 158]] as [string, number, number][]).map(([name, h, x]): Part => ({
        id: name.toLowerCase(), name, kind: "area", shapes: [box(x + 20, 165 - h, 16, h)], need: true, why: "The questions compare all five months.", label: [x + 20, 178], group: "bars",
      })),
      { id: "axis", name: "axis lines", kind: "line", shapes: [[[42, 40], [42, 165], [205, 165]]], need: true, why: "The bars are measured from these lines." },
      { id: "grid", name: "grid lines", kind: "line", shapes: [55, 77, 99, 121, 143].map((y) => [[42, y], [205, y]] as XY[]), need: false, why: "The questions only compare heights. Grid lines compete with the bars." },
      { id: "cloud", name: "rain cloud", kind: "area", shapes: [oval(75, 45, 22, 10)], need: false, why: "It is decoration in print." },
      { id: "shadow", name: "bar shadows", kind: "area", shapes: [[30, 40], [62, 25], [94, 70], [126, 110], [158, 70]].map(([x, h]) => box(x + 36, 169 - h, 5, h - 4)), need: false, why: "A 3D effect feels like a second, thinner bar." },
    ],
    touching: [], narrow: { name: "The bars", mm: 16 },
  },
  {
    id: "plant", title: "Parts of a flowering plant", subject: "Science", purpose: "Find the four main parts and say where each one is.",
    questions: ["Which part is under the ground?", "Which part holds up the flower?"],
    parts: [
      { id: "flower", name: "flower", kind: "area", shapes: [oval(115, 45, 24, 20)], need: true, why: "It is one of the four parts.", label: [165, 32], key: "fl" },
      { id: "leaves", name: "leaves", kind: "area", shapes: [oval(83, 104, 27, 10, 18), oval(147, 96, 27, 10, -18)], need: true, why: "They are one of the four parts.", label: [182, 88], key: "lv" },
      { id: "stem", name: "stem", kind: "line", shapes: [[[115, 66], [115, 142]]], need: true, why: "It is the answer to the second question.", label: [119, 126], key: "st" },
      { id: "roots", name: "roots", kind: "line", shapes: [[[115, 150], [115, 188]], [[115, 152], [88, 180]], [[115, 152], [142, 180]]], need: true, why: "They are the answer to the first question.", label: [166, 172], key: "rt" },
      { id: "ground", name: "ground", kind: "line", shapes: [[[45, 146], [110, 146]], [[120, 146], [205, 146]]], need: true, why: "Without it, nobody can tell what is under the ground.", label: [214, 143], key: "gr" },
      { id: "veins", name: "leaf veins", kind: "line", shapes: [[[60, 97], [106, 111]], [[124, 103], [170, 89]]], need: false, why: "Thin lines inside a texture cannot be followed by touch." },
      { id: "fly", name: "butterfly", kind: "area", shapes: [oval(55, 48, 8, 11, -25), oval(70, 48, 8, 11, 25)], need: false, why: "It is decoration in print." },
      { id: "sky", name: "sun", kind: "area", shapes: [oval(190, 26, 11, 11)], need: false, why: "No question asks about it." },
    ],
    touching: [],
  },
];
