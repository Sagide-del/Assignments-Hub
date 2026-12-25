import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateBlog, posts } from './generate-public-blog.mjs';

test('generates twelve searchable branded blog articles', async () => {
  const root = await mkdtemp(join(tmpdir(), 'assignment-hub-blog-'));
  await writeFile(join(root, 'sitemap.xml'), '<?xml version="1.0"?><urlset></urlset>');
  await generateBlog(root);
  assert.ok(posts.length >= 12);
  assert.equal(new Set(posts.map((post) => post.slug)).size, posts.length);
  const index = await readFile(join(root, 'blog', 'index.html'), 'utf8');
  assert.match(index, /<h1>Guides for school, teaching and careers<\/h1>/);
  for (const post of posts) assert.equal(index.split(`class="guide-card" href="/blog/${post.slug}/"`).length, 2, post.slug);
  for (const post of posts) {
    const html = await readFile(join(root, 'blog', post.slug, 'index.html'), 'utf8');
    assert.ok(html.includes(post.title));
    assert.match(html, /Assignment Hub Team/);
    assert.match(html, /application\/ld\+json/);
    if (!post.managed) assert.ok(html.includes(post.cta_config.button_text));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema['@type'],'Article');
    if (!post.managed) assert(schema.citation.length >= 1);
    if (!post.managed) {
      assert.ok(html.includes(`href="${post.cta_config.button_link}"`));
      assert.match(html, /KES 300\/month/);
      assert.match(html, /career-pathway/);
    }
  }
  const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /cbc-grading-levels-explained/);
});

test('uses exact CBC and mathematics search language on high-intent guides', async () => {
  const root = await mkdtemp(join(tmpdir(), 'assignment-hub-search-intent-'));
  await writeFile(join(root, 'sitemap.xml'), '<?xml version="1.0"?><urlset></urlset>');
  await generateBlog(root);

  const csl = await readFile(join(root, 'blog', 'csl-ideas-for-students', 'index.html'), 'utf8');
  assert.match(csl, /<title>What Is CSL in CBC\? Meaning, Importance &amp; Project Ideas<\/title>/);
  assert.match(csl, /What does CSL mean in CBC\?/);
  assert.match(csl, /"@type":"FAQPage"/);

  const mathematics = await readFile(join(root, 'blog', 'core-vs-essential-mathematics', 'index.html'), 'utf8');
  assert.match(mathematics, /<title>Core Mathematics vs Essential Mathematics in Kenya<\/title>/);
  assert.match(mathematics, /What is the difference between Core Mathematics and Essential Mathematics\?/);
  assert.match(mathematics, /"dateModified":"2026-11-28"/);
});
