/* Tactile Graphics Lab: design, checks, touch test and making guide, with a fixture API and no real accounts.
 * AUTH_UI_BASE_URL=http://127.0.0.1:4206 AUTH_UI_ARTIFACT_DIR=/tmp/tactile node scripts/tactile-studio.browser.cjs */
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4206', art = process.env.AUTH_UI_ARTIFACT_DIR;
(async () => {
  const { DIAGRAMS, R, solve } = await import('./tactile-solver.mjs');
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [], saved = [];
  try {
    const open = async (width, height, extra = {}) => {
      const ctx = await browser.newContext({ viewport: { width, height }, ...extra });
      await ctx.addInitScript(() => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: 'x', refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user: { id: 9, schoolId: 4, role: 'TEACHER_TRAINEE', name: 'Test Trainee', email: 'trainee@example.test', termsAcceptedAt: new Date().toISOString() } }, version: 0 })));
      await ctx.route('**/api/v1/**', (route) => {
        const q = route.request(), send = (json) => route.fulfill({ json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
        if (q.method() === 'POST' && q.url().endsWith('/workspace/personal-resources')) { saved.push(q.postDataJSON()); return send({ id: 'd1', ...q.postDataJSON() }); }
        return send([]);
      });
      const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
      return p;
    };
    const shot = (p, name, fullPage = true) => { if (!art) return; fs.mkdirSync(art, { recursive: true }); return p.screenshot({ path: `${art}/${name}.png`, fullPage }); };
    const page = await open(1440, 900);
    await page.goto(`${base}/trainee/tactile`);
    await page.getByRole('heading', { name: 'Tactile Graphics Lab' }).waitFor(); await shot(page, 'desk-1-print');
    await page.getByRole('tab', { name: 'Touch test' }).click(); await page.getByText('A flat picture has nothing to feel').waitFor(); await page.getByRole('button', { name: 'Go to design' }).click();
    await page.getByRole('button', { name: 'Check my design' }).click();
    await page.getByText('Leave out the sun').waitFor(); await page.getByText('Leave a space between areas').waitFor();
    for (const name of ['sun', 'worms', 'grass', 'picture frame']) await page.getByRole('button', { name: `Leave out ${name}`, exact: true }).click();
    assert.equal(await page.getByText('Leave out the sun').count(), 0, 'the check changes as the design changes');
    await page.getByRole('button', { name: /^topsoil/ }).click(); await page.getByRole('group', { name: 'How it feels' }).getByRole('button', { name: 'small dots' }).click();
    await page.getByRole('button', { name: 'Key: ts' }).click(); await page.getByText('Could topsoil be a full word?').waitFor();
    const label = page.getByRole('button', { name: 'Move label right' }); for (let i = 0; i < 3; i++) await label.click();
    await shot(page, 'desk-2-working');

    const d = DIAGRAMS[0], set = (p, id) => p.evaluate(([id, designs]) => localStorage.setItem('tactile-studio:9', JSON.stringify({ id, designs })), [id, Object.fromEntries(DIAGRAMS.map((x) => [x.id, solve(x)]))]);
    await set(page, d.id); await page.goto(`${base}/trainee/tactile`);
    await page.getByRole('button', { name: 'Check my design' }).click(); await page.getByText('The measurements are right').waitFor(); await shot(page, 'desk-3-passed');
    await page.getByRole('tab', { name: 'Touch test' }).click();
    const board = page.getByRole('application'), good = solve(d); await board.hover({ position: { x: 20, y: 20 } });
    await page.getByRole('button', { name: 'This is it' }).click(); await page.getByText('Not there.').waitFor();
    for (const [i, p] of d.parts.filter((x) => x.need).entries()) {
      await board.scrollIntoViewIfNeeded(); const b = await board.boundingBox(), c = good.parts[p.id], r = R.labelRect(p, c);
      await page.mouse.move(b.x + ((r.x + r.w / 2) / 297) * b.width, b.y + ((r.y + r.h / 2) / 210) * b.height); if (i === 1) await shot(page, 'desk-4-touch');
      await page.getByRole('button', { name: 'This is it' }).focus(); await page.keyboard.press('Enter');
    }
    await page.getByText('All 4 parts found').waitFor(); await page.getByText('with 1 wrong try').waitFor();
    await page.getByRole('tab', { name: 'Make it' }).click(); await shot(page, 'desk-5-make');
    await page.getByRole('button', { name: 'Save plan to My documents' }).click(); await page.getByText('Saved to My documents.').waitFor();
    assert.match(saved[0].body, /## Left out[\s\S]*sun[\s\S]*All measurements passed\. Found all 4 parts[\s\S]*Not yet checked by a braille reader/); assert.equal(saved[0].type_code, 'TEACHING_AIDS');
    if (art) for (const x of DIAGRAMS) { await page.getByRole('button', { name: new RegExp(`^${x.title}`) }).click(); await page.getByRole('tab', { name: 'Make it' }).click(); await page.pdf({ path: `${art}/${x.id}.pdf`, preferCSSPageSize: true, printBackground: true }); }

    const phone = await open(360, 740, { deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await phone.goto(`${base}/trainee/tactile`); await set(phone, 'school'); await phone.goto(`${base}/trainee/tactile`); await phone.getByRole('tab', { name: 'Design' }).waitFor();
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing runs off a phone'); await shot(phone, 'phone-1');
    await phone.getByRole('tab', { name: 'Touch test' }).click(); await phone.getByRole('application').scrollIntoViewIfNeeded(); await shot(phone, 'phone-2', false);
    assert.deepEqual(errors, []); console.log('PASS: tactile design, live checks, touch test, saved plan and phone layout.');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
