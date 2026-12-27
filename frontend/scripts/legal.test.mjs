import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LEGAL_VERSION, legalPages } from './legal-content.mjs';
import { generateLegal, render } from './generate-legal.mjs';
import { decoratePublicFooter } from './generate-popular-footers.mjs';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
test('each legal page has one heading, working page links and links to the other two', () => {
  for (const page of legalPages) {
    const html = render(page), ids = [...html.matchAll(/<section id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(html.match(/<h1>/g).length, 1);
    assert.equal(new Set(ids).size, page.sections.length);
    assert.deepEqual([...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), ids);
    for (const other of legalPages) assert(html.includes(`href="${other.path}"`));
    assert(!/noindex/.test(html));
  }
});
test('the sitemap lists each legal page once, and every public footer links to all three', async () => {
  const root = await mkdtemp(join(tmpdir(), 'legal-'));
  await writeFile(join(root, 'sitemap.xml'), '<urlset><url><loc>https://assignmenthub.co.ke/</loc></url></urlset>');
  await generateLegal(root); await generateLegal(root);
  const map = await readFile(join(root, 'sitemap.xml'), 'utf8'), footer = decoratePublicFooter('<footer></footer>');
  for (const { path } of legalPages) { assert.equal(map.split(`${path}</loc>`).length, 2); assert(footer.includes(`href="${path}"`)); }
});
test('the app records the same version that the pages show', async () => {
  assert((await read('../src/api/terms.api.ts')).includes(`LEGAL_VERSION = "${LEGAL_VERSION}"`));
});
test('the cookie page names every cookie the site sets, with its real lifetime', async () => {
  const cookies = render(legalPages.find((p) => p.path === '/cookies/')), source = await read('../public/revision/assets/landing-source.mjs');
  const name = source.match(/key='([^']+)'/)[1];
  assert(cookies.includes(name)); assert(source.includes('Max-Age=2592000')); assert(cookies.includes('30 days'));
  for (const f of ['../public/revision/assets/landing-source.mjs', '../public/revision/assets/acquisition.mjs', '../src/utils/landing-source.ts']) assert.match(await read(f), /ah-measurement/);
});
