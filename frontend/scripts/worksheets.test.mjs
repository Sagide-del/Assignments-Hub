import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScript } from './load-typescript.mjs';
const base = new URL('../src/features/student/worksheets/', import.meta.url);
const { WORKSHEETS, NOTES, PICTURE, answerKey, mark, worksheetsAvailable } = await loadTypeScript(new URL('worksheet-data.ts', base));
const { noteStarts } = await loadTypeScript(new URL('rhythm.ts', base));
const sheet = (slug) => WORKSHEETS.find((row) => row.slug === slug);

test('four music and four dance worksheets have unique links and answerable questions', () => {
  for (const subject of ['Music', 'Dance']) assert.equal(WORKSHEETS.filter((row) => row.subject === subject).length, 4);
  assert.equal(new Set(WORKSHEETS.map((row) => row.slug)).size, 8);
  for (const row of WORKSHEETS.filter((item) => item.kind === 'questions')) {
    assert.equal(new Set(row.items.map((item) => item.id)).size, row.items.length, row.slug);
    for (const item of row.items) {
      assert(item.options.includes(item.answer), `${row.slug} ${item.id}`);
      assert.equal(new Set(item.options).size, item.options.length);
      assert(item.why.length > 5);
    }
    const right = Object.fromEntries(row.items.map((item) => [item.id, item.answer]));
    assert.deepEqual(mark(row, right), { score: row.items.length, total: row.items.length });
    assert.equal(mark(row, {}).score, 0);
  }
});
test('every rhythm answer makes exactly four beats', () => {
  for (const item of sheet('finish-the-rhythm').items) {
    const missing = NOTES.find((note) => note.name === item.answer).value;
    assert.equal(item.figure.notes.reduce((sum, note) => sum + (note ?? missing), 0), 4, item.id);
    assert.equal(item.figure.notes.filter((note) => note === null).length, 1);
  }
  assert.deepEqual(noteStarts([null, 1, 1]), [2, 3]);
  assert.deepEqual(noteStarts([2, 1, 0.5, null]), [0, 2, 3]);
});
test('staff notes spell the two words', () => {
  assert.equal(sheet('name-the-notes').items.map((item) => item.answer).join(''), 'FACEBEAD');
});
test('dance rows have eight counts and one missing step', () => {
  const rows = sheet('count-in-eights').items.filter((item) => item.figure);
  assert.equal(rows.length, 4);
  for (const { figure } of rows) { assert.equal(figure.steps.length, 8); assert.equal(figure.steps.filter((step) => !step).length, 1); }
});
test('the picture uses all four note values and marks each area', () => {
  assert.deepEqual([...new Set(PICTURE.map((area) => area.value))].sort(), [0.5, 1, 2, 4]);
  assert.equal(answerKey(sheet('colour-the-notes')).length, PICTURE.length);
});
test('worksheets are shown to grades 4 to 9 and to senior music learners', () => {
  assert.equal(worksheetsAvailable(3), false);
  assert.equal(worksheetsAvailable(null), false);
  assert.equal(worksheetsAvailable(7, ['Mathematics']), true);
  assert.equal(worksheetsAvailable(10, ['Physics']), false);
  assert.equal(worksheetsAvailable(11, ['Music and Dance']), true);
});
