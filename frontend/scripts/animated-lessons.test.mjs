import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import { loadTypeScript } from "./load-typescript.mjs";

const read = (path) => readFileSync(new URL(`../src/features/student/${path}`, import.meta.url), "utf8");
const SERIES = ["variation", "dna", "blood", "sexlink", "mutation", "pedigree", "uses"].map((topic) => `genetics-${topic}`);
const ORGANIC = ["crude", "isomer", "making", "react", "alkanol", "acid", "soap", "polymer"].map((topic) => `organic-${topic}`);
const BIOLOGY = ["intro", "specimens", "cell", "chemicals"].map((topic) => `biology-${topic}`);
const LESSONS = [...SERIES, ...ORGANIC, ...BIOLOGY, "cell", "circulation", "menstrual", "hormones", "hydrocarbons", "mendel", "rhythm"];
const DATA = read("animated-lessons/lesson-data.ts") + read("animated-lessons/organic-data.ts") + read("animated-lessons/biology-data.ts");
const load = (name) => JSON.parse(read(`animated-lessons/${name}-lesson.json`));

const size = (path) => statSync(new URL(`../public${path}`, import.meta.url)).size;

test("the film, sound and pictures exist and stay small enough for mobile data", () => {
for (const lesson of LESSONS.map(load)) {
    for (const path of Object.values(lesson.files)) assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), path);
    assert.ok(size(lesson.files.film) < 10_000_000);
    assert.ok(size(lesson.files.sound) < 1_700_000);
    for (const picture of ["cover", "question", "worksheet"]) if (lesson.files[picture]) assert.ok(size(lesson.files[picture]) < 120_000, picture);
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
    const shapes = JSON.parse(read(`animated-lessons/${name}-parts.json`));
    // The rhythm, hormone, chemistry and genetics worksheets number their own pictures, so they need no points.
    const points = ["rhythm", "hormones", "hydrocarbons", "mendel", ...SERIES, ...ORGANIC, ...BIOLOGY].includes(name) ? null : JSON.parse(read(`animated-lessons/${name}-points.json`));
    for (const { part, words, path } of shapes) {
      if (points) assert.ok(points[part], part);
      assert.match(path, /^M\d+ \d+L.*Z$/, part);
      assert.ok(!words.toLowerCase().includes(part.replace("-", " ")), part);
      assert.match(DATA, new RegExp(`"?${part}"?: "`), part);
    }
  }
});

test("each quick question offers its own answer", () => {
  const rows = [...DATA.matchAll(/options: (\[.*?\]), answer: (".*?"), why/g)];
  assert.equal(rows.length, 104);
  for (const [, options, answer] of rows) assert.ok(JSON.parse(options).includes(JSON.parse(answer)));
});

test("the cycle lesson names its sub-strand and leaves out hormones, as the Grade 8 design asks", () => {
  assert.match(read("animated-lessons/lesson-data.ts"), /sub-strand 2\.3, Reproduction in human beings/);
  assert.doesNotMatch(read("animated-lessons/menstrual-lesson.json"), /hormone|oestrogen|estrogen|progesterone/i);
});

test("the hormones lesson names its Grade 11 sub-strand and is not a free sample", () => {
  assert.match(read("animated-lessons/lesson-data.ts"), /Biology, Grade 11\..*sub-strand 3\.1, Reproduction in Animals/);
  for (const path of ["../scripts/generate-lesson-pages.mjs", "../public/sitemap.xml"]) assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), "utf8"), /cycle-hormones|hormones-lesson/, path);
});

test("the hydrocarbons lesson names its Grade 11 sub-strand and is not a free sample", () => {
  assert.match(read("animated-lessons/lesson-data.ts"), /Chemistry, Grade 11\..*sub-strand 3\.1, Hydrocarbons/);
  for (const path of ["../scripts/generate-lesson-pages.mjs", "../public/sitemap.xml"]) assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), "utf8"), /hydrocarbons/, path);
});

test("the organic chemistry lessons name their sub-strands and are not free samples", () => {
  const data = read("animated-lessons/organic-data.ts");
  assert.equal([...data.matchAll(/Chemistry, Grade 11\..*?sub-strand 3\.1, Hydrocarbons/g)].length, 4);
  assert.equal([...data.matchAll(/Chemistry, Grade 12\..*?sub-strand/g)].length, 4);
  for (const path of ["../scripts/generate-lesson-pages.mjs", "../public/sitemap.xml"]) assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), "utf8"), /crude-oil|isomers|hydrocarbon|alkanol|alkanoic|soaps-and|polymers/i, path);
});

