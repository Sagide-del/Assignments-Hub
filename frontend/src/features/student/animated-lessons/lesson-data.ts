import lesson from "./cell-lesson.json";
import type { CellPart } from "./CellStage";

export type Scene = { id: string; title: string; start: number; lines: { start: number; text: string }[] };
export const CELL_SCENES: Scene[] = lesson.scenes;
export const CELL_SECONDS = lesson.length;
export const CELL_AUDIO = lesson.audio;
const lastBefore = (rows: { start: number }[], seconds: number) => Math.max(0, rows.filter((row) => seconds >= row.start - 0.02).length - 1);
/** Which part, and which sentence in it, belongs to this second of the lesson. */
export function placeAt(seconds: number) {
  const index = lastBefore(CELL_SCENES, seconds);
  return { index, line: lastBefore(CELL_SCENES[index].lines, seconds + 0.15) };
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The lesson stops just before the animal cell and asks the learner to find a part of the plant cell. */
export const STOP_AT = CELL_SCENES.find((scene) => scene.id === "animal")!.start - 0.05;
export const STOP_ANSWER: CellPart = "nucleus";
export const PART_NOTES: Record<CellPart, string> = {
  wall: "That is the cell wall. It supports the cell.",
  membrane: "That is the cell membrane. It controls what goes in and out.",
  cytoplasm: "That is the cytoplasm. It is the jelly inside the cell.",
  nucleus: "Correct. The nucleus controls the activities of the cell.",
  vacuole: "That is the vacuole. It holds cell sap.",
  chloroplast: "That is a chloroplast. It traps light to make food.",
};

export type Quick = { ask: string; options: string[]; answer: string; why: string };
export const CELL_QUESTIONS: Quick[] = [
  { ask: "Which part is found in a plant cell but not in an animal cell?", options: ["Nucleus", "Cell wall", "Cytoplasm"], answer: "Cell wall", why: "An animal cell has only a cell membrane around it." },
  { ask: "What does the cell membrane do?", options: ["Makes food", "Holds cell sap", "Controls what goes in and out"], answer: "Controls what goes in and out", why: "Both plant and animal cells have a cell membrane." },
  { ask: "The eyepiece is ×10 and the objective is ×40. What is the magnification?", options: ["×50", "×400", "×4"], answer: "×400", why: "Multiply the two lenses: 10 × 40 = 400." },
  { ask: "Why do onion bulb cells have no chloroplasts?", options: ["They do not make food from light", "They have no nucleus", "They are animal cells"], answer: "They do not make food from light", why: "Chloroplasts are in the green parts of plants." },
];
