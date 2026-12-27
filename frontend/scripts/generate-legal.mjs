import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGAL_VERSION, legalLinks, legalPages } from './legal-content.mjs';

const origin = 'https://assignmenthub.co.ke', day = new Date(LEGAL_VERSION + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const render = (page) => `<!doctype html>
<html lang="en-KE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${page.title} | Assignment Hub</title><meta name="description" content="${page.description}"><link rel="canonical" href="${origin}${page.path}">
<meta property="og:title" content="${page.title} | Assignment Hub"><meta property="og:description" content="${page.description}"><meta property="og:url" content="${origin}${page.path}">
<link rel="icon" href="/logo.png"><link rel="stylesheet" href="/revision/assets/legal.css"></head>
<body><header class="bar"><div><a class="brand" href="/"><img src="/logo.webp" alt="Assignment Hub" width="164" height="44" style="object-fit:cover"></a><a class="sign" href="/login">Sign in</a></div></header>
<main><nav class="tabs" aria-label="Legal pages">${legalLinks.map(([href, label]) => `<a href="${href}"${href === page.path ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
<h1>${page.title}</h1><p class="date">In force from ${day}</p>
<section class="short" aria-label="In short"><h2>In short</h2><ul>${page.summary.map((s) => `<li>${s}</li>`).join('')}</ul></section>
<div class="cols"><nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>${page.sections.map(([h]) => `<li><a href="#${slug(h)}">${h}</a></li>`).join('')}</ol></nav>
<article>${page.sections.map(([h, body], i) => `<section id="${slug(h)}"><h2>${i + 1}. ${h}</h2>${body}</section>`).join('\n')}</article></div></main>
<footer><p>© ${LEGAL_VERSION.slice(0, 4)} Andolih EdTech Studios, Kenya</p></footer>${page.path === '/cookies/' ? '<script type="module" src="/revision/assets/cookie-choice.mjs"></script>' : ''}</body></html>
`;
export async function generateLegal(root = fileURLToPath(new URL('../public', import.meta.url))) {
  for (const page of legalPages) {
    const dir = resolve(root, '.' + page.path);
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, 'index.html'), render(page));
  }
  const path = resolve(root, 'sitemap.xml'), own = new Set(legalPages.map((x) => origin + x.path));
  const sitemap = (await readFile(path, 'utf8')).replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => (own.has(url) ? '' : entry));
  await writeFile(path, sitemap.replace(/\s*<\/urlset>/, `\n${legalPages.map((x) => `  <url><loc>${origin}${x.path}</loc><lastmod>${LEGAL_VERSION}</lastmod></url>`).join('\n')}\n</urlset>`));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generateLegal();
