import cell from "./cell-lesson.json";
import cellParts from "./cell-parts.json";
import circulation from "./circulation-lesson.json";
import circulationParts from "./circulation-parts.json";
import hormones from "./hormones-lesson.json";
import hormonesParts from "./hormones-parts.json";
import hydrocarbons from "./hydrocarbons-lesson.json";
import hydrocarbonsParts from "./hydrocarbons-parts.json";
import mendel from "./mendel-lesson.json";
import mendelParts from "./mendel-parts.json";
import menstrual from "./menstrual-lesson.json";
import menstrualParts from "./menstrual-parts.json";
import rhythm from "./rhythm-lesson.json";
import rhythmParts from "./rhythm-parts.json";

export type Scene = { id: string; title: string; start: number; lines: { start: number; text: string }[] };
export type Quick = { ask: string; options: string[]; answer: string; why: string };
export type Lesson = {
  title: string; subject: string; about: string;
  files: { film: string; sound: string; cover: string; question: string; worksheet?: string };
  /** What each choice uses, in MB. The learner sees this before playing. */
  megabytes: { film: number; sound: number };
  length: number; scenes: Scene[];
  /** The lesson stops at this second and asks the learner to find a part. Shapes are outlines on the question picture, described without the name. */
  find: { stopAt: number; ask: string; picture: string; answer: string; shapes: { part: string; words: string; path: string }[]; notes: Record<string, string> };
  quick: Quick[];
  worksheet: string;
  /** Who made the 3D models, when their licence asks for it. */
  credit?: { text: string; licence: string; link: string };
};
const startOf = (scenes: Scene[], id: string) => scenes.find((scene) => scene.id === id)!.start;
const lastBefore = (rows: { start: number }[], seconds: number) => Math.max(0, rows.filter((row) => seconds >= row.start - 0.02).length - 1);
/** Which part, and which sentence in it, belongs to this second of the lesson. */
export function placeAt(scenes: Scene[], seconds: number) {
  const index = lastBefore(scenes, seconds);
  return { index, line: lastBefore(scenes[index].lines, seconds + 0.15) };
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const CELL: Lesson = {
  ...cell, title: "The cell", subject: "Integrated Science", about: "Integrated Science, Grade 8. Covers sub-strand 2.1, The Cell.",
  find: {
    stopAt: startOf(cell.scenes, "animal") - 0.05, ask: "Tap the part that controls the activities of the cell.", picture: "A plant cell. Choose a part.", answer: "nucleus", shapes: cellParts,
    notes: {
      wall: "That is the cell wall. It supports the cell.",
      membrane: "That is the cell membrane. It controls what goes in and out.",
      cytoplasm: "That is the cytoplasm. It is the jelly inside the cell.",
      nucleus: "Correct. The nucleus controls the activities of the cell.",
      vacuole: "That is the vacuole. It holds cell sap.",
      chloroplast: "That is a chloroplast. It traps light to make food.",
    },
  },
  quick: [
    { ask: "Which part is found in a plant cell but not in an animal cell?", options: ["Nucleus", "Cell wall", "Cytoplasm"], answer: "Cell wall", why: "An animal cell has only a cell membrane around it." },
    { ask: "What does the cell membrane do?", options: ["Makes food", "Holds cell sap", "Controls what goes in and out"], answer: "Controls what goes in and out", why: "Both plant and animal cells have a cell membrane." },
    { ask: "The eyepiece is ×10 and the objective is ×40. What is the magnification?", options: ["×50", "×400", "×4"], answer: "×400", why: "Multiply the two lenses: 10 × 40 = 400." },
    { ask: "Why do onion bulb cells have no chloroplasts?", options: ["They do not make food from light", "They have no nucleus", "They are animal cells"], answer: "They do not make food from light", why: "Chloroplasts are in the green parts of plants." },
  ],
  worksheet: "Label the cell, compare two cells and work out magnification.",
};

export const CIRCULATION: Lesson = {
  ...circulation, title: "The circulatory system", subject: "Integrated Science", about: "For Grade 8. Builds on Grade 6 Science and Technology 1.3, Human circulatory system.",
  find: {
    stopAt: startOf(circulation.scenes, "flow") - 0.05, ask: "Tap the chamber that pumps blood to almost the whole body.", picture: "A heart cut open, facing you. Choose a chamber.", answer: "left-ventricle", shapes: circulationParts,
    notes: {
      "right-atrium": "That is the right atrium. It receives blood from the body.",
      "left-atrium": "That is the left atrium. It receives blood from the lungs.",
      "right-ventricle": "That is the right ventricle. It pumps blood to the lungs.",
      "left-ventricle": "Correct. The left ventricle has the thickest wall.",
    },
  },
  quick: [
    { ask: "Which vessels carry blood away from the heart?", options: ["Veins", "Arteries", "Capillaries"], answer: "Arteries", why: "Veins bring blood back to the heart." },
    { ask: "What do the valves in the heart do?", options: ["Stop blood flowing backwards", "Make red blood cells", "Add oxygen to blood"], answer: "Stop blood flowing backwards", why: "They open to let blood through, then shut." },
    { ask: "Which part of blood carries oxygen?", options: ["Platelets", "White blood cells", "Red blood cells"], answer: "Red blood cells", why: "White blood cells fight germs, and platelets help blood to clot." },
    { ask: "Amina counts 35 taps in 30 seconds. How many beats is that in one minute?", options: ["35", "70", "105"], answer: "70", why: "One minute is two lots of 30 seconds: 35 × 2 = 70." },
  ],
  worksheet: "Label the heart, follow the blood, work out a pulse and plan healthy habits.",
  credit: { text: "3D anatomy: Z-Anatomy (Gauthier Kervyn and Marcin Zielinski), derived from BodyParts3D (Kousaku Okubo, DBCLS), adapted. The film and its pictures are shared under", licence: "CC BY-SA 4.0", link: "https://creativecommons.org/licenses/by-sa/4.0/" },
};

export const MENSTRUAL: Lesson = {
  ...menstrual, title: "The menstrual cycle", subject: "Integrated Science", about: "Integrated Science, Grade 8. Covers the menstrual cycle in sub-strand 2.3, Reproduction in human beings.",
  find: {
    stopAt: startOf(menstrual.scenes, "days") - 0.05, ask: "Tap the organs that store the eggs.", picture: "The organs where the cycle happens, seen from the front. Choose a part.", answer: "ovaries", shapes: menstrualParts,
    notes: {
      uterus: "That is the uterus, or womb. Its lining changes during the cycle.",
      lining: "That is the lining of the uterus. It grows, then breaks down.",
      cervix: "That is the cervix. It is the narrow neck of the uterus.",
      tubes: "Those are the fallopian tubes, or oviducts. They lead to the uterus.",
      ovaries: "Correct. The ovaries store the eggs.",
    },
  },
  quick: [
    { ask: "What is day 1 of the menstrual cycle?", options: ["The first day of bleeding", "The day of ovulation", "The last day of bleeding"], answer: "The first day of bleeding", why: "The days are counted from there until the next period starts." },
    { ask: "What happens at ovulation?", options: ["The lining breaks down", "An ovary releases an egg", "The period ends"], answer: "An ovary releases an egg", why: "The egg then moves into the fallopian tube." },
    { ask: "Achieng's period started on 3 March. The next one started on 31 March. How long was that cycle?", options: ["3 days", "28 days", "31 days"], answer: "28 days", why: "Count from 3 March up to 30 March. Day 1 of the next cycle is 31 March." },
    { ask: "Which of these needs a check at a clinic?", options: ["A cycle of 30 days", "A period that lasts 4 days", "Bleeding between periods"], answer: "Bleeding between periods", why: "The other two are common in healthy cycles." },
  ],
  worksheet: "Label the organs, order the stages, work out cycle lengths and make a plan.",
};

export const HORMONES: Lesson = {
  ...hormones, title: "Hormones of the menstrual cycle", subject: "Biology", about: "Biology, Grade 11. Covers the role of hormones in human reproduction, in sub-strand 3.1, Reproduction in Animals.",
  find: {
    stopAt: startOf(hormones.scenes, "check") - 0.05, ask: "Tap the hormone that keeps the lining thick after ovulation.", picture: "Four hormone curves over 28 days, above the thickness of the lining. Choose a curve.", answer: "progesterone", shapes: hormonesParts,
    notes: {
      oestrogen: "Curve A is oestrogen. It rebuilds the lining before ovulation.",
      lh: "Curve B is LH. Its surge releases the egg.",
      progesterone: "Correct. Curve C is progesterone, from the corpus luteum.",
      fsh: "Curve D is FSH. It ripens the follicle.",
    },
  },
  quick: [
    { ask: "Which hormone makes a follicle grow in the ovary?", options: ["FSH", "Progesterone", "hCG"], answer: "FSH", why: "FSH is follicle stimulating hormone. It comes from the pituitary gland." },
    { ask: "What makes progesterone after ovulation?", options: ["The pituitary gland", "The corpus luteum", "The lining of the uterus"], answer: "The corpus luteum", why: "LH turns the empty follicle into the corpus luteum." },
    { ask: "The egg is not fertilised. What happens to oestrogen and progesterone?", options: ["Both fall", "Both rise", "Only oestrogen falls"], answer: "Both fall", why: "The corpus luteum breaks down, so it stops making them. The lining then breaks down." },
    { ask: "How does hCG stop the next period?", options: ["It releases another egg", "It keeps the corpus luteum working", "It lowers progesterone"], answer: "It keeps the corpus luteum working", why: "Progesterone then stays high, so the lining stays in place." },
  ],
  worksheet: "Read the graph, match each hormone to its work and explain what happens to the egg.",
  credit: { text: "Brain model: Z-Anatomy (Gauthier Kervyn and Marcin Zielinski), derived from BodyParts3D (Kousaku Okubo, DBCLS), adapted. The film and its pictures are shared under", licence: "CC BY-SA 4.0", link: "https://creativecommons.org/licenses/by-sa/4.0/" },
};

export const HYDROCARBONS: Lesson = {
  ...hydrocarbons, title: "Hydrocarbons: alkanes, alkenes and alkynes", subject: "Chemistry", about: "Chemistry, Grade 11. Covers the three families, their names and the bromine water test, in sub-strand 3.1, Hydrocarbons.",
  find: {
    stopAt: startOf(hydrocarbons.scenes, "check") - 0.05, ask: "Tap the molecule that fits the formula CₙH₂ₙ.", picture: "Four molecule models. Black balls are carbon and white balls are hydrogen. Choose a molecule.", answer: "propene", shapes: hydrocarbonsParts,
    notes: {
      ethane: "Molecule A is ethane, C₂H₆. It fits CₙH₂ₙ₊₂, so it is an alkane.",
      propene: "Correct. Molecule B is propene, C₃H₆. It has one double bond.",
      propane: "Molecule C is propane, C₃H₈. It fits CₙH₂ₙ₊₂, so it is an alkane.",
      ethyne: "Molecule D is ethyne, C₂H₂. It fits CₙH₂ₙ₋₂, so it is an alkyne.",
    },
  },
  quick: [
    { ask: "An alkane has 6 carbon atoms. What is its molecular formula?", options: ["C₆H₁₀", "C₆H₁₂", "C₆H₁₄"], answer: "C₆H₁₄", why: "Alkanes fit CₙH₂ₙ₊₂, and 2 × 6 + 2 = 14." },
    { ask: "Which of these is saturated?", options: ["Ethene", "Propane", "Ethyne"], answer: "Propane", why: "Its name ends in -ane, so it has only single bonds between its carbon atoms." },
    { ask: "Ethene is bubbled through orange bromine water. What do you see?", options: ["It stays orange", "It turns colourless", "It turns blue"], answer: "It turns colourless", why: "The double bond opens and bromine joins on. This is an addition reaction." },
    { ask: "But-1-ene and but-2-ene are isomers. What does this mean?", options: ["Same molecular formula, different structures", "Different molecular formulas, same structure", "Same number of bonds, different elements"], answer: "Same molecular formula, different structures", why: "Both are C₄H₈, but the double bond is in a different place." },
  ],
  worksheet: "Name four structures, work out formulas and plan the bromine water test.",
};

export const MENDEL: Lesson = {
  ...mendel, title: "Genetics: Mendel's first law", subject: "Biology", about: "Biology, Grade 12. Covers Mendel's first law, genetic crosses and the test cross, in sub-strand 1.1, Genetics. Also supports General Science 1.3, Introduction to Genetics.",
  find: {
    stopAt: startOf(mendel.scenes, "check") - 0.05, ask: "Tap the cross that gives 3 round to 1 wrinkled.", picture: "Four cards, each with two parent peas and their genotypes. Choose a card.", answer: "two-hybrids", shapes: mendelParts,
    notes: {
      "pure-parents": "Card A is RR × rr. Every offspring is Rr, so all are round.",
      "two-hybrids": "Correct. Rr × Rr gives 1 RR, 2 Rr and 1 rr, so 3 round to 1 wrinkled.",
      "half-and-half": "Card C is Rr × rr. Half the offspring are Rr and half are rr, so the ratio is 1 to 1.",
      "both-recessive": "Card D is rr × rr. Every offspring is rr, so all are wrinkled.",
    },
  },
  quick: [
    { ask: "Round (R) is dominant to wrinkled (r). Which genotype gives a wrinkled pea?", options: ["RR", "Rr", "rr"], answer: "rr", why: "A recessive allele shows only when there are two copies." },
    { ask: "What does Mendel's first law say about the two alleles of a gene?", options: ["They blend together", "They separate when gametes form", "They both go into every gamete"], answer: "They separate when gametes form", why: "Each gamete carries only one allele of the gene." },
    { ask: "What is the genotypic ratio from Rr × Rr?", options: ["1 : 2 : 1", "3 : 1", "1 : 1"], answer: "1 : 2 : 1", why: "It is 1 RR : 2 Rr : 1 rr. The 3 : 1 ratio is for the phenotypes." },
    { ask: "A test cross gives 26 round and 24 wrinkled peas. What is the genotype of the round parent?", options: ["RR", "Rr", "rr"], answer: "Rr", why: "Wrinkled offspring need an r from each parent, so the round parent carries r." },
  ],
  worksheet: "Name the genotypes, complete a Punnett square, and plan a test cross.",
};

export const RHYTHM: Lesson = {
  ...rhythm, title: "Semiquavers and triplets", subject: "Music and Dance", about: "Music and Dance, Grade 10. Covers sub-strand 1.1, Rhythm.",
  find: {
    stopAt: 125.75, ask: "Tap the pattern that the drum played.", picture: "Four cards, each with one beat of written notes. Choose a card.", answer: "quaver-last", shapes: rhythmParts,
    notes: {
      "quaver-first": "Card A starts with the longer note. The drum ended with it.",
      "all-semiquavers": "Card B has four equal notes. The drum played three in each beat.",
      triplet: "Card C has three equal notes. In the drum pattern, the last note was longer.",
      "quaver-last": "Correct. Two semiquavers, then one quaver.",
    },
  },
  quick: [
    { ask: "How many semiquavers last as long as one crotchet?", options: ["2", "3", "4"], answer: "4", why: "One crotchet is two quavers, and each quaver is two semiquavers." },
    { ask: "What is a triplet?", options: ["Three beats in one bar", "Three equal notes in the time of two", "Any three notes joined by a beam"], answer: "Three equal notes in the time of two", why: "The two notes are of the same kind. A small 3 marks the triplet." },
    { ask: "Which rhythm name fits one quaver, then two semiquavers?", options: ["ta, te-fe", "ta-fa, te", "ta-te-ti"], answer: "ta, te-fe", why: "The longer note comes first, then the two quick ones." },
    { ask: "How many semiquavers fill one bar of 3/8 time?", options: ["3", "6", "12"], answer: "6", why: "The bar has three quaver beats, and each one holds two semiquavers." },
  ],
  worksheet: "Name the notes, complete the bars, group semiquavers and write your own rhythms.",
};
