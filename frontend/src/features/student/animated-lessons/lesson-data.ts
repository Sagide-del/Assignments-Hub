import scenes from "./cell-lesson.json";
import type { CellPart } from "./CellStage";

export type Scene = { id: string; title: string; audio: string; length: number; lines: { start: number; text: string }[] };
export const CELL_SCENES: Scene[] = scenes;
export const CELL_SECONDS = scenes.reduce((sum, scene) => sum + scene.length, 0);
/** The sentence being spoken at this second of the scene. */
export function lineAt(scene: Scene, seconds: number) {
  let line = 0;
  scene.lines.forEach((row, i) => { if (seconds >= row.start - 0.05) line = i; });
  return line;
}
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** The lesson stops after this scene and asks the learner to find a part. */
export const STOP_AFTER = "plant";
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
