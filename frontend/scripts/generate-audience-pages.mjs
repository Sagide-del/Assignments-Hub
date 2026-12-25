import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audiencePages } from '../content/audience-pages.mjs';
import { shell } from './generate-public-revision.mjs';
import { escapeHtml as e, origin } from './generate-revision.mjs';
import { loadTypeScript } from './load-typescript.mjs';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
// The public list and the practice tool share one set of questions.
const { QUESTIONS, PACK, DAY } = await loadTypeScript(new URL('../src/features/trainee/own-documents.ts', import.meta.url));
export const pages = audiencePages({ questions: QUESTIONS, pack: PACK, day: DAY });

export function render(page) {
  const url = origin + page.path;
  const trail = [['/', 'Home'], ...(page.parent ? [page.parent] : []), [page.path, page.name]];
  const crumbs = `<nav class="crumbs" aria-label="Breadcrumb">${trail.slice(0, -1).map(([href, name]) => `<a href="${href}">${name}</a> / `).join('')}<span aria-current="page">${page.name}</span></nav>`;
  const faqs = `<section class="panel"><h2>Common questions</h2>${page.faqs.map(([q, a]) => `<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('')}</section>`;
  const body = `${crumbs}<section class="hero"><span class="eyebrow">${page.eyebrow}</span><h1>${e(page.h1)}</h1><p>${page.lead}</p>${page.actions}</section>${page.body}${faqs}`;
  const html = shell(page.title, page.description, page.path, body, {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: page.h1, description: page.description, url, inLanguage: 'en-KE', dateModified: page.updated, isAccessibleForFree: true, publisher: { '@type': 'Organization', name: 'Assignment Hub Kenya', url: origin } },
      { '@type': 'BreadcrumbList', itemListElement: trail.map(([href, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + href })) },
      { '@type': 'FAQPage', mainEntity: page.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  });
  // These pages have no formulas, so they skip the maths stylesheet.
  return html
    .replace('<link rel="stylesheet" href="/revision/assets/katex/katex.min.css">', '')
    .replace('/product-previews/respiratory.webp', `/share/${page.account}s.png`)
    .replace('<script type="module" src="/revision/assets/quiz.mjs"></script>', '<link rel="stylesheet" href="/revision/assets/audience.css"><meta name="twitter:card" content="summary_large_image"><script type="module" src="/revision/assets/audience.mjs"></script>')
    .replace('Original supplementary practice, not an official KNEC paper or KICD-approved publication. Use alongside your teacher’s curriculum guidance.', 'Assignment Hub is an independent platform. It is not part of KICD, KNEC or TSC. Confirm official requirements with them, your school or your college.');
}

export async function generateAudience(root = publicDir) {
  for (const page of pages) {
    const dir = resolve(root, '.' + page.path);
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, 'index.html'), render(page));
  }
  const path = resolve(root, 'sitemap.xml');
  const own = new Set(pages.map((p) => origin + p.path));
  const sitemap = (await readFile(path, 'utf8')).replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => own.has(url) ? '' : entry);
  const entries = pages.map((p) => `  <url><loc>${origin}${p.path}</loc><lastmod>${p.updated}</lastmod></url>`).join('\n');
  await writeFile(path, sitemap.replace(/\s*<\/urlset>/, `\n${entries}\n</urlset>`));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generateAudience();
