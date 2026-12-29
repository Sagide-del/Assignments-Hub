import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../src/features/student/${path}`, import.meta.url), "utf8");
const LESSONS = ["cell", "circulation"];
const load = (name) => JSON.parse(read(`animated-lessons/${name}-lesson.json`));

const size = (path) => statSync(new URL(`../public${path}`, import.meta.url)).size;

test("the film, sound and pictures exist and stay small enough for mobile data", () => {
for (const lesson of LESSONS.map(load)) {
    for (const path of Object.values(lesson.files)) assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), path);
    assert.ok(size(lesson.files.film) < 10_000_000);
    assert.ok(size(lesson.files.sound) < 1_700_000);
    for (const picture of ["cover", "question", "worksheet"]) assert.ok(size(lesson.files[picture]) < 120_000, picture);
    // The learner is told how much data each choice uses.
    for (const kind of ["film", "sound"]) assert.ok(Math.abs(size(lesson.files[kind]) / 1e6 - lesson.megabytes[kind]) < 0.5, kind);
  }
});

test("the recording matches its captions, and the captions are in order", () => {
for (const lesson of LESSONS.map(load)) {
    // 56 kbit/s, so the size tells us how long the recording is.
    assert.ok(Math.abs(size(lesson.files.sound) / 7000 - lesson.length) < 1);
    const starts = lesson.scenes.flatMap((scene) => [scene.start, ...scene.lines.map((line) => line.start)]);
    assert.deepEqual(starts, [...starts].sort((a, b) => a - b));
    assert.equal(lesson.scenes[0].start, 0);
    assert.ok(starts.at(-1) < lesson.length);
    for (const line of lesson.scenes.flatMap((scene) => scene.lines)) assert.ok(line.text.trim());
  }
});

test("every part in a question can be tapped and is described without its name", () => {
  for (const name of LESSONS) {
    const shapes = JSON.parse(read(`animated-lessons/${name}-parts.json`)), points = JSON.parse(read(`animated-lessons/${name}-points.json`));
    for (const { part, words, path } of shapes) {
      assert.ok(points[part], part);
      assert.match(path, /^M\d+ \d+L.*Z$/, part);
      assert.ok(!words.toLowerCase().includes(part.replace("-", " ")), part);
      assert.match(read("animated-lessons/lesson-data.ts"), new RegExp(`"?${part}"?: "`), part);
    }
  }
});

test("each quick question offers its own answer", () => {
  const rows = [...read("animated-lessons/lesson-data.ts").matchAll(/options: (\[.*?\]), answer: (".*?"), why/g)];
  assert.equal(rows.length, 8);
  for (const [, options, answer] of rows) assert.ok(JSON.parse(options).includes(JSON.parse(answer)));
});

test("the heart lesson credits its models and does not claim a Grade 8 sub-strand", () => {
  const data = read("animated-lessons/lesson-data.ts");
  assert.match(data, /Builds on Grade 6 Science and Technology 1\.3/);
  assert.match(data, /Z-Anatomy.*BodyParts3D.*creativecommons\.org\/licenses\/by-sa\/4\.0/);
  assert.match(readFileSync(new URL("../public/lessons/ATTRIBUTION.txt", import.meta.url), "utf8"), /CC BY-SA 4\.0/);
});

test("the lesson opens for Grade 8 only", () => {
  const hub = read("MyResources.tsx");
  assert.match(hub, /const lessons=\(scope\.data\?\.grade\?\?gradeNumber\(grade\)\)===8/);
  assert.match(hub, /section!=='LESSONS'\|\|lessons/);
});
