export type NoteValue = 4 | 2 | 1 | 0.5;
export const NOTES: { value: NoteValue; name: string; beats: string; colour: string; colourName: string }[] = [
  { value: 4, name: "Semibreve", beats: "4 beats", colour: "#5cb8ee", colourName: "Blue" },
  { value: 2, name: "Minim", beats: "2 beats", colour: "#ffd43b", colourName: "Yellow" },
  { value: 1, name: "Crotchet", beats: "1 beat", colour: "#6cc24a", colourName: "Green" },
  { value: 0.5, name: "Quaver", beats: "½ beat", colour: "#f4694c", colourName: "Red" },
];
export type Formation = "Circle" | "Two lines" | "Pairs" | "V shape" | "Half circle";
export type Instrument = "Nyatiti" | "Orutu" | "Chivoti" | "Abu" | "Isukuti drum" | "Snare drum" | "Kayamba" | "Maracas";
export type Dance = "Adumu" | "Chakacha" | "Mwomboko" | "Isukuti";
/** A missing note or step is null. */
export type Figure =
  | { kind: "bar"; notes: (NoteValue | null)[] }
  | { kind: "staff"; step: number }
  | { kind: "instrument"; name: Instrument }
  | { kind: "formation"; shape: Formation }
  | { kind: "steps"; steps: (string | null)[] }
  | { kind: "dance"; name: Dance };
export type Item = { id: string; prompt: string; figure?: Figure; options: string[]; answer: string; why: string };
type Base = {
  slug: string;
  subject: "Music" | "Dance";
  title: string;
  goal: string;
  instructions: string;
  accent: string;
  wash: string;
};
export type Worksheet = Base &
  (
    | { kind: "questions"; items: Item[]; draw?: string }
    | { kind: "colour" }
    | { kind: "plan" }
  );

/** The picture's areas in drawing order. Each is coloured by its note value. */
export const PICTURE: { id: string; label: string; value: NoteValue; path: string; x: number; y: number }[] = [
  { id: "sky", label: "Sky", value: 4, path: "M10 10H590V250H10Z", x: 250, y: 60 },
  { id: "sun", label: "Sun", value: 2, path: "M530 90A50 50 0 1 1 430 90A50 50 0 1 1 530 90Z", x: 480, y: 90 },
  { id: "hills", label: "Hills", value: 1, path: "M10 250V190Q90 110 180 190Q270 120 370 200Q470 130 590 200V250Z", x: 480, y: 212 },
  { id: "ground", label: "Grass", value: 1, path: "M10 250H590V410H10Z", x: 385, y: 330 },
  { id: "river", label: "River", value: 4, path: "M10 350Q90 320 180 350T370 360L380 410H10Z", x: 110, y: 376 },
  { id: "wall", label: "House wall", value: 2, path: "M60 230H200V320H60Z", x: 130, y: 278 },
  { id: "roof", label: "Roof", value: 0.5, path: "M35 235L130 145L225 235Z", x: 130, y: 208 },
  { id: "trunk", label: "Tree trunk", value: 0.5, path: "M252 215H310V320H252Z", x: 281, y: 278 },
  { id: "leaves", label: "Leaves", value: 1, path: "M345 175A64 58 0 1 1 217 175A64 58 0 1 1 345 175Z", x: 281, y: 172 },
  { id: "drum", label: "Drum body", value: 0.5, path: "M425 280L450 395H550L575 280Z", x: 500, y: 358 },
  { id: "skin", label: "Drum skin", value: 2, path: "M575 280A75 26 0 1 1 425 280A75 26 0 1 1 575 280Z", x: 500, y: 290 },
];

/** Treble staff: 0 is the bottom line. */
export const staffLetter = (step: number) => "EFGABCDEF"[step];
const noteNames = NOTES.map((note) => note.name);
const nameOf = (value: NoteValue) => NOTES.find((note) => note.value === value)!.name;
const bar = (id: string, answer: NoteValue, notes: (NoteValue | null)[], why: string): Item => ({
  id, prompt: "Which note completes this bar of 4 beats?", figure: { kind: "bar", notes }, options: noteNames, answer: nameOf(answer), why,
});
const staff = (word: string, steps: number[]): Item[] =>
  steps.map((step, i) => ({
    id: `${word}-${i + 1}`,
    prompt: `Word ${word === "one" ? 1 : 2}, note ${i + 1}`,
    figure: { kind: "staff", step },
    options: ["A", "B", "C", "D", "E", "F", "G"],
    answer: staffLetter(step),
    why: step % 2
      ? "The spaces, from the bottom, are F A C E."
      : "The lines, from the bottom, are E G B D F.",
  }));
