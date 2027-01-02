/* The trainee workspace from end to end, against a local API on a disposable database. The API uses scripts/simulated-provider.cjs, so no AI is paid for.
 * TOPIC_API_URL=http://127.0.0.1:4310 TOPIC_ACCOUNTS='{"admin":{...,"token":""},"trainee":{...}}' node scripts/trainee-workspace.browser.cjs */
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4206', api = process.env.TOPIC_API_URL, who = JSON.parse(process.env.TOPIC_ACCOUNTS);
assert.match(api, /^http:\/\/127\.0\.0\.1:/, 'local API only');
(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [];
  try {
    const open = async (u, width, height, extra = {}) => {
      const ctx = await browser.newContext({ viewport: { width, height }, ...extra }), { token, ...user } = u;
      await ctx.addInitScript(([user, token]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: token, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e7, user: { ...user, email: 'fixture@example.test', termsAcceptedAt: new Date().toISOString() } }, version: 0 })), [user, token]);
      await ctx.route('**/api/v1/**', async (route) => {
        const q = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const r = await fetch(api + new URL(q.url()).pathname + new URL(q.url()).search, { method: q.method(), headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: q.postData() ?? undefined });
        return route.fulfill({ status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') ?? 'application/json' }, body: Buffer.from(await r.arrayBuffer()) });
      });
      const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errors.push(e.message)); return p;
    };
    const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });

    const t = await open(who.trainee, 1280, 900); await t.goto(`${base}/trainee`);
    await t.getByRole('heading', { name: /what are you training to teach/i }).waitFor(); assert.ok(await button(t, 'Open my workspace').isDisabled());
    for (const name of [/Pre-Primary/, /Primary Education/, /TVET/, /Special Needs/]) await t.getByRole('radio', { name }).first().click();
    await button(t, 'Open my workspace').click(); await t.getByRole('heading', { name: 'Special Needs Education', level: 1 }).waitFor(); await t.getByText('Topic lessons are being prepared').waitFor();
    await t.reload(); await t.getByRole('heading', { name: 'Special Needs Education', level: 1 }).waitFor();
    console.log('ok   a trainee chooses a speciality once, and nothing is shown as ready before it is');

    const a = await open(who.admin, 1280, 900); await a.goto(`${base}/platform/trainee-topics`); await button(a, /^Fixture Teaching/).click();
    await button(a, 'Create').first().click(); await a.getByText('Draft', { exact: true }).waitFor({ timeout: 40000 }); await button(a, 'Read').click(); await a.getByText('Strong answer:').waitFor();
    await t.reload(); await t.getByText('Topic lessons are being prepared').waitFor();
    await button(a, 'Publish 1 draft').click(); await a.getByText('Live', { exact: true }).waitFor();
    console.log('ok   the administrator creates, reads and publishes one topic, and drafts stay private');

    await t.reload(); await t.getByRole('link', { name: 'Start this topic' }).click(); await t.getByRole('heading', { name: 'Classroom Talk', level: 1 }).waitFor();
    await button(t, 'Next idea').click(); await button(t, 'Done. Go to See it').click();
    await t.getByRole('region', { name: 'In the classroom' }).getByRole('button', { name: /^3\./ }).click(); await t.getByText('3 of 3').waitFor(); await button(t, 'Simulated barrier 1').first().click(); await button(t, 'Done. Go to Apply').click();
    const c = t.getByRole('region', { name: 'Simulated case' }); assert.equal(await c.getByText('Keeps the objective').count(), 0, 'no answer before the decision');
    await c.getByRole('checkbox', { name: /^Right one/ }).check(); await c.getByRole('checkbox', { name: /^Wrong two/ }).check(); await button(c, 'Check my decision').click(); await c.getByText('You chose 1 of the 2 actions that keep the objective, and 1 that does not. Read why.').waitFor();
    await button(t, 'Go to Prepare').click(); const q = t.getByRole('region', { name: 'Exam Answer Clinic' }); await q.getByLabel('Your answer').fill('Teachers should give alpha and special materials.'); await button(q, 'Check my answer').click();
    await q.getByText('You wrote:').waitFor(); await q.getByText('Too general.').waitFor(); assert.equal(await q.getByText('SIMULATED hint').count(), 2);
    await q.getByLabel('Your answer').fill('Teachers give alpha. Then bravo. It works through charlie.'); await button(q, 'Check my new answer').click(); await q.getByText('Every part is there.').waitFor();
    await button(t, 'Show the first step').first().click(); await t.getByText('First step', { exact: true }).waitFor();
    // The browser's print window cannot open here, so read the page it would print.
    await t.evaluate(() => { const add = document.body.append.bind(document.body); document.body.append = (...n) => { window.printed = n[0].srcdoc; n[0].onload = null; add(...n); }; }); await button(t, 'Print or save as PDF').click(); assert.match(await t.evaluate(() => window.printed), /Worked answers.*Second step/s);
    await button(t, 'Go to Master').click(); await button(t, 'Start recall').click(); for (let i = 0; i < 4; i++) { await button(t, 'Show the answer').click(); await button(t, i ? 'I knew it' : 'I forgot').click(); }
    await t.getByText(/^Next review:/).waitFor(); const back = t.getByRole('region', { name: 'Go back to' }); await back.getByText('Simulated case').waitFor(); await button(back, /Simulated idea/).click(); await t.getByRole('region', { name: 'Ideas' }).waitFor();
    await t.goto(`${base}/trainee`); await t.getByRole('img', { name: '5 of 5 stages done' }).waitFor(); await t.getByText(/Nothing today\. Next:/).waitFor();
    console.log('ok   all five stages work, count only real work, and schedule a review');

    await t.goto(`${base}/trainee/tools/clinic`); await t.getByRole('link', { name: /Classroom Talk/ }).waitFor(); await t.goto(`${base}/trainee?section=career`); await t.getByRole('heading', { name: 'Interview and career', level: 1 }).waitFor(); assert.match(t.url(), /\/trainee\/career$/);
    const phone = await open(who.trainee, 360, 740, { deviceScaleFactor: 2, hasTouch: true, isMobile: true }), id = await t.evaluate(() => 0) || (await (await fetch(`${api}/api/v1/trainee/topics`, { headers: { authorization: `Bearer ${who.trainee.token}` } })).json()).topics[0].id;
    for (const path of ['', ...['understand', 'see', 'apply', 'prepare', 'master'].map((s) => `/topics/${id}?stage=${s}`), '/braille', '/tools/maps', '/practice', '/studio', '/documents', '/resources', '/coach', '/career', '/details']) { await phone.goto(`${base}/trainee${path}`); await phone.getByRole('heading', { level: 1 }).waitFor(); await phone.waitForLoadState('networkidle'); assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `/trainee${path} fits a phone`); }

    await phone.goto(`${base}/trainee/braille`); await phone.getByRole('tab', { name: 'Write' }).click(); const pad = phone.getByRole('group', { name: 'The cell you are writing' });
    const press = async (dots) => { for (const d of dots) await pad.getByRole('button', { name: `Dot ${d}` }).click(); await button(phone, 'Next cell').click(); };
    await press('14'); await phone.getByText('That cell is "c". Lower dot 4. Raise dot 2.').waitFor(); await pad.getByRole('button', { name: 'Dot 4' }).click(); await press('2'); await press('1'); await press('1245'); await phone.getByText('2 of 10').waitFor();
    await phone.getByRole('tab', { name: 'Read' }).click(); await phone.getByLabel('Type what it says').fill('bad'); await button(phone, 'Check').click(); await phone.getByText(/Look again at character 3\. Its dots are 1 2 4 5\./).waitFor(); await phone.getByLabel('Type what it says').fill('bag'); await button(phone, 'Check').click(); await phone.getByText('2 of 10').waitFor();
    console.log('ok   every page fits a small phone, and Braille Studio corrects each cell');
    assert.deepEqual(errors, []); console.log('PASS');
  } finally { await browser.close(); }
})().catch((e) => { console.error(`FAIL ${e.message.slice(0, 900)}`); process.exit(1); });
