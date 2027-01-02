/* Trainee exams from end to end, against a local API on a disposable database. Nothing here is real customer data.
 * EXAM_API_URL=http://127.0.0.1:4310 EXAM_ACCOUNTS='{"admin":{...,"token":""},"trainee":{...}}' [EXAM_FILE=private.json] node scripts/trainee-exams.browser.cjs */
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4206', api = process.env.EXAM_API_URL, art = process.env.AUTH_UI_ARTIFACT_DIR, who = JSON.parse(process.env.EXAM_ACCOUNTS);
assert.match(api, /^http:\/\/127\.0\.0\.1:/, 'local API only');
const levels = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', 'EVALUATE'];
const made = { exam: 'trainee-exam-v1', subject: 'Fixture Studies', questions: [...Array.from({ length: 40 }, (_, n) => ({ code: `FX-${n + 1}`, strand: '1.0 Fixtures', topic: `Topic ${n % 8}`, level: levels[n % 5], kind: 'ONE', text: `Fixture question ${n + 1}?`, why: 'An explanation of the fixture.', options: ['a', 'b', 'c'].map((t, i) => ({ text: `${t} ${n}`, right: !i, note: 'A fixture note.' })) })), { code: 'FX-90', strand: '1.0 Fixtures', topic: 'Topic 1', level: 'CREATE', kind: 'WRITTEN', text: 'Write about the fixture.', why: 'A guide for the fixture.', points: ['one', 'two', 'three'] }] };
(async () => {
  const file = process.env.EXAM_FILE || path.join(os.tmpdir(), `exam-${process.pid}.json`); if (!process.env.EXAM_FILE) fs.writeFileSync(file, JSON.stringify(made));
  const exam = JSON.parse(fs.readFileSync(file, 'utf8')), truth = new Map(exam.questions.map((q) => [q.text + (q.case ?? ''), q]));
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = []; let offline = false;
  try {
    const open = async (u, width, height, extra = {}) => {
      const ctx = await browser.newContext({ viewport: { width, height }, ...extra }), { token, ...user } = u;
      await ctx.addInitScript(([user, token]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: token, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e7, user: { ...user, email: 'fixture@example.test', termsAcceptedAt: new Date().toISOString() } }, version: 0 })), [user, token]);
      await ctx.route('**/api/v1/**', async (route) => {
        const q = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (offline) return route.abort();
        const r = await fetch(api + new URL(q.url()).pathname + new URL(q.url()).search, { method: q.method(), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: q.postData() ?? undefined });
        return route.fulfill({ status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') ?? 'application/json' }, body: Buffer.from(await r.arrayBuffer()) });
      });
      const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); return p;
    };
    const shot = (p, name, fullPage = true) => { if (!art) return; fs.mkdirSync(art, { recursive: true }); return p.screenshot({ path: `${art}/${name}.png`, fullPage }); };
    const admin = await open(who.admin, 1280, 900);
    await admin.goto(`${base}/platform/trainee-exams`); await admin.getByRole('heading', { name: 'Trainee exams' }).waitFor({ timeout: 8000 }).catch(async () => { await shot(admin, 'stuck'); throw Error('not open: ' + admin.url() + ' ' + (await admin.locator('body').innerText()).slice(0, 300)); }); await admin.locator('input[type=file]').setInputFiles(file);
    await admin.getByText(new RegExp(`${exam.questions.length} (added|updated)|0 left out`)).waitFor(); assert.match(await admin.getByRole('status').first().textContent(), / 0 left out/); await admin.locator('summary').first().click(); await shot(admin, 'admin', false);
    console.log('ok   the administrator loads a private file');

    const phone = await open(who.trainee, 360, 740, { deviceScaleFactor: 2, hasTouch: true, isMobile: true }), fits = async (w) => assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} fits a phone`);
    await phone.goto(`${base}/trainee/exams`); await phone.getByRole('button', { name: 'Start the exam' }).waitFor(); await fits('home'); await shot(phone, 'phone-home');
    await phone.getByRole('button', { name: 'Start the exam' }).click();
    // Right on recall, wrong but certain on two in five others: the results must show exactly that.
    const answer = async (p, n) => {
      const card = p.getByRole('region', { name: `Question ${n}`, exact: true }); await card.waitFor();
      const text = await card.getByRole('heading').textContent(), body = await card.textContent(), q = [...truth.values()].find((x) => x.text === text && (!x.case || body.includes(x.case))); assert.ok(q, text);
      const good = !(n % 5 === 0 || n % 5 === 3);
      if (q.kind === 'WRITTEN') await card.getByRole('textbox').fill('First I would plan one shared outcome. Then I would prepare the supports.');
      else if (q.kind === 'ORDER') { for (let i = 0; i < q.steps.length; i++) for (let g = 0; g < 9; g++) { const items = await card.locator('ol > li > span:nth-child(2)').allTextContents(), at = items.indexOf(q.steps[i]); if (at <= i) break; await card.getByRole('button', { name: `Move "${q.steps[i]}" up` }).click(); } }
      else if (q.kind === 'MATCH') for (const [l, r] of q.pairs) await card.locator('label').filter({ has: p.getByText(l, { exact: true }) }).getByRole('combobox').selectOption({ label: r });
      else for (const o of q.options.filter((o) => (q.kind === 'MANY' ? o.right : o.right === good)).slice(0, q.kind === 'MANY' ? 9 : 1)) await card.getByRole(q.kind === 'MANY' ? 'checkbox' : 'radio', { name: o.text, exact: true }).check();
      if (q.kind !== 'WRITTEN') await card.getByText('Certain', { exact: true }).click();
      return q.kind;
    };
    const shots = new Set();
    for (let n = 1; n <= 25; n++) {
      const kind = await answer(phone, n); await fits(`question ${n}`); if (!shots.has(kind)) { shots.add(kind); await shot(phone, `phone-${kind}`); }
      if (n === 4) { offline = true; await phone.getByText('Kept on this device').waitFor({ timeout: 8000 }); await phone.evaluate(() => 0); offline = false; await phone.reload(); await phone.getByRole('region', { name: 'Question 5' }).waitFor(); console.log('ok   answers survive a lost connection and a reload'); await phone.getByRole('button', { name: 'All questions' }).click(); await phone.getByRole('button', { name: /^Question 4, answered/ }).click(); await phone.getByRole('region', { name: 'Question 4' }).waitFor(); }
      if (n < 25) await phone.getByRole('button', { name: 'Next' }).click();
    }
    await phone.getByRole('button', { name: 'Finish', exact: true }).click(); await phone.getByText('You have answered every question.').waitFor(); await phone.getByRole('button', { name: 'Finish and mark' }).click();
    await phone.getByRole('heading', { name: 'What to do next' }).waitFor(); await phone.getByText('Put these ideas right first').waitFor(); await fits('results'); await shot(phone, 'phone-results');
    console.log('ok   a full exam is taken, marked and explained on a phone');

    const desk = await open(who.trainee, 1280, 900); await desk.goto(phone.url()); await desk.getByRole('heading', { name: 'What to do next' }).waitFor();
    await desk.getByRole('region', { name: 'Your written answer' }).getByRole('checkbox').first().click(); await desk.getByText(/^1 of \d, marked by you/).waitFor();
    await desk.getByRole('region', { name: 'Your answers' }).locator('li > button').first().click(); await shot(desk, 'desk-results');
    await desk.getByRole('button', { name: /^Practise th/ }).first().click(); await desk.getByRole('region', { name: 'Question 1' }).waitFor(); assert.equal(await desk.getByRole('timer').count(), 0); await answer(desk, 1); await shot(desk, 'desk-question', false);
    await desk.getByRole('button', { name: 'Save and leave' }).click(); await desk.getByText(/You have a paper open, with 1 of/).waitFor(); await shot(desk, 'desk-home');
    await desk.getByRole('button', { name: 'Continue' }).click(); await desk.getByRole('button', { name: 'Finish now' }).click(); await desk.getByText(/questions? ha(s|ve) no answer yet/).waitFor(); await desk.getByRole('button', { name: 'Finish and mark' }).click(); await desk.getByText('topic practice').waitFor();
    assert.deepEqual(errors, []); console.log('PASS: trainee exams from end to end.');
  } finally { await browser.close(); if (!process.env.EXAM_FILE) fs.rmSync(file, { force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