const families = ["Strings", "Wind", "Drums", "Shaken"];
const instrument = (name: Instrument, answer: string, why: string): Item => ({
  id: name, prompt: name, figure: { kind: "instrument", name }, options: families, answer, why,
});
const shapes: Formation[] = ["Circle", "Two lines", "Pairs", "V shape", "Half circle"];
const formation = (shape: Formation, why: string): Item => ({
  id: shape, prompt: "What is this formation called?", figure: { kind: "formation", shape }, options: shapes, answer: shape, why,
});
const steps = (id: string, answer: string, options: string[], row: (string | null)[], why: string): Item => ({
  id, prompt: "What is the missing step?", figure: { kind: "steps", steps: row }, options, answer, why,
});
const dances: Dance[] = ["Adumu", "Chakacha", "Mwomboko", "Isukuti"];
const peoples = ["Maasai", "Swahili", "Kikuyu", "Isukha and Idakho"];
const clue = (name: Dance, prompt: string, why: string): Item => ({
  id: `clue-${name}`, prompt, figure: { kind: "dance", name }, options: dances, answer: name, why,
});
const people = (name: Dance, answer: string, why: string): Item => ({
  id: `people-${name}`, prompt: `Which people dance ${name}?`, options: peoples, answer, why,
});

export const WORKSHEETS: Worksheet[] = [
  { slug: "colour-the-notes", subject: "Music", kind: "colour", title: "Colour by note value", goal: "Know how long each note lasts", instructions: "Look at the note in each part of the picture. Use the key to choose its colour.", accent: "#c2410c", wash: "#fff1e6" },
  { slug: "finish-the-rhythm", subject: "Music", kind: "questions", title: "Finish the rhythm", goal: "Make bars of 4 beats", instructions: "Each bar needs 4 beats. Clap it, count it, then choose the missing note.", accent: "#c2255c", wash: "#ffeaf2", items: [
    bar("1", 1, [1, 1, 1, null], "1 + 1 + 1 = 3, so 1 more beat is needed."),
    bar("2", 2, [2, null], "2 + 2 = 4 beats."),
    bar("3", 1, [0.5, 0.5, 1, 1, null], "½ + ½ + 1 + 1 = 3, so 1 more beat is needed."),
    bar("4", 2, [null, 1, 1], "1 + 1 = 2, so 2 more beats are needed."),
    bar("5", 0.5, [2, 1, 0.5, null], "2 + 1 + ½ = 3½, so ½ a beat is needed."),
    bar("6", 4, [null], "One semibreve lasts for the whole bar."),
  ] },
  { slug: "name-the-notes", subject: "Music", kind: "questions", title: "Secret words on the staff", goal: "Read notes on the treble staff", instructions: "Name each note. The letters spell two words.", accent: "#1971c2", wash: "#e8f4ff", items: [...staff("one", [1, 3, 5, 7]), ...staff("two", [4, 0, 3, 6])] },
  { slug: "instrument-families", subject: "Music", kind: "questions", title: "Instrument families", goal: "Sort instruments by how they make sound", instructions: "How does each instrument make its sound? Choose its family.", accent: "#2b8a3e", wash: "#e9f9ec", items: [
    instrument("Nyatiti", "Strings", "The nyatiti is a Luo instrument. The player plucks its strings."),
    instrument("Chivoti", "Wind", "The chivoti is a Digo flute. The player blows into it."),
    instrument("Isukuti drum", "Drums", "This drum is from western Kenya. Hitting the skin makes the sound."),
    instrument("Kayamba", "Shaken", "The kayamba is common at the Kenyan coast. Shaking it makes it rattle."),
    instrument("Orutu", "Strings", "The orutu is a Luo fiddle with one string, played with a bow."),
    instrument("Maracas", "Shaken", "Seeds or beads inside the maracas rattle when shaken."),
    instrument("Abu", "Wind", "The abu is a Luo horn made from gourds. The player blows into it."),
    instrument("Snare drum", "Drums", "The player hits the skin with sticks."),
  ] },
  { slug: "dance-formations", subject: "Dance", kind: "questions", title: "Dance formations", goal: "Name and design dance shapes", instructions: "Each dot is a dancer seen from above. Name each formation.", draw: "Now place 8 dancers to make your own formation.", accent: "#7048e8", wash: "#f1edff", items: [
    formation("Circle", "Everyone is the same distance from the middle."),
    formation("Two lines", "The dancers stand in two straight rows."),
    formation("V shape", "One dancer is at the point and two lines spread out."),
    formation("Pairs", "The dancers stand two by two."),
    formation("Half circle", "The dancers make a curve with one side open."),
  ] },
  { slug: "count-in-eights", subject: "Dance", kind: "questions", title: "Count and step in 8s", goal: "Keep a step pattern over 8 counts", instructions: "Count 1 to 8 aloud and do the steps. Find the missing one.", accent: "#b35900", wash: "#fff6db", items: [
    steps("1", "Clap", ["Left", "Right", "Clap"], ["Left", "Right", "Left", "Clap", "Left", "Right", "Left", null], "The first four counts repeat, so count 8 is the same as count 4."),
    steps("2", "Stamp", ["Step", "Stamp", "Turn"], ["Step", "Step", "Stamp", "Stamp", "Step", "Step", null, "Stamp"], "Two steps are followed by two stamps."),
    steps("3", "Right", ["Left", "Right", "Close"], ["Left", "Close", "Right", "Close", "Left", "Close", null, "Close"], "The side steps go left, then right."),
    steps("4", "Turn", ["Front", "Back", "Turn"], ["Front", "Front", "Front", "Turn", "Back", "Back", "Back", null], "Each group of three steps ends with a turn."),
    { id: "5", prompt: "A dance uses 8 counts twice. How many counts is that?", options: ["8", "12", "16"], answer: "16", why: "8 + 8 = 16 counts." },
    { id: "6", prompt: "You split 8 counts into two equal parts. On which count does part two start?", options: ["4", "5", "8"], answer: "5", why: "Part one is counts 1 to 4, so part two starts on 5." },
  ] },
  { slug: "plan-a-dance", subject: "Dance", kind: "plan", title: "Plan your own 16-count dance", goal: "Create a short dance", instructions: "Choose a move, a level and a formation for each 4 counts. Then practise it slowly.", accent: "#0b7285", wash: "#e3fafc" },
  { slug: "dances-of-kenya", subject: "Dance", kind: "questions", title: "Dances of Kenya", goal: "Connect dances with their people", instructions: "Read each clue and choose the dance. Then match each dance to its people.", accent: "#c92a2a", wash: "#ffefec", items: [
    clue("Adumu", "Young warriors take turns to jump high.", "Adumu is the Maasai jumping dance."),
    clue("Chakacha", "A coast dance linked with weddings and danced by women.", "Chakacha comes from the Swahili people of the coast."),
    clue("Mwomboko", "Danced to an accordion and a metal ring called karing’aring’a.", "Mwomboko music uses the accordion and karing’aring’a."),
    clue("Isukuti", "An energetic dance with drums and a lead singer.", "Isukuti is a drum dance from western Kenya. UNESCO listed it in 2014 as heritage that needs protecting."),
    people("Mwomboko", "Kikuyu", "Mwomboko is a Kikuyu dance."),
    people("Isukuti", "Isukha and Idakho", "The Isukha and Idakho live in western Kenya."),
    people("Adumu", "Maasai", "Adumu is a Maasai dance."),
    people("Chakacha", "Swahili", "Chakacha is a Swahili dance from the coast."),
  ] },
];

export const PLAN_FIELDS = [
  { key: "move", label: "Move", options: ["Step", "Stamp", "Clap", "Jump", "Turn", "Sway"] },
  { key: "level", label: "Level", options: ["Low", "Middle", "High"] },
  { key: "shape", label: "Formation", options: shapes },
] as const;

export type Answers = Record<string, string>;
/** What can be marked: answers to questions, or the note value of each picture area. */
export function answerKey(sheet: Worksheet): { id: string; answer: string }[] {
  if (sheet.kind === "questions") return sheet.items;
  if (sheet.kind === "colour") return PICTURE.map((area) => ({ id: area.id, answer: String(area.value) }));
  return [];
}
export function mark(sheet: Worksheet, answers: Answers) {
  const key = answerKey(sheet);
  return { score: key.filter((row) => answers[row.id] === row.answer).length, total: key.length };
}
/** Grades 4–9 do music and dance in Creative Arts; senior learners only if they take the subject. */
export function worksheetsAvailable(grade: number | null, subjects?: string[]) {
  if (!grade || grade < 4) return false;
  return grade < 10 || !subjects || subjects.some((subject) => /music|dance/i.test(subject));
}
