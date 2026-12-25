import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateAudience, pages, render } from './generate-audience-pages.mjs';
import { editorialPractice } from '../content/seo-practice.mjs';

test('each teacher and trainee page has its own search details, one H1 and matching schema', () => {
  assert.equal(new Set(pages.map((p) => p.title)).size, pages.length);
  assert.equal(new Set(pages.map((p) => p.description)).size, pages.length);
  for (const page of pages) {
    const html = render(page);
    assert(page.title.length <= 60, page.title);
    assert(page.description.length >= 110 && page.description.length <= 165, `${page.path} ${page.description.length}`);
    assert.equal((html.match(/<h1/g) ?? []).length, 1);
    assert(html.includes(`rel="canonical" href="https://assignmenthub.co.ke${page.path}"`));
    assert(html.includes(`href="/register?account=${page.account}"`));
    assert(html.includes('not part of KICD, KNEC or TSC'));
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.deepEqual(graph[2].mainEntity.map((q) => q.name), page.faqs.map(([q]) => q));
    assert.equal(graph[1].itemListElement.at(-1).item, `https://assignmenthub.co.ke${page.path}`);
  }
});
test('links, downloads and share images on the pages exist', async () => {
  const known = new Set(pages.map((p) => p.path));
  for (const page of pages) for (const [, href] of render(page).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    if (known.has(href) || ['/', '/login', '/register'].includes(href)) continue;
    await access(new URL('../public' + (href.endsWith('/') ? href + 'index.html' : href), import.meta.url));
  }
  for (const name of ['teachers', 'trainees']) await access(new URL(`../public/share/${name}.png`, import.meta.url));
});
test('the sitemap lists each page once and repeat builds match', async () => {
  const root = await mkdtemp(join(tmpdir(), 'audience-'));
  await writeFile(join(root, 'sitemap.xml'), '<urlset><url><loc>https://assignmenthub.co.ke/</loc></url></urlset>');
  await generateAudience(root);
  const once = await readFile(join(root, 'sitemap.xml'), 'utf8');
  await generateAudience(root);
  assert.equal(await readFile(join(root, 'sitemap.xml'), 'utf8'), once);
  for (const page of pages) assert.equal(once.split(`<loc>https://assignmenthub.co.ke${page.path}</loc>`).length, 2);
});
test('free practice answers are complete and the calculations are right', () => {
  const answer = (grade, subject, i) => { const q = editorialPractice.find((t) => t.grade === grade && t.subject === subject).questions[i]; return q.options[q.answer]; };
  for (const t of editorialPractice) for (const q of t.questions) assert.equal(new Set(q.options).size, 4, q.prompt);
  assert.equal(answer(6, 'Mathematics', 0), `${2 * 2 + 5}/10`);
  assert.equal(answer(6, 'Mathematics', 1), `${24 * 15} m²`);
  assert.equal(answer(6, 'Mathematics', 2), String(3 / 4));
  assert.equal(answer(6, 'Mathematics', 4), `KES ${200 - 4 * 35}`);
  assert.equal(answer(8, 'Mathematics', 0), `−${Math.abs(-8 + 5 * -2)}`);
  assert.equal(answer(8, 'Mathematics', 1), `${(200 / 800) * 100}%`);
  assert.equal(answer(8, 'Mathematics', 3), `${(22 * 14) / 7} m`);
  assert.equal(answer(8, 'Mathematics', 4), String((12 + 15 + 18 + 15 + 20) / 5));
  assert.equal(answer(9, 'Integrated Science', 0), `${20 / 4} Pa`);
  assert.equal(answer(9, 'Integrated Science', 1), `${2 * 6} V`);
});
