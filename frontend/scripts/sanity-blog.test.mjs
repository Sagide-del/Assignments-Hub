import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The generator loads Sanity posts at import time, so stub the feed before importing it.
// This keeps the test independent of whatever is currently published in the CMS.
const block = (text, style = 'normal') => ({ _type: 'block', style, children: [{ text }] });
const complete = {
  slug: 'managed-sample',
  title: "A parent's guide & plan",
  excerpt: 'A short summary for the journal card.',
  publishedAt: '2026-12-22T10:00:00Z',
  _updatedAt: '2026-12-23T10:00:00Z',
  cover: 'https://cdn.sanity.io/images/sample/production/cover.png',
  coverAlt: 'A learner planning the week',
  body: [block('Start here', 'h2'), block('Use <script> safely & simply.')],
  faqs: [{ question: 'Is it free?', answer: 'Yes, to read.' }],
};
const minimal = {
  slug: 'managed-minimal',
  title: 'Hidden minimal post',
  excerpt: 'No cover, FAQs or SEO fields.',
  publishedAt: '2026-12-21T10:00:00Z',
  _updatedAt: '2026-12-21T10:00:00Z',
  noindex: true,
  body: [block('Only a paragraph.')],
};
const rejected = [
  { ...complete, slug: '../escape' },
  { ...complete, slug: 'no-body', body: null },
];
const realFetch = globalThis.fetch;
globalThis.fetch = async () => Response.json({ result: [complete, minimal, ...rejected] });
const { builtInPosts, generateBlog, posts } = await import('./generate-public-blog.mjs');
const { fetchSanityPosts } = await import('./sanity-blog.mjs');
globalThis.fetch = realFetch;

test('Sanity posts are published alongside the built-in guides', async () => {
  assert.deepEqual(posts.map((post) => post.slug), [complete.slug, minimal.slug, ...builtInPosts.map((post) => post.slug)]);

  const root = await mkdtemp(join(tmpdir(), 'sanity-blog-'));
  await writeFile(join(root, 'sitemap.xml'), '<urlset></urlset>');
  await generateBlog(root);
  const page = (slug) => readFile(join(root, 'blog', slug, 'index.html'), 'utf8');

  const html = await page(complete.slug);
  assert(html.includes('<h1>A parent&#39;s guide &amp; plan</h1>'));
  assert(html.includes('rel="canonical" href="https://assignmenthub.co.ke/blog/managed-sample/"'));
  assert(html.includes('<h2>Start here</h2>'));
  assert(html.includes('<p>Use &lt;script&gt; safely &amp; simply.</p>'));
  assert(html.includes(`src="${complete.cover}"`));
  assert(html.includes('alt="A learner planning the week"'));
  assert(html.includes('<summary>Is it free?</summary>'));
  assert(html.includes('"@type":"FAQPage"'));
  assert(!html.includes('noindex'));

  const hidden = await page(minimal.slug);
  assert(hidden.includes('<meta name="robots" content="noindex,nofollow">'));
  assert(!hidden.includes('"@type":"FAQPage"'));

  const index = await readFile(join(root, 'blog', 'index.html'), 'utf8');
  const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
  for (const post of posts) assert(index.includes(`href="/blog/${post.slug}/"`), post.slug);
  assert(sitemap.includes('/blog/managed-sample/</loc><lastmod>2026-12-23</lastmod>'));
});

test('a Sanity outage falls back to built-in guides', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  assert.deepEqual(await fetchSanityPosts(), []);
});

test('posts from the editor join the topic they belong to, or the news', async () => {
  const { groupGuides } = await import('./generate-public-blog.mjs');
  const post = (slug, category, title) => ({ slug, category, title });
  const groups = groupGuides([post('a', 'Teachers', 'KJSEA tips for teachers'), post('b', 'Study', 'Revising for KCBE'), post('c', 'Blog', 'Welcome'), post('kjsea-past-papers-and-mocks', 'Assessment', 'KJSEA')]);
  const slugs = (id) => groups.find((group) => group.id === id)?.posts.map((item) => item.slug);
  assert.deepEqual(slugs('teaching'), ['a']);
  assert.deepEqual(slugs('revision'), ['b', 'kjsea-past-papers-and-mocks']);
  assert.deepEqual(slugs('news'), ['c']);
});
