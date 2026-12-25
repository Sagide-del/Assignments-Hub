/* Practice journey, microteaching studio and career tools, with a fixture API and no real accounts.
 * AUTH_UI_BASE_URL=http://127.0.0.1:4196 AUTH_UI_ARTIFACT_DIR=/tmp/career node scripts/trainee-career.browser.cjs */
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4196', art = process.env.AUTH_UI_ARTIFACT_DIR;
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [], calls = [], docs = new Map(); let n = 0, slow = 0;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    await ctx.addInitScript(() => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: 'x', refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user: { id: 9, schoolId: 4, role: 'TEACHER_TRAINEE', name: 'Test Trainee', email: 'trainee@example.test' } }, version: 0 })));
    await ctx.route('**/api/v1/**', async (route) => {
      const q = route.request(), url = new URL(q.url()), path = url.pathname.replace('/api/v1', ''), send = (json, status = 200) => route.fulfill({ status, json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
      if (q.method() === 'OPTIONS') return send({});
      calls.push(`${q.method()} ${path}${url.search}`);
      const own = /^\/workspace\/personal-resources(?:\/([^/]+))?(?:\/(pdf|word))?$/.exec(path);
      if (own) {
        const [, id, format] = own;
        if (format) return route.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-fixture', headers: { 'access-control-allow-origin': '*' } });
        if (q.method() === 'POST') { const d = { id: `d${++n}`, updated_at: new Date().toISOString(), type: { label: 'Template' }, curriculum: null, ...q.postDataJSON() }; docs.set(d.id, d); return send(d, 201); }
        if (q.method() === 'PATCH') { Object.assign(docs.get(id), q.postDataJSON()); return send(docs.get(id)); }
        return send(id ? docs.get(id) : [...docs.values()].map(({ body, ...d }) => d));
      }
      if (path === '/trainee/profile') { await new Promise((done) => setTimeout(done, slow)); return send({ name: 'Test Trainee', email: 'trainee@example.test', institution: 'Fixture College', year_of_study: 3, signs_in_with: { google: false, password: true }, onboarded: true }); }
      if (path === '/workspace/writing') return send({ types: [], enabled: false });
      return send([]);
    });
    const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.accept());
    const shot = (name) => { if (!art) return; fs.mkdirSync(art, { recursive: true }); return page.screenshot({ path: `${art}/${name}.png`, fullPage: true }); };
    const tab = (name) => page.getByRole('navigation', { name: 'Workspace sections' }).getByRole('button', { name, exact: true }).click();
    const tool = (name) => page.getByRole('navigation', { name: 'Career tools' }).getByRole('button', { name, exact: true }).click();
    const byTitle = (start) => [...docs.values()].filter((d) => d.title.startsWith(start));

    await page.goto(`${base}/trainee?section=practice`);
    await page.getByRole('button', { name: 'Start a lesson' }).click();
    await page.getByLabel('Lesson topic').fill('Fractions with paper');
    await page.getByLabel('Class and learning area').fill('Grade 4, Mathematics');
    await tab('My documents'); await tab('Teaching practice');
    assert.equal(await page.getByLabel('Class and learning area').inputValue(), 'Grade 4, Mathematics', 'unsaved writing survives a change of section');
    await page.getByRole('button', { name: /Next: Gather/ }).click(); await page.getByLabel('Low-cost or local alternatives').fill('Bottle tops');
    await shot('journey');
    await page.getByRole('button', { name: 'Save lesson' }).click(); await page.getByRole('status').filter({ hasText: 'Saved' }).waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    console.log('ok   a practice lesson is planned and saved');

    await tab('Microteaching studio'); await page.getByRole('button', { name: 'Start teaching' }).click(); await page.waitForTimeout(1600); await page.getByRole('button', { name: 'Pause' }).click();
    assert.match(await page.getByRole('timer').textContent(), /^1:5\d$/);
    const score = async (by, level) => { await page.getByLabel('Scored by').fill(by); for (const r of await page.getByRole('radio', { name: level, exact: true }).all()) await r.check(); };
    await score('', 'Good'); await page.getByLabel('Save to').selectOption({ label: 'Fractions with paper' }); await shot('studio'); await page.getByRole('button', { name: 'Save scores' }).click(); await page.getByText('Someone else can score it now').waitFor();
    await score('Classmate A', 'Strong'); await page.getByRole('button', { name: 'Save scores' }).click(); await page.waitForFunction(() => !document.querySelector('input[type=radio]:checked'));
    const lesson = byTitle('Practice lesson: ')[0].body;
    assert.match(lesson, /Grade 4, Mathematics[\s\S]*Bottle tops[\s\S]*Scored by myself: 24 out of 32[\s\S]*Scored by Classmate A: 32 out of 32/); assert.equal(byTitle('Practice lesson: ').length, 1);
    console.log('ok   scores are added to the same lesson without losing the plan');

    await tab('Teaching practice'); await page.getByRole('button', { name: 'Continue Fractions with paper' }).click(); await page.getByRole('button', { name: /2\. Gather/ }).click(); assert.equal(await page.getByLabel('Low-cost or local alternatives').inputValue(), 'Bottle tops');
    await page.getByRole('button', { name: 'Close', exact: true }).click(); await page.getByRole('button', { name: 'Make my portfolio' }).click(); await page.getByText('Your portfolio is in My documents').waitFor(); assert.match(byTitle('Teaching practice portfolio')[0].body, /# Fractions with paper/);
    console.log('ok   lessons reopen as written and become a portfolio');

    await tab('Interview and career');
    await page.waitForFunction(() => [...document.querySelectorAll('form[aria-label=CV] input')].some((i) => i.value === 'Test Trainee'), null, { timeout: 5000 }); assert.match(await page.getByLabel('Education and training').inputValue(), /Fixture College/);
    await page.getByLabel('Skills', { exact: true }).fill('- Lesson planning'); await shot('cv');
    const file = page.waitForEvent('download'); await page.getByRole('button', { name: 'Save and get PDF' }).click(); await file;
    assert.ok(calls.some((c) => /\/pdf\?layout=plain$/.test(c))); assert.match(byTitle('CV: ')[0].body, /^# Test Trainee\n\n## Contact[\s\S]*## Skills\n- Lesson planning$/);
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('Saved in My documents').waitFor(); assert.equal(byTitle('CV: ').length, 1, 'saving again updates the same CV');
    await page.reload(); await tab('Interview and career'); assert.equal(await page.getByPlaceholder(/making teaching aids/).inputValue(), '- Lesson planning');
    console.log('ok   a CV is written, saved once and downloaded in the plain layout');

    slow = 700; await page.reload(); await tab('Interview and career'); await tool('Letters'); await page.getByLabel('School or organisation').fill('Fixture Primary School'); await page.getByLabel('Position').fill('Teacher'); await page.waitForTimeout(900); assert.equal(await page.getByLabel('Your name').inputValue(), 'Test Trainee', 'details arriving late are kept'); slow = 0; await page.getByRole('button', { name: 'Write my letter' }).click();
    const letter = await page.getByLabel('Letter text').inputValue(); assert.match(letter, /RE: APPLICATION FOR THE POSITION OF TEACHER/); assert.match(letter, /\[learning areas\]/); assert.match(letter, /Yours faithfully,\n\nTest Trainee$/); await page.getByText('still missing').waitFor(); await shot('letter');
    for (const kind of ['practice', 'thanks', 'reference']) { await page.getByRole('form', { name: 'Letter details' }).getByRole('combobox').selectOption(kind); await page.getByRole('button', { name: 'Write my letter' }).click(); assert.doesNotMatch(await page.getByLabel('Letter text').inputValue(), /undefined|\*\*/); }
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByText('Saved in My documents').waitFor(); assert.equal(byTitle('Letter: ').length, 1);
    console.log('ok   four kinds of letter are written; missing details are marked, not invented');

    await tool('Interview practice'); await page.getByRole('button', { name: 'Start practice' }).click();
    for (let i = 0; i < 5; i++) { if (!i) { await page.getByLabel('Main points of my answer').fill('My first answer'); await page.getByRole('button', { name: 'Show a tip' }).click(); await shot('interview'); } await page.getByRole('button', { name: i < 4 ? 'Next question' : 'See my answers' }).click(); }
    await page.getByRole('button', { name: 'Save my answers' }).click(); await page.getByText('Saved in My documents').waitFor(); assert.match(byTitle('Interview practice: ')[0].body, /My first answer/);
    await tool('Checklist'); await page.getByLabel('National ID card').check(); await page.reload(); await tab('Interview and career'); await tool('Checklist'); assert.ok(await page.getByLabel('National ID card').isChecked());
    console.log('ok   interview answers are saved and the checklist is remembered');

    for (const width of [390, 320]) { await page.setViewportSize({ width, height: 800 }); for (const s of ['practice', 'studio', 'career']) { await page.goto(`${base}/trainee?section=${s}`); await page.waitForTimeout(400); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${s} fits ${width}`); if (width === 390) await shot(`${s}-phone`); } }
    assert.deepEqual(errors, []); assert.ok(!calls.some((c) => /generate|trainee\/coach/.test(c)), 'no AI request');
    console.log('ok   fits a phone, with no page errors and no AI request');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
