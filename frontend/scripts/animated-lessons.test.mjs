import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../src/features/student/${path}`, import.meta.url), "utf8");
const lesson = JSON.parse(read("animated-lessons/cell-lesson.json"));

test("the recording matches its captions, and the captions are in order", () => {
  const file = new URL(`../public${lesson.audio}`, import.meta.url);
  assert.ok(existsSync(file), lesson.audio);
  // 56 kbit/s, so the size tells us how long the recording is.
  assert.ok(Math.abs(statSync(file).size / 7000 - lesson.length) < 1);
  assert.ok(statSync(file).size < 1_700_000, "stays small enough for mobile data");
  const starts = lesson.scenes.flatMap((scene) => [scene.start, ...scene.lines.map((line) => line.start)]);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
  assert.equal(lesson.scenes[0].start, 0);
  assert.ok(starts.at(-1) < lesson.length);
  for (const line of lesson.scenes.flatMap((scene) => scene.lines)) assert.ok(line.text.trim());
});

test("every part of the lesson has a picture", () => {
  for (const scene of lesson.scenes) assert.match(read("animated-lessons/CellStage.tsx"), new RegExp(`\\b${scene.id}: [A-Z]`), scene.id);
});

test("each quick question offers its own answer", () => {
  const rows = [...read("animated-lessons/lesson-data.ts").matchAll(/options: (\[.*?\]), answer: (".*?"), why/g)];
  assert.equal(rows.length, 4);
  for (const [, options, answer] of rows) assert.ok(JSON.parse(options).includes(JSON.parse(answer)));
});

test("the lesson opens for Grade 8 only", () => {
  const hub = read("MyResources.tsx");
  assert.match(hub, /const lessons=\(scope\.data\?\.grade\?\?gradeNumber\(grade\)\)===8/);
  assert.match(hub, /section!=='LESSONS'\|\|lessons/);
});
