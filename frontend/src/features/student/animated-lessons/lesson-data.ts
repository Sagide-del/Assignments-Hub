import cell from "./cell-lesson.json";
import cellParts from "./cell-parts.json";
import circulation from "./circulation-lesson.json";
import circulationParts from "./circulation-parts.json";

export type Scene = { id: string; title: string; start: number; lines: { start: number; text: string }[] };
export type Quick = { ask: string; options: string[]; answer: string; why: string };
export type Lesson = {
  title: string; subject: string; about: string;
  files: { film: string; sound: string; cover: string; question: string; worksheet: string };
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
