// The free public lesson pages that our social media links open. They use the same films,
// questions and pictures as the lessons in the learner workspace.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shell } from './generate-public-revision.mjs';
import { escapeHtml as e, origin } from './generate-revision.mjs';
import { loadTypeScript } from './load-typescript.mjs';

const { CIRCULATION, MENSTRUAL, RHYTHM, clock } = await loadTypeScript(new URL('../src/features/student/animated-lessons/lesson-data.ts', import.meta.url));
const whatsapp = (text) => `https://wa.me/254748519923?text=${encodeURIComponent(text)}`;
const outside = 'target="_blank" rel="noopener noreferrer"';
/** Each page: its lesson, and the words that only this page needs. `share` is the picture that social media shows. */
export const pages = [
  {
    lesson: CIRCULATION, path: '/lessons/the-circulatory-system/', updated: '2026-12-29', grade: 'Grade 8', worksheet: '/downloads/circulatory-system-worksheet-grade-8.pdf', share: '/share/circulatory-system.jpg',
    title: 'Circulatory System: Free Video & Worksheet for Grade 8', h1: 'How your heart moves blood around your body',
    description: 'Watch a free 3D lesson on the heart, blood vessels and blood for Grade 8 learners in Kenya. Try the questions and download the worksheet. No account needed.',
    intro: 'Your heart beats about 100,000 times every day. Watch where all that blood goes, then test yourself.',
    ask: 'HEART. Please send me the answers to the circulatory system worksheet.', invite: 'How does your heart move blood around your body? A free 3D lesson for Grade 8',
    find: { heading: 'Find it on the heart', note: 'The heart is facing you, so its left side is on your right.', viewBox: '150 30 940 660' },
    who: 'It is for Grade 8. It builds on Grade 6 Science and Technology 1.3, Human circulatory system, so Grade 6 and 7 learners can use it too.',
    account: 'A learner account has more animated lessons, topic practice with explained answers, timed mocks and 3D science labs.', more: ['/lessons/the-menstrual-cycle/', 'Watch another Grade 8 lesson'],
  },
  {
    lesson: MENSTRUAL, path: '/lessons/the-menstrual-cycle/', updated: '2026-12-30', grade: 'Grade 8', worksheet: '/downloads/menstrual-cycle-worksheet-grade-8.pdf', share: '/share/menstrual-cycle.jpg',
    title: 'The Menstrual Cycle: Free Grade 8 Video & Worksheet', h1: 'The menstrual cycle, step by step',
    description: 'Watch a free 3D lesson on the menstrual cycle for Grade 8 learners in Kenya: the four stages, common challenges and a simple plan. Worksheet included.',
    intro: 'Why do periods come, and why do they come again? A calm, clear lesson for girls and boys, with a plan for common challenges.',
    ask: 'CYCLE. Please send me the answers to the menstrual cycle worksheet.', invite: 'A free, clear 3D lesson on the menstrual cycle for Grade 8 learners and parents',
    find: { heading: 'Find it on the picture', note: 'You are looking at the organs from the front.', viewBox: '20 0 1240 700' },
    who: 'It is for Grade 8 Integrated Science and covers the menstrual cycle in sub-strand 2.3, Reproduction in human beings.',
    faq: ['Is it suitable for my child?', 'It follows what Grade 8 learners study at school. It uses plain words and 3D teaching models of the organs. It is general information, not medical advice, so see a health worker about any worry. Parents can watch it first.'],
    account: 'A learner account has more animated lessons, topic practice with explained answers, timed mocks and 3D science labs.', more: ['/lessons/the-circulatory-system/', 'Watch the heart lesson'],
  },
  {
    lesson: RHYTHM, path: '/lessons/semiquavers-and-triplets/', updated: '2026-12-29', grade: 'Grade 10', worksheet: '/downloads/semiquavers-and-triplets-worksheet-grade-10.pdf', share: '/share/semiquavers-and-triplets.jpg',
    title: 'Semiquavers and Triplets: Free Grade 10 Music Lesson', h1: 'Hear what fits inside one beat',
    description: 'Watch and hear a free 3D drum lesson on semiquavers and triplets for Grade 10 Music and Dance in Kenya. Try the questions and download the worksheet.',
    intro: 'A drummer can play twice as many notes while the beat stays the same. Watch the drum, clap along, then test your ear.',
    ask: 'RHYTHM. Please send me the answers to the semiquavers and triplets worksheet.', invite: 'Can you hear the difference between semiquavers and a triplet? A free 3D drum lesson for Grade 10',
    find: { heading: 'Test your ear', note: 'Play the drum, then choose the matching card.', viewBox: '620 100 610 560', sound: '/lesson-audio/rhythm-question.mp3' },
    who: 'It is for Grade 10 Music and Dance and covers sub-strand 1.1, Rhythm. Anyone who can read crotchets and quavers can use it.',
    account: 'A Grade 10 account has topic practice with explained answers, printable worksheets and the Music Studio.', more: ['/lessons/the-circulatory-system/', 'Watch another free lesson'],
  },
];
const faqsOf = ({ lesson, who, faq }) => [
  ['Do I need an account?', 'No. The film, the questions and the worksheet on this page are free and need no account.'],
  ['How much data does the lesson use?', `The film uses about ${lesson.megabytes.film} MB. If you have less data, the sound-only lesson uses about ${lesson.megabytes.sound} MB. Nothing downloads until you press play.`],
  ['Which grade is this lesson for?', who],
  ...(faq ? [faq] : []),
  ['Can teachers use it in class?', 'Yes. Play the film, print the worksheet for your learners and ask us for the answers on WhatsApp. Check it against your own lesson plan first.'],
];
function bodyOf(page) {
const { lesson, path, worksheet } = page, name = e(lesson.title), sheet = `/lessons/${path.split('/')[2]}-sheet.webp`;
const answers = whatsapp(page.ask), share = `https://wa.me/?text=${encodeURIComponent(`${page.invite}: ${origin}${path}?from=whatsapp`)}`;
const find = lesson.find;
return `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span aria-current="page">${name}</span></nav>
<section class="hero"><span class="eyebrow">Free lesson · ${lesson.subject}, ${page.grade}</span><h1>${page.h1}</h1><p>${e(page.intro)}</p></section>
<section class="theatre" aria-label="Lesson film"><video controls playsinline preload="none" poster="${lesson.files.cover}" width="1024" height="576" src="${lesson.files.film}"><a href="${lesson.files.film}">Download the film</a></video>
<div class="theatre-bar"><span>${clock(lesson.length)} minutes · about ${lesson.megabytes.film} MB</span><details><summary>Low on data? Listen instead</summary><p>Sound only, about ${lesson.megabytes.sound} MB.</p><audio controls preload="none" src="${lesson.files.sound}"></audio></details></div>
<nav class="chapters" aria-label="Parts of the lesson" hidden>${lesson.scenes.map((s) => `<button type="button" data-at="${s.start}"><span>${clock(s.start)}</span>${e(s.title)}</button>`).join('')}</nav></section>
<div class="actions"><a class="button lime" href="${worksheet}" download>Download the worksheet</a><a class="button secondary" href="${share}" ${outside}>Share on WhatsApp</a></div>
<section class="panel find" data-find="${find.answer}" hidden><div><h2>${page.find.heading}</h2><p><b>${e(find.ask)}</b></p><p class="note">${page.find.note}</p>${page.find.sound ? `<audio controls preload="none" src="${page.find.sound}" aria-label="The drum pattern"></audio>` : ''}<p data-reply role="status"></p></div>
<svg viewBox="${page.find.viewBox}" role="group" aria-label="${e(find.picture)}"><image href="${lesson.files.question}" width="1280" height="720"/>${find.shapes.map((s) => `<path d="${s.path}" role="button" tabindex="0" aria-label="${e(s.words)}" data-part="${s.part}" data-note="${e(find.notes[s.part])}"/>`).join('')}</svg></section>
<section class="panel" id="practice"><h2>Quick questions</h2><p>Your score stays on this page. We do not save it.</p><noscript><p>Marking needs JavaScript. You can still read each answer below.</p></noscript>
<form data-quiz="${path}">${lesson.quick.map((q, i) => `<fieldset data-answer="${q.options.indexOf(q.answer)}"><legend>${i + 1}. ${e(q.ask)}</legend>${q.options.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" required><span>${e(o)}</span></label>`).join('')}<p class="feedback" data-feedback hidden></p></fieldset>`).join('')}<div class="actions"><button type="submit">Check my answers</button><button type="reset" class="secondary">Try again</button></div></form><div id="quiz-result" role="status" tabindex="-1" hidden></div>
${lesson.quick.map((q, i) => `<details class="worked-answer"><summary>Answer ${i + 1}</summary><p><b>${e(q.answer)}.</b> ${e(q.why)}</p></details>`).join('')}</section>
<section class="panel sheet"><img src="${sheet}" width="620" height="877" loading="lazy" alt="The one-page worksheet: ${name}"><div><h2>One-page worksheet</h2><p>${e(lesson.worksheet)}</p><p>It prints on one A4 page. Parents and teachers can ask for the answers on WhatsApp.</p><div class="actions"><a class="button" href="${worksheet}" download>Download the worksheet</a><a class="button secondary" href="${answers}" ${outside}>Get the answers on WhatsApp</a></div></div></section>
<section class="next"><h2>Keep learning after this lesson</h2><p>${page.account} It costs KES 300 a month, paid by M-Pesa. There is no automatic renewal.</p><div class="actions"><a class="button lime" href="/register?account=independent">Create learner account</a><a class="button ghost" href="${page.more[0]}">${page.more[1]}</a></div><p>Are you a teacher? <a href="/teachers/">See the free planning tools</a>.</p></section>
<section class="panel"><h2>Read the lesson</h2><p>Every word of the film, part by part.</p>${lesson.scenes.map((s, i) => `<details${i ? '' : ' open'}><summary>${e(s.title)}</summary>${s.lines.map((l) => `<p data-line="${l.start}">${e(l.text)}</p>`).join('')}</details>`).join('')}</section>
<section class="panel"><h2>Common questions</h2>${faqsOf(page).map(([q, a]) => `<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('')}</section>
${lesson.credit ? `<p class="note">${e(lesson.credit.text)} <a href="${lesson.credit.link}" rel="license noopener">${lesson.credit.licence}</a>. The Assignment Hub name and logo are not included.</p>` : ''}`;
}

export function render(page) {
  const { lesson, path, updated, h1, description, share } = page, faqs = faqsOf(page), credit = lesson.credit ? { license: lesson.credit.link } : {};
  const url = origin + path, publisher = { '@type': 'Organization', name: 'Assignment Hub Kenya', url: origin, logo: { '@type': 'ImageObject', url: `${origin}/logo.png` } };
  const html = shell(page.title, description, path, bodyOf(page), { '@context': 'https://schema.org', '@graph': [
    { '@type': 'LearningResource', name: h1, description, url, inLanguage: 'en-KE', learningResourceType: 'Video lesson', educationalLevel: page.grade, isAccessibleForFree: true, dateModified: updated, publisher },
    { '@type': 'VideoObject', name: lesson.title, description, thumbnailUrl: [origin + share], uploadDate: `${updated}T00:00:00+03:00`, duration: `PT${Math.floor(lesson.length / 60)}M${Math.floor(lesson.length % 60)}S`, contentUrl: origin + lesson.files.film, inLanguage: 'en', ...credit, publisher },
    { '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ] });
  return html
    .replace('<link rel="stylesheet" href="/revision/assets/katex/katex.min.css">', '<link rel="stylesheet" href="/revision/assets/audience.css"><link rel="stylesheet" href="/revision/assets/lesson.css"><meta name="twitter:card" content="summary_large_image"><script type="module" src="/revision/assets/landing-source.mjs"></script><script type="module" src="/revision/assets/lesson.mjs"></script>')
    .replace('/product-previews/respiratory.webp', share)
    .replace('<body>', `<body data-blog-source="${path.slice(1, -1)}">`);
}
export async function generateLessons(root = fileURLToPath(new URL('../public/', import.meta.url))) {
  for (const page of pages) {
    await mkdir(resolve(root, '.' + page.path), { recursive: true });
    await writeFile(resolve(root, '.' + page.path, 'index.html'), render(page));
  }
  const file = resolve(root, 'sitemap.xml');
  const others = (await readFile(file, 'utf8')).replace(/\s*<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g, (entry, url) => (pages.some((page) => url === origin + page.path) ? '' : entry));
  await writeFile(file, others.replace(/\s*<\/urlset>/, `${pages.map((page) => `\n  <url><loc>${origin}${page.path}</loc><lastmod>${page.updated}</lastmod></url>`).join('')}\n</urlset>`));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generateLessons();
