import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateLessons, pages, render } from './generate-lesson-pages.mjs';
import { captureLandingSource } from '../public/revision/assets/landing-source.mjs';

const [heart, cycle, rhythm] = pages;
for (const page of pages) {
const { path } = page, html = render(page);
test(`${path} has its own search details and a playable film`, () => {
  const title = html.match(/<title>([^<]+)/)[1].replace(/&amp;/g, '&'), description = html.match(/name="description" content="([^"]+)/)[1];
  assert(title.length <= 60, title); assert(description.length >= 110 && description.length <= 165, String(description.length));
  assert.equal(html.match(/<h1/g).length, 1); assert(html.includes(`rel="canonical" href="https://assignmenthub.co.ke${path}"`));
  assert(html.includes('preload="none"'));
  const [, video] = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  assert.equal(video['@type'], 'VideoObject'); assert.equal(video.duration, `PT${Math.floor(page.lesson.length / 60)}M${Math.floor(page.lesson.length % 60)}S`); assert.equal(video.contentUrl, `https://assignmenthub.co.ke${page.lesson.files.film}`);
});
test(`every link, picture and download on ${path} exists`, async () => {
  for (const [, href] of html.matchAll(/(?:href|src|poster)="(\/[^"#?]*)/g)) {
    if (['/', '/login', '/register', path].includes(href)) continue;
    await access(new URL('../public' + (href.endsWith('/') ? href + 'index.html' : href), import.meta.url));
  }
  await access(new URL('../public' + page.share, import.meta.url));
});
test(`every question on ${path} has one right answer among its choices`, () => {
  const rows = [...html.matchAll(/<fieldset data-answer="(-?\d)">([\s\S]*?)<\/fieldset>/g)];
  assert.equal(rows.length, 4);
  for (const [, answer, choices] of rows) assert(Number(answer) >= 0 && Number(answer) < choices.match(/type="radio"/g).length);
});
}
test('only the heart page carries the licence credit for its models', () => {
  assert(render(heart).includes('CC BY-SA 4.0')); assert(render(heart).includes('Z-Anatomy'));
  for (const page of [cycle, rhythm]) assert(!render(page).includes('CC BY-SA')); assert(render(rhythm).includes('/lesson-audio/rhythm-question.mp3'));
});
test('the cycle page tells parents what the lesson is, and that it is not medical advice', () => {
  const html = render(cycle); assert(html.includes('not medical advice')); assert(html.includes('sub-strand 2.3'));
});
test('the sitemap lists each page once and repeat builds match', async () => {
  const root = await mkdtemp(join(tmpdir(), 'lesson-')), file = join(root, 'sitemap.xml');
  await writeFile(file, '<urlset><url><loc>https://assignmenthub.co.ke/</loc></url></urlset>');
  await generateLessons(root); const once = await readFile(file, 'utf8'); await generateLessons(root);
  assert.equal(await readFile(file, 'utf8'), once); for (const { path } of pages) assert.equal(once.split(`${path}</loc>`).length, 2);
});
test('social links are kept by name only, the first one wins, and the server accepts every name', async () => {
  const names = ['navigator', 'document', 'location'], saved = names.map((k) => Object.getOwnPropertyDescriptor(globalThis, k)); let cookie = '';
  const set = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, value });
  const doc = { body: { dataset: { blogSource: 'lessons/the-circulatory-system' } } }; Object.defineProperty(doc, 'cookie', { get: () => cookie, set: (v) => { cookie = v; } });
  const open = (search) => { set('location', { protocol: 'https:', search }); captureLandingSource(); return decodeURIComponent(cookie.split(';')[0].split('=')[1] ?? ''); };
  try {
    set('navigator', { doNotTrack: '0' }); set('document', doc);
    const seen = [];
    for (const from of ['facebook', 'instagram', 'tiktok', 'whatsapp']) { cookie = ''; seen.push(open(`?from=${from}&fbclid=abc123`)); assert.equal(seen.at(-1), `social/${from}`); assert(!cookie.includes('abc123')); }
    assert.equal(open('?from=facebook'), 'social/whatsapp');
    cookie = ''; seen.push(open('?from=0712345678')); assert.equal(seen.at(-1), 'lessons/the-circulatory-system');
    doc.body.dataset.blogSource = rhythm.path.slice(1, -1); cookie = ''; seen.push(open('')); assert.equal(seen.at(-1), 'lessons/semiquavers-and-triplets');
    doc.body.dataset.blogSource = cycle.path.slice(1, -1); cookie = ''; seen.push(open('')); assert.equal(seen.at(-1), 'lessons/the-menstrual-cycle');
    const server = await readFile(new URL('../../backend/src/analytics/landing-source.ts', import.meta.url), 'utf8');
    for (const name of seen) assert(server.includes(`'${name}'`), name);
  } finally { names.forEach((k, i) => (saved[i] ? Object.defineProperty(globalThis, k, saved[i]) : delete globalThis[k])); }
});
