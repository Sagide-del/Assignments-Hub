import {additionalGuides} from '../content/expanded-guides.mjs';
import {enhanceGuides} from '../content/guide-enhancements.mjs';
import {renderPopularGuides} from './popular-guides.mjs';
import { extraContent } from '../content/blog-upgrades.mjs';
import {deepGuides} from '../content/deep-guides.mjs';
import {anchorHeadings,plainText,paragraphChunks,renderToc,renderDeepCopy,renderRelated} from './render-deep-guide.mjs';
import { blogArtwork } from '../content/blog-artwork.mjs';
import { researchGuides, countWords } from '../content/research-guides.mjs';
import { fetchSanityPosts } from './sanity-blog.mjs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarChart3, Route, Target, HeartHandshake, Calculator, Sigma, Compass, Lightbulb, Heart, Briefcase, CheckCircle, CalendarDays, FlaskConical } from 'lucide-react';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const origin = 'https://assignmenthub.co.ke';
const published = '2026-11-10';
const modified = '2026-11-15';

enhanceGuides(researchGuides,deepGuides);
for(const guide of additionalGuides)deepGuides[guide.slug]=guide;
export const builtInPosts = [...researchGuides,...additionalGuides].map(base=>{const guide=deepGuides[base.slug];if(!guide)throw Error('Missing chunked-depth content: '+base.slug);const post={...base,...guide,updatedAt:base.updatedAt??modified,cta_config:base.cta,artwork:blogArtwork[base.slug]};if(post.takeaways.length!==3||post.faqs.length<3||post.faqs.length>5||post.sections.length<4||post.related.length!==4||new Set(post.related).size!==4||post.related.includes(post.slug))throw Error('Invalid chunked-depth structure: '+post.slug);return post;});
const managedPosts = await fetchSanityPosts();
export const posts = [...managedPosts, ...builtInPosts];
const validPaths=new Set([...posts.map(p=>`/blog/${p.slug}/`),'/guides/csl-project-planner/','/free-revision/','/student/career','/revision/','/student/coach','/labs/']);
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;', "'":'&#39;' })[c]);
const urlFor = (slug = '') => `${origin}/blog/${slug ? `${slug}/` : ''}`;
const iconComponents = {BarChart3, Route, Target, HeartHandshake, Calculator, Sigma, Compass, Lightbulb, Heart, Briefcase, CheckCircle, CalendarDays, FlaskConical};
const iconSvg = name => renderToStaticMarkup(createElement(iconComponents[name], {'aria-hidden':true,'data-lucide':name,size:48,strokeWidth:1.7}));
// The address changes with the content, so browsers never keep an old design.
const styleVersion = createHash('sha256').update(await readFile(resolve(publicDir, 'blog/assets/blog.css'))).digest('hex').slice(0, 10);
const longDate = (value) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function articleCover(post) {
 if (post.managed) return post.cover ? `<figure class="article-cover managed-cover"><img src="${escape(post.cover)}" alt="${escape(post.coverAlt)}" decoding="async" fetchpriority="high"></figure>` : '';
 const art = post.artwork;
 if (!art) throw Error('Missing editorial artwork: ' + post.slug);
 return `<figure class="article-cover"><img src="${art.src}" width="${art.width}" height="${art.height}" alt="${escape(art.alt)}" decoding="async" fetchpriority="high"><figcaption><a href="${art.src}" target="_blank" rel="noopener" aria-label="View full-size diagram for ${escape(post.title)}">Open the diagram full size</a></figcaption></figure>`;
}