test("the Grade 10 Biology lessons name their sub-strands and are not free samples", () => {
  const data = read("animated-lessons/biology-data.ts");
  for (const part of ["1\\.1, Introduction to Biology", "1\\.2, Specimen Collection and Preservation", "1\\.3, Cell Structure and Specialisation", "1\\.4, Chemicals of Life"]) assert.match(data, new RegExp(`Biology, Grade 10\\..*sub-strand ${part}`));
  for (const path of ["../scripts/generate-lesson-pages.mjs", "../public/sitemap.xml"]) assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), "utf8"), /what-is-biology|collecting-specimens|cell-structure|chemicals-of-life/, path);
});

test("the genetics lesson names its Grade 12 sub-strand and is not a free sample", () => {
  assert.match(read("animated-lessons/lesson-data.ts"), /Biology, Grade 12\..*sub-strand 1\.1, Genetics/);
  for (const path of ["../scripts/generate-lesson-pages.mjs", "../public/sitemap.xml"]) assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), "utf8"), /mendel|genetic|dna-and-rna|blood-groups|sex-linkage|pedigree/i, path);
});

test("the heart lesson credits its models and does not claim a Grade 8 sub-strand", () => {
  const data = read("animated-lessons/lesson-data.ts");
  assert.match(data, /Builds on Grade 6 Science and Technology 1\.3/);
  assert.match(data, /Z-Anatomy.*BodyParts3D.*creativecommons\.org\/licenses\/by-sa\/4\.0/);
  assert.match(readFileSync(new URL("../public/lessons/ATTRIBUTION.txt", import.meta.url), "utf8"), /CC BY-SA 4\.0/);
});

test("Grade 8 sees the science lessons, and Grades 10 to 12 see a lesson only with its subject", async () => {
  const { lessonKeys } = await loadTypeScript(new URL("../src/features/student/animated-lessons/lesson-access.ts", import.meta.url));
  assert.deepEqual(lessonKeys(8, ["Mathematics"]), ["the-cell", "circulatory-system", "menstrual-cycle"]);
  assert.deepEqual(lessonKeys(10, ["English", "Music and Dance"]), ["semiquavers-and-triplets"]);
  const biology = ["what-is-biology", "collecting-specimens", "cell-structure", "chemicals-of-life"];
  assert.deepEqual(lessonKeys(10, ["English", "Biology"]), biology);
  assert.deepEqual(lessonKeys(10, ["Biology", "Music and Dance"]), [...biology, "semiquavers-and-triplets"]);
  assert.deepEqual(lessonKeys(10, ["English"]), []);
  for (const grade of [7, 9, 11, null]) assert.deepEqual(lessonKeys(grade, ["Music and Dance"]), []);
  assert.deepEqual(lessonKeys(11, ["English", "Biology"]), ["cycle-hormones"]);
  const organic = ["hydrocarbons", "crude-oil", "isomers", "making-hydrocarbons", "hydrocarbon-reactions"], later = ["alkanols", "alkanoic-acids", "soaps-and-detergents", "polymers"];
  assert.deepEqual(lessonKeys(11, ["Chemistry"]), organic);
  assert.deepEqual(lessonKeys(11, ["General Science"]), organic.filter((key) => key !== "crude-oil"));
  assert.deepEqual(lessonKeys(11, ["Biology", "Chemistry"]), ["cycle-hormones", ...organic]);
  assert.deepEqual(lessonKeys(10, ["Chemistry"]), []);
  assert.deepEqual(lessonKeys(12, ["Biology"]), ["genetic-variation", "dna-and-rna", "mendels-first-law", "blood-groups", "sex-linkage", "mutations", "pedigree-charts", "uses-of-genetics"]);
  assert.deepEqual(lessonKeys(12, ["General Science"]), ["genetic-variation", "mendels-first-law", "blood-groups", "mutations", "uses-of-genetics", ...later]);
  assert.deepEqual(lessonKeys(12, ["Chemistry", "Physics"]), later);
  assert.deepEqual(lessonKeys(12, ["Physics"]), []);
  const hub = read("MyResources.tsx");
  assert.match(hub, /section!=='LESSONS'\|\|lessons/);
  assert.match(hub, /<AnimatedLessons keys=\{lessonList\}/);
});
