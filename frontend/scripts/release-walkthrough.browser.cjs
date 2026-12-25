// Clicks through what this release changed, on the copy started by `backend/scripts/staging-review.cjs --simulated`.
// ADMIN_PASSWORD (the one given to that script)  BASE_URL (http://localhost:5173)  SCREENSHOT_DIR (optional)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:5173';
(async () => {
  if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(base)) throw Error('Use a local simulated copy.');
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [];
  const fresh = async (width) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2 })).newPage();
    page.setDefaultTimeout(20_000);
    page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
    return page;
  };
  const menu = (page, name) => page.getByRole('combobox', { name, exact: true });
  const shot = async (page, name) => { if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png` }); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${page.url()} scrolls sideways`);
  try {
    // Sign-in choices, on a computer and a phone.
    for (const width of [1280, 390]) {
      const page = await fresh(width);
      await page.goto(base + '/login');
      const kinds = page.getByRole('navigation', { name: 'Account type' });
      for (const [name, google] of [['Learner', false], ['Teacher', true], ['Teacher trainee', true], ['School administration', false]]) {
        await kinds.getByRole('link', { name, exact: true }).click();
        await kinds.locator('[aria-current="page"]', { hasText: new RegExp(`^${name}$`) }).waitFor();
        assert.equal(await page.getByText(/^(Teacher trainees|Independent teachers)$/).count(), google ? 1 : 0, name);
        await fits(page);
      }
      await kinds.getByRole('link', { name: 'Teacher trainee', exact: true }).click();
      await shot(page, `login-${width}`);
    }
    // A new senior learner sees the tracks of every pathway, for every senior grade.
    const learner = await fresh(390);
    await learner.goto(base + '/register');
    for (const grade of ['Grade 10', 'Grade 11', 'Grade 12']) {
      await learner.locator('#registration-grade').selectOption(grade);
      await learner.locator('#registration-pathway option').nth(3).waitFor({ state: 'attached' });
      for (const pathway of (await learner.locator('#registration-pathway option').allTextContents()).slice(1)) {
        await learner.locator('#registration-pathway').selectOption(pathway);
        await menu(learner, 'Senior school track').locator('option').nth(1).waitFor({ state: 'attached' });
        const tracks = (await menu(learner, 'Senior school track').locator('option').allTextContents()).slice(1);
        assert.ok(tracks.length >= 2 && tracks.every((t) => t.trim().startsWith(pathway)), `${grade} ${pathway}: ${tracks}`);
        for (const track of tracks) {
          await menu(learner, 'Senior school track').selectOption({ label: track.trim() });
          assert.ok((await learner.getByRole('group', { name: 'Your track' }).getByRole('checkbox').count()) >= 2, `${grade} ${track} has no subjects`);
        }
      }
    }
    await learner.locator('#registration-pathway').selectOption('STEM');
    await menu(learner, 'Senior school track').selectOption({ index: 2 });
    await learner.locator('#registration-pathway').scrollIntoViewIfNeeded();
    await shot(learner, 'register-stem');
    await learner.locator('#registration-grade').selectOption('Grade 7');
    assert.equal(await learner.locator('#registration-pathway').count(), 0, 'no pathway below Grade 10');
    // An independent teacher can choose the pre-primary years.
    const teacher = await fresh(390);
    await teacher.goto(base + '/register?account=teacher');
    const email = teacher.getByRole('button', { name: /email/i });
    if (await email.count()) await email.first().click();
    for (const grade of ['PP1', 'PP2']) {
      await menu(teacher, 'Grade 1').selectOption({ label: grade });
      await menu(teacher, 'Subject 1').locator('option').nth(2).waitFor({ state: 'attached' });
    }
    // Every administrator menu entry opens a working screen, and only its own entry is marked.
    const admin = await fresh(1280);
    await admin.goto(base + '/login?account=school');
    await admin.locator('input[name="identifier"]').fill('reviewer@staging.local');
    await admin.locator('input[name="password"]').fill(process.env.ADMIN_PASSWORD);
    await admin.getByRole('button', { name: 'Sign in', exact: true }).click();
    await admin.getByRole('heading', { name: 'Platform overview' }).waitFor();
    await admin.getByText('Learning outcomes held').waitFor();
    await shot(admin, 'admin-overview');
    const nav = admin.getByRole('navigation', { name: 'Workspace navigation' });
    const entries = await nav.locator('a').evaluateAll((all) => all.map((a) => [a.textContent, a.getAttribute('href')]));
    assert.equal(entries.length, 11);
    await admin.goto(base + '/platform/all-tools');
    const short = new Set(entries.map(([label, href]) => label + href));
    entries.push(...(await admin.locator('main section a').evaluateAll((all) => all.map((a) => [a.textContent, a.getAttribute('href')]))));
    assert.ok(entries.length > 50, String(entries.length));
    for (const [label, href] of entries) {
      await admin.goto(base + href);
      await admin.getByRole('heading').first().waitFor();
      await admin.waitForLoadState('networkidle');
      const wrong = [...await admin.getByRole('alert').allTextContents(), ...await admin.getByRole('heading', { name: /not found|something went wrong/i }).allTextContents()];
      assert.deepEqual(wrong.filter((t) => t.trim()), [], `${label} shows a problem`);
      const odd = await admin.getByText(/could not|unavailable/i).allTextContents(); if (odd.length) console.log(label, odd.slice(0, 2));
      if (short.has(label + href)) assert.deepEqual(await nav.locator('a[aria-current="page"]').allTextContents(), [label], href);
      await fits(admin);
    }
    for (const [path, name] of [['/platform/academic', 'admin-academic'], ['/platform/ai-status', 'admin-ai-status'], ['/platform/curriculum-registry?tab=generate', 'admin-generator']]) {
      await admin.goto(base + path); await admin.waitForLoadState('networkidle'); await shot(admin, name);
    }
    await admin.setViewportSize({ width: 390, height: 844 });
    await admin.goto(base + '/platform'); await admin.getByText('Learning outcomes held').waitFor(); await fits(admin);
    await admin.getByRole('button', { name: 'Open navigation' }).click(); await admin.waitForTimeout(500);
    await admin.getByText('Content library', { exact: true }).click(); await shot(admin, 'admin-phone');
    assert.deepEqual(errors, []);
    console.log(`PASS release walkthrough: ${entries.length} administrator entries`);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
