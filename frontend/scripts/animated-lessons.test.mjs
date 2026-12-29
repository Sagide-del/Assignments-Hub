import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../src/features/student/${path}`, import.meta.url), "utf8");
const scenes = JSON.parse(read("animated-lessons/cell-lesson.json"));

test("every part of the lesson has its sound and its words in order", () => {
  let bytes = 0;
  for (const scene of scenes) {
    const file = new URL(`../public${scene.audio}`, import.meta.url);
    assert.ok(existsSync(file), scene.audio);
    bytes += statSync(file).size;
    // 48 kbit/s, so the recording must be as long as the captions expect.
    assert.ok(Math.abs(statSync(file).size / 6000 - scene.length) < 0.6, `${scene.id} matches its recording`);
    scene.lines.forEach((line, i) => {
      assert.ok(line.text.trim());
      assert.ok(line.start < (scene.lines[i + 1]?.start ?? scene.length), `${scene.id} line ${i}`);
    });
  }
  assert.ok(bytes < 1_200_000, "stays small enough for mobile data");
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