function pageHead(title, description, canonical, schema, shareImage='/classroom-environment.png') { return `<!doctype html><html lang="en-KE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${canonical}"><meta property="og:type" content="article"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${origin}${shareImage}"><link rel="icon" href="/logo.png"><link rel="preload" href="/fonts/open-sans-regular.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/blog/assets/blog.css?v=${styleVersion}"><script type="module" src="/revision/assets/landing-source.mjs"></script><script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script></head>`; }
function nav() { return `<nav class="nav" aria-label="Main navigation"><div class="shell"><a class="brand" href="/"><svg viewBox="60 365 1320 350" width="170" height="45" role="img" aria-label="Assignment Hub"><image href="/logo.png" width="1448" height="1086"/></svg></a><div class="navlinks"><a href="/free-revision/">Students</a><a href="/teachers/">Teachers</a><a href="/trainees/">Trainees</a><a href="/blog/">Guides</a><a class="button" href="/login">Sign in</a></div></div></nav>`; }
function footer() { return `<footer class="footer"><div class="shell">${renderPopularGuides()}<strong>Assignment Hub</strong><p>Learning and teaching tools for Kenyan learners, teachers, trainees and schools.</p><p class="disclaimer">Assignment Hub is an independent education platform and is not affiliated with KNEC or KICD. Confirm formal curriculum, placement and assessment information with official sources and your school.</p></div></footer>`; }
function topicCta(post) {
 const c=post.cta_config;
 return `<aside class="cta sidebar topic-cta mobile-topic-cta" data-topic-cta="${escape(post.slug)}"><h2>${escape(c.title)}</h2><p>${escape(c.description)}</p><a class="button" href="${escape(c.button_link)}">${escape(c.button_text)}</a><p class="offer">Individual access: KES 300/month; activation is separate.</p></aside>`;
}
function researchBox(post){
 const r=post.research;
 return `<section class="research-insight" aria-labelledby="research-title"><div class="research-heading">${iconSvg('Lightbulb')}<h2 id="research-title">${escape(r.title??'What the Research Says')}</h2></div>${(r.paragraphs??[r.text]).flatMap(paragraphChunks).map(text=>`<p>${escape(text)}</p>`).join('')}<ul class="research-citations">${r.sources.map(source=>`<li><a href="${source.url}" rel="noopener">${escape(source.label)}</a></li>`).join('')}</ul></section>`;
}
export function article(post) {
 const canonical=urlFor(post.slug),articleDate=post.updatedAt??modified;
 const schema={'@context':'https://schema.org','@type':'Article',headline:post.title,description:post.description,datePublished:post.publishedAt??published,dateModified:articleDate,author:{'@type':'Organization',name:'Assignment Hub Team'},publisher:{'@type':'Organization',name:'Assignment Hub Kenya',logo:{'@type':'ImageObject',url:`${origin}/logo.png`}},mainEntityOfPage:canonical,image:`${origin}${post.artwork.share}`,citation:post.research.sources.map(source=>source.url)};
 const used=new Set();const copy=anchorHeadings(renderDeepCopy(post,{escape,iconSvg,researchBox,topicCta,validPaths}),used);const related=anchorHeadings(renderRelated(post,posts,escape),used);
 const words=countWords(plainText(copy.html));
 if(words<800||words>1200)throw Error(`${post.slug}: ${words} editorial words; expected 800–1,200.`);
 const minutes=Math.ceil(words/220);const toc=renderToc([...copy.headings,...related.headings],escape);
 const hero=`<header class="article-hero"><div class="shell reading"><div class="breadcrumb"><a href="/">Home</a> / <a href="/blog/">Guides</a> / ${escape(post.category)}</div><h1>${escape(post.title)}</h1>${post.subtitle?`<p class="career-subtitle">${escape(post.subtitle)}</p>`:''}<p class="brand-introduction">By the <a href="/about/">Assignment Hub Team</a> · Updated ${longDate(articleDate)} · ${minutes} min read</p></div></header>`;
 let html=`${pageHead(post.metaTitle??`${post.title} | Assignment Hub Kenya`,post.description,canonical,schema,post.artwork.share)}<body data-blog-source="blog/${escape(post.slug)}">${nav()}${hero}<main><article class="shell article career-guide depth-guide" data-editorial-article data-word-count="${words}">${articleCover(post)}${toc}<div data-article-copy>${copy.html}</div>${related.html}</article></main>${footer()}</body></html>`;
 const faqSchema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:post.faqs.map(item=>({'@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer}}))};html=html.replace('</head>',`<script type="application/ld+json">${JSON.stringify(faqSchema).replace(/</g,'\\u003c')}</script></head>`);
 if(post.sections.some(section=>section.checklist))html=html.replace('</head>','<script type="module" src="/blog/assets/career-checklist.mjs"></script></head>');
 return html;
}

function sanityBlockText(block) {
 return (block.children ?? []).map(child => escape(child.text ?? '')).join('');
}

function renderSanityBody(blocks) {
 return blocks.map(block => {
  if(block._type !== 'block') return '';
  const text = sanityBlockText(block);
  if(!text) return '';
  if(block.style === 'h2') return `<section class="guide-chunk"><h2>${text}</h2></section>`;
  if(block.style === 'h3') return `<section class="guide-chunk"><h3>${text}</h3></section>`;
  return `<p>${text}</p>`;
 }).join('');
}

function managedArticle(post) {
 const canonical = urlFor(post.slug);
 const schema = {'@context':'https://schema.org','@type':'Article',headline:post.title,description:post.description,datePublished:post.publishedAt,dateModified:post.updatedAt,author:{'@type':'Organization',name:'Assignment Hub Team'},publisher:{'@type':'Organization',name:'Assignment Hub Kenya',logo:{'@type':'ImageObject',url:`${origin}/logo.webp`}},mainEntityOfPage:canonical,image:post.cover || undefined};
 const faqSchema = post.faqs.length ? {'@context':'https://schema.org','@type':'FAQPage',mainEntity:post.faqs.filter(item=>item.question&&item.answer).map(item=>({'@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer}}))} : null;
 const faqs = post.faqs.length ? `<section class="guide-faq"><h2>Questions parents ask</h2>${post.faqs.filter(item=>item.question&&item.answer).map(item=>`<details><summary>${escape(item.question)}</summary><p>${escape(item.answer)}</p></details>`).join('')}</section>` : '';
 let head = pageHead(post.metaTitle, post.description, canonical, schema, post.cover || '/classroom-environment.png');
 if(post.noindex) head = head.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
 if(faqSchema) head = head.replace('</head>',`<script type="application/ld+json">${JSON.stringify(faqSchema).replace(/</g,'\\u003c')}</script></head>`);
 return `${head}<body data-blog-source="sanity/${escape(post.slug)}">${nav()}<header class="article-hero"><div class="shell reading"><div class="breadcrumb"><a href="/">Home</a> / <a href="/blog/">Guides</a> / ${escape(post.category)}</div><h1>${escape(post.title)}</h1><p class="career-subtitle">${escape(post.excerpt)}</p><div class="byline">Assignment Hub Team · Updated ${longDate(post.updatedAt)}</div></div></header><main><article class="shell article career-guide depth-guide">${articleCover(post)}<div data-article-copy>${renderSanityBody(post.body)}</div>${faqs}<aside class="cta topic-cta"><h2>Ready for a clearer study plan?</h2><p>Explore Assignment Hub’s CBC revision, feedback and learning tools.</p><a class="button" href="/register">Create a learner account</a></aside></article></main>${footer()}</body></html>`;
}

// Guides are listed by what the reader wants. CMS posts join a group by their category and title,
// ahead of the built-in guides; anything else goes under news.
export const guideGroups = [
 { id: 'cbc', title: 'Understand the CBC', note: 'Grades, reports and community service, in plain words.', slugs: ['cbc-grading-levels-explained', 'csl-ideas-for-students'], links: [['/guides/csl-project-planner/', 'Ten CSL project planners', 'Materials, budget and supervision for ten projects.', 'HeartHandshake']] },
 { id: 'revision', title: 'Revise and study better', note: 'Practice, timetables and help with Mathematics.', match: /revis|mock|kjsea|kcbe|kpsea|math|study|timetable|practice/i, slugs: ['kjsea-past-papers-and-mocks', 'grade-7-mathematics-revision-help', 'core-vs-essential-mathematics', 'short-topic-based-tests', 'individualized-study-timetables', 'role-of-virtual-labs'], links: [] },
 { id: 'careers', title: 'Choose a pathway and career', note: 'For Grade 9 choices and senior school.', match: /career|pathway|senior school|grade 10/i, slugs: ['senior-school-pathways-cbc', 'career-compass-kenyan-students', 'career-path-selection-guide'], links: [] },
 { id: 'teaching', title: 'For teachers and trainees', note: 'Samples and templates you can use today.', match: /teacher|trainee|tpad|tsc|scheme|lesson plan/i, slugs: ['tpad-portfolio-checklist-kenya'], links: [['/teachers/schemes-of-work/', 'CBC scheme of work', 'A completed sample and a free Word template.', 'CalendarDays'], ['/teachers/lesson-plans/', 'CBC lesson plan', 'A full sample lesson and a free Word template.', 'CheckCircle'], ['/trainees/teaching-practice/', 'Teaching practice guide', 'What to prepare, with a microteaching score sheet.', 'Route'], ['/trainees/interview-questions/', 'Teacher interview questions', 'Common questions with a short tip for each.', 'Lightbulb'], ['/trainees/cv-and-cover-letter/', 'Teacher CV and cover letter', 'Samples for newly trained teachers.', 'Heart']] },
 { id: 'news', title: 'News from Assignment Hub', note: 'Updates from our team.', slugs: [], links: [] },
];
export function groupGuides(all) {
 const groups = guideGroups.map(group => ({ ...group, posts: [] }));
 for (const post of all) {
  const text = `${post.category} ${post.title}`;
  // Teaching first: "KJSEA tips for teachers" belongs with teachers.
  const order = ['teaching', 'careers', 'revision'].map(id => groups.find(group => group.id === id));
  const group = groups.find(item => item.slugs.includes(post.slug)) ?? order.find(item => item.match.test(text)) ?? groups.at(-1);
  group.posts.push(post);
 }
 for (const group of groups) group.posts.sort((a, b) => group.slugs.indexOf(a.slug) - group.slugs.indexOf(b.slug));
 return groups.filter(group => group.posts.length || group.links.length);
}
function index() {
 const canonical=urlFor(),name='CBC Guides for Learners, Parents and Teachers in Kenya',description='Clear CBC guides for Kenya: grading, KJSEA revision, Grade 10 pathways, CSL projects, careers, schemes of work and teacher interviews.';
 const featured=builtInPosts.find(post=>post.slug==='cbc-grading-levels-explained'),groups=groupGuides(posts);
 const schema={'@context':'https://schema.org','@type':'CollectionPage',name,description,url:canonical,publisher:{'@type':'Organization',name:'Assignment Hub Kenya'},mainEntity:{'@type':'ItemList',itemListElement:groups.flatMap(group=>group.posts).map((post,i)=>({'@type':'ListItem',position:i+1,name:post.title,url:urlFor(post.slug)}))}};
 const card=(href,icon,title,text,more)=>`<a class="guide-card" href="${href}"><span class="topic-icon">${iconSvg(icon)}</span><h3>${escape(title)}</h3><p>${escape(text)}</p><span class="more">${more}</span></a>`;
 return `${pageHead(`CBC Guides for Parents, Learners & Teachers | Assignment Hub`,description,canonical,schema,featured.artwork.share)}<body>${nav()}<main class="shell guides"><header class="guides-head"><h1>Guides for school, teaching and careers</h1><p>Clear answers on CBC, revision, Grade 10 choices and teaching in Kenya.</p><nav class="topics" aria-label="Guide topics">${groups.map(group=>`<a href="#${group.id}">${escape(group.title)}</a>`).join('')}</nav></header><article class="featured"><div><p class="tag">Start here</p><h2>What do EE, ME, AE and BE mean?</h2><p>See what each CBC level tells you about a learner, and what to do next.</p><a class="button" href="/blog/${featured.slug}/">Read the grading guide</a></div><img src="${featured.artwork.src}" width="${featured.artwork.width}" height="${featured.artwork.height}" alt="${escape(featured.artwork.alt)}" decoding="async"></article>${groups.map(group=>`<section class="guide-group" id="${group.id}"><h2>${escape(group.title)}</h2><p>${escape(group.note)}</p><div class="guide-grid">${group.posts.map(post=>card(`/blog/${post.slug}/`,post.icon,post.title,post.excerpt,'Read the guide')).join('')}${group.links.map(([href,title,text,icon])=>card(href,icon,title,text,'Open')).join('')}</div></section>`).join('')}</main>${footer()}</body></html>`;
}
const previewDefinitions = {
 sports:{title:'Preview the Sports Science Lab',description:'Inspect an actual muscle-anatomy workspace before signing in. The full lab includes structure selection, sarcomere study and assessed investigations.',image:'sports-muscle-ui.png',height:2140,viewBox:'270 264 820 800',access:'Senior School learners on an eligible Arts and Sports Science / Sports Science track. Account and curriculum scope are checked in the full workspace.',target:'/student/labs/sports/muscle'},
 music:{title:'Preview Music Studio',description:'See the actual six-track rhythm mixer. In the full workspace, eligible learners can compose, balance parts, save projects and export supported audio.',image:'music-studio-ui.png',height:1628,viewBox:'272 634 1136 666',access:'Senior School learners on the Arts and Sports Science music track. Account and curriculum scope determine full access.',target:'/student/labs/music'}
};
function previewPage(kind){const d=previewDefinitions[kind],canonical=`${origin}/labs/${kind}/preview/`;return `${pageHead(`${d.title} | Assignment Hub Kenya`,d.description,canonical,{'@context':'https://schema.org','@type':'WebPage',name:d.title,url:canonical})}<body>${nav()}<header class="article-hero"><div class="shell"><p class="kicker">Public product preview · no login needed</p><h1>${d.title}</h1><p>${d.description}</p></div></header><main class="shell"><section class="preview-screen"><svg viewBox="${d.viewBox}" role="img" aria-label="Actual Assignment Hub ${kind==='sports'?'muscle anatomy':'Music Studio mixer'} screenshot"><image href="/product-previews/${d.image}" width="1440" height="${d.height}"/></svg></section><section class="preview-copy"><p><strong>This is a static screenshot, not an interactive simulation.</strong></p><p>${d.access}</p><p><a class="button" href="${d.target}">Sign in to interact with the full ${kind==='sports'?'simulation':'studio'}</a> <a class="text-link" href="/register">Create an individual account</a></p><p><a href="/labs/">View both lab previews</a></p>${kind==='sports'?'<p><a href="/stem/anatomy/sports/ATTRIBUTION.txt">Anatomy attribution: Z-Anatomy / BodyParts3D, adapted under CC BY-SA 4.0.</a></p>':''}</section></main>${footer()}</body></html>`;}
function labsIndex(){return `${pageHead('Public Sports & Music Lab Previews | Assignment Hub Kenya','See actual Sports Science and Music Studio workspaces before signing in.',origin+'/labs/',{'@context':'https://schema.org','@type':'CollectionPage',name:'Public lab previews',url:origin+'/labs/'})}<body>${nav()}<header class="article-hero"><div class="shell"><p class="kicker">Explore before signing in</p><h1>Find a lab that sparks your curiosity.</h1><p>Public screenshots of real specialist workspaces. Full access depends on account, grade and curriculum scope.</p></div></header><main class="shell preview-grid">${Object.entries(previewDefinitions).map(([key,d])=>`<section class="preview-copy"><h2>${d.title}</h2><p>${d.description}</p><a class="button" href="/labs/${key}/preview/">View ${key==='sports'?'Sports Science':'Music Studio'} preview</a></section>`).join('')}</main>${footer()}</body></html>`;}
function cslPlanner(){const canonical=origin+'/guides/csl-project-planner/';return `${pageHead('Ten CSL Project Planners | Assignment Hub Kenya','Materials, indicative budgets, safe supervision and reflection examples for ten community service projects.',canonical,{'@context':'https://schema.org','@type':'WebPage',name:'Ten CSL project planners',url:canonical})}<body>${nav()}<header class="article-hero"><div class="shell reading"><p class="kicker">Practical planning resource</p><h1>Ten CSL project planners</h1><a href="/blog/csl-ideas-for-students/">Read the short CSL guide</a></div></header><main class="shell article">${extraContent('csl-ideas-for-students')}</main>${footer()}</body></html>`;}
export async function generateBlog(root=publicDir) {
 await mkdir(resolve(root,'blog'),{recursive:true});await writeFile(resolve(root,'blog/index.html'),index());
 await mkdir(resolve(root,'labs'),{recursive:true});await writeFile(resolve(root,'labs/index.html'),labsIndex());
 for(const kind of Object.keys(previewDefinitions)){const dir=resolve(root,'labs',kind,'preview');await mkdir(dir,{recursive:true});await writeFile(resolve(dir,'index.html'),previewPage(kind));}
 for(const post of posts){const dir=resolve(root,'blog',post.slug);await mkdir(dir,{recursive:true});await writeFile(resolve(dir,'index.html'),post.managed?managedArticle(post):article(post));}
 const planner=resolve(root,'guides/csl-project-planner');await mkdir(planner,{recursive:true});await writeFile(resolve(planner,'index.html'),cslPlanner());
 const sitemapPath=resolve(root,'sitemap.xml');let sitemap=await readFile(sitemapPath,'utf8');
 for(const path of ['blog/','labs/','guides/csl-project-planner/']){const prefix=origin+'/'+path;sitemap=sitemap.replace(/\s*<url><loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g,(entry,url)=>url.startsWith(prefix)?'':entry);}
 const entries=['/labs/','/labs/sports/preview/','/labs/music/preview/','/guides/csl-project-planner/','/blog/',...posts.map(p=>`/blog/${p.slug}/`)].map(path=>`  <url><loc>${origin}${path}</loc><lastmod>${posts.find(p=>path===`/blog/${p.slug}/`)?.updatedAt??(path==='/blog/'?posts.reduce((date,p)=>p.updatedAt>date?p.updatedAt:date,modified):modified)}</lastmod><changefreq>monthly</changefreq><priority>${path==='/blog/'?'0.8':'0.7'}</priority></url>`).join('\n');
 sitemap=sitemap.replace(/\s*<\/urlset>/,`\n${entries}\n</urlset>`);await writeFile(sitemapPath,sitemap);
}
if (process.argv[1]===fileURLToPath(import.meta.url)) await generateBlog();
