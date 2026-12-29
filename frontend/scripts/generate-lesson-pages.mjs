// The free public lesson page that our social media links open. It uses the same film,
// questions and pictures as the lesson in the learner workspace.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shell } from './generate-public-revision.mjs';
import { escapeHtml as e, origin } from './generate-revision.mjs';
import { loadTypeScript } from './load-typescript.mjs';

const { CIRCULATION: lesson, clock } = await loadTypeScript(new URL('../src/features/student/animated-lessons/lesson-data.ts', import.meta.url));
export const path = '/lessons/the-circulatory-system/', updated = '2026-12-29';
export const worksheet = '/downloads/circulatory-system-worksheet-grade-8.pdf';
const title = 'Circulatory System: Free Video & Worksheet for Grade 8', h1 = 'How your heart moves blood around your body';
const description = 'Watch a free 3D lesson on the heart, blood vessels and blood for Grade 8 learners in Kenya. Try the questions and download the worksheet. No account needed.';
const whatsapp = (text) => `https://wa.me/254748519923?text=${encodeURIComponent(text)}`;
const answers = whatsapp('HEART. Please send me the answers to the circulatory system worksheet.');
const share = `https://wa.me/?text=${encodeURIComponent(`How does your heart move blood around your body? A free 3D lesson for Grade 8: ${origin}${path}?from=whatsapp`)}`;
const outside = 'target="_blank" rel="noopener noreferrer"';
const faqs = [
  ['Do I need an account?', 'No. The film, the questions and the worksheet on this page are free and need no account.'],
  ['How much data does the lesson use?', `The film uses about ${lesson.megabytes.film} MB. If you have less data, the sound-only lesson uses about ${lesson.megabytes.sound} MB. Nothing downloads until you press play.`],
  ['Which grade is this lesson for?', 'It is for Grade 8. It builds on Grade 6 Science and Technology 1.3, Human circulatory system, so Grade 6 and 7 learners can use it too.'],
  ['Can teachers use it in class?', 'Yes. Play the film, print the worksheet for your learners and ask us for the answers on WhatsApp. Check it against your own lesson plan first.'],
];
const find = lesson.find;
const body = `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span aria-current="page">The circulatory system</span></nav>
<section class="hero"><span class="eyebrow">Free lesson · ${lesson.subject}, Grade 8</span><h1>${h1}</h1><p>Your heart beats about 100,000 times every day. Watch where all that blood goes, then test yourself.</p></section>
<section class="theatre" aria-label="Lesson film"><video controls playsinline preload="none" poster="${lesson.files.cover}" width="1024" height="576" src="${lesson.files.film}"><a href="${lesson.files.film}">Download the film</a></video>
<div class="theatre-bar"><span>${clock(lesson.length)} minutes · about ${lesson.megabytes.film} MB</span><details><summary>Low on data? Listen instead</summary><p>Sound only, about ${lesson.megabytes.sound} MB.</p><audio controls preload="none" src="${lesson.files.sound}"></audio></details></div>
<nav class="chapters" aria-label="Parts of the lesson" hidden>${lesson.scenes.map((s) => `<button type="button" data-at="${s.start}"><span>${clock(s.start)}</span>${e(s.title)}</button>`).join('')}</nav></section>
<div class="actions"><a class="button lime" href="${worksheet}" download>Download the worksheet</a><a class="button secondary" href="${share}" ${outside}>Share on WhatsApp</a></div>
<section class="panel find" data-find="${find.answer}" hidden><div><h2>Find it on the heart</h2><p><b>${e(find.ask)}</b></p><p class="note">The heart is facing you, so its left side is on your right.</p><p data-reply role="status"></p></div>
<svg viewBox="150 30 940 660" role="group" aria-label="${e(find.picture)}"><image href="${lesson.files.question}" width="1280" height="720"/>${find.shapes.map((s) => `<path d="${s.path}" role="button" tabindex="0" aria-label="${e(s.words)}" data-part="${s.part}" data-note="${e(find.notes[s.part])}"/>`).join('')}</svg></section>
<section class="panel" id="practice"><h2>Quick questions</h2><p>Your score stays on this page. We do not save it.</p><noscript><p>Marking needs JavaScript. You can still read each answer below.</p></noscript>
<form data-quiz="${path}">${lesson.quick.map((q, i) => `<fieldset data-answer="${q.options.indexOf(q.answer)}"><legend>${i + 1}. ${e(q.ask)}</legend>${q.options.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" required><span>${e(o)}</span></label>`).join('')}<p class="feedback" data-feedback hidden></p></fieldset>`).join('')}<div class="actions"><button type="submit">Check my answers</button><button type="reset" class="secondary">Try again</button></div></form><div id="quiz-result" role="status" tabindex="-1" hidden></div>
${lesson.quick.map((q, i) => `<details class="worked-answer"><summary>Answer ${i + 1}</summary><p><b>${e(q.answer)}.</b> ${e(q.why)}</p></details>`).join('')}</section>
<section class="panel sheet"><img src="/lessons/the-circulatory-system-sheet.webp" width="620" height="877" loading="lazy" alt="The one-page circulatory system worksheet"><div><h2>One-page worksheet</h2><p>${e(lesson.worksheet)}</p><p>It prints on one A4 page. Parents and teachers can ask for the answers on WhatsApp.</p><div class="actions"><a class="button" href="${worksheet}" download>Download the worksheet</a><a class="button secondary" href="${answers}" ${outside}>Get the answers on WhatsApp</a></div></div></section>
<section class="next"><h2>Keep learning after this lesson</h2><p>A learner account has more animated lessons, topic practice with explained answers, timed mocks and 3D science labs. It costs KES 300 a month, paid by M-Pesa. There is no automatic renewal.</p><div class="actions"><a class="button lime" href="/register?account=independent">Create learner account</a><a class="button ghost" href="/revision/grade-8/">Try free Grade 8 questions</a></div><p>Are you a teacher? <a href="/teachers/">See the free planning tools</a>.</p></section>
<section class="panel"><h2>Read the lesson</h2><p>Every word of the film, part by part.</p>${lesson.scenes.map((s, i) => `<details${i ? '' : ' open'}><summary>${e(s.title)}</summary>${s.lines.map((l) => `<p data-line="${l.start}">${e(l.text)}</p>`).join('')}</details>`).join('')}</section>
<section class="panel"><h2>Common questions</h2>${faqs.map(([q, a]) => `<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('')}</section>
<p class="note">${e(lesson.credit.text)} <a href="${lesson.credit.link}" rel="license noopener">${lesson.credit.licence}</a>. The Assignment Hub name and logo are not included.</p>`;

export function render() {
  const url = origin + path, publisher = { '@type': 'Organization', name: 'Assignment Hub Kenya', url: origin, logo: { '@type': 'ImageObject', url: `${origin}/logo.png` } };
  const html = shell(title, description, path, body, { '@context': 'https://schema.org', '@graph': [
    { '@type': 'LearningResource', name: h1, description, url, inLanguage: 'en-KE', learningResourceType: 'Video lesson', educationalLevel: 'Grade 8', isAccessibleForFree: true, dateModified: updated, publisher },
    { '@type': 'VideoObject', name: 'The circulatory system', description, thumbnailUrl: [`${origin}/share/circulatory-system.jpg`], uploadDate: `${updated}T00:00:00+03:00`, duration: `PT${Math.floor(lesson.length / 60)}M${Math.floor(lesson.length % 60)}S`, contentUrl: origin + lesson.files.film, inLanguage: 'en', license: lesson.credit.link, publisher },
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] });
  return html
    .replace('<link rel="stylesheet" href="/revision/assets/katex/katex.min.css">', '<link rel="stylesheet" href="/revision/assets/audience.css"><link rel="stylesheet" href="/revision/assets/lesson.css"><meta name="twitter:card" content="summary_large_image"><script type="module" src="/revision/assets/landing-source.mjs"></script><script type="module" src="/revision/assets/lesson.mjs"></script>')
    .replace('/product-previews/respiratory.webp', '/share/circulatory-system.jpg')
    .replace('<body>', '<body data-blog-source="lessons/the-circulatory-system">');
}
export async function generateLessons(root = fileURLToPath(new URL('../public/', import.meta.url))) {
  await mkdir(resolve(root, '.' + path), { recursive: true });
  await writeFile(resolve(root, '.' + path, 'index.html'), render());
  const file = resolve(root, 'sitemap.xml');
  const others = (await readFile(file, 'utf8')).replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => (url === origin + path ? '' : entry));
  await writeFile(file, others.replace(/\s*<\/urlset>/, `\n  <url><loc>${origin}${path}</loc><lastmod>${updated}</lastmod></url>\n</urlset>`));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generateLessons();
