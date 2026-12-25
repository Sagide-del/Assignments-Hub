// The administrator's whole journey, clicked through on the copy started by `backend/scripts/staging-review.cjs --simulated`.
// ADMIN_PASSWORD (the one given to that script)  BASE_URL (http://localhost:5173)  SCREENSHOT_DIR (optional)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.BASE_URL || 'http://localhost:5173', password = process.env.ADMIN_PASSWORD, tag = Date.now().toString(36);
(async () => {
  if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(base)) throw Error('Use a local simulated copy.');
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), errors = [];
  const open = async (login, code, path = '/login', width = 1280) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true })).newPage();
    page.setDefaultTimeout(20_000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + path);
    await page.locator('input[autocomplete="username"], input[type="email"], input').first().fill(login);
    await page.locator('input[type="password"]').fill(code ? '123456' : password);
    if (code) await page.getByLabel(/school code/i).fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    return page;
  };
  const menu = (page, name) => page.getByRole('combobox', { name, exact: true });
  const press = async (page, name) => {
    const button = page.getByRole('button', { name, exact: true });
    // Registry sections used less often are under More.
    if (['Generate content', 'Content repository'].includes(name) && !(await button.isVisible())) await page.getByText('More', { exact: true }).click();
    await button.click();
  };
  const shot = async (page, name) => { if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png`, fullPage: true }); };
  const strand = async (page) => {
    await menu(page, 'Strand').locator('option').nth(1).waitFor({ state: 'attached' });
    await menu(page, 'Strand').selectOption({ index: 1 });
    await menu(page, 'Sub-strand').selectOption({ index: 1 });
  };
  try {
    const admin = await open('reviewer@staging.local');
    await admin.goto(base + '/platform/curriculum-registry');
    // 1. Review. This approval lives in the simulated copy only.
    await press(admin, 'Review together');
    await admin.getByLabel('Level').selectOption('G8');
    await admin.getByLabel('Subject').selectOption({ label: 'Integrated Science' });
    await admin.getByRole('region', { name: 'Review summary' }).waitFor();
    await admin.getByRole('checkbox', { name: /source/i }).first().check();
    await admin.getByLabel(/reason|checked/i).last().fill('Simulated copy only');
    const approve = admin.getByRole('button', { name: /^Approve \d+ outcomes$/ });
    await admin.waitForTimeout(1500);
    if (await approve.isEnabled()) { await approve.click(); await admin.waitForTimeout(1500); }
    await shot(admin, '1-review');
    // 2. Generate, with a preview first.
    await press(admin, 'Generate content');
    await menu(admin, 'Grade or level').selectOption('G8');
    await admin.locator('option', { hasText: /^Integrated Science$/ }).first().waitFor({ state: 'attached' });
    await menu(admin, 'Subject').selectOption('Integrated Science');
    await strand(admin);
    await menu(admin, 'Content').selectOption('LEARNER_NOTES');
    await admin.getByLabel(/^Budget/).fill('1');
    await admin.getByLabel('Make new ones even where this is already saved').check();
    await press(admin, 'Check this request');
    await admin.getByText(/approved outcome\(s\) in this selection/).waitFor();
    await shot(admin, '2-preview');
    // 3. Saved as a draft in the repository.
    await admin.getByRole('button', { name: 'Generate and save as draft' }).click();
    await admin.getByText(/^1 of 1 saved/).first().waitFor({ timeout: 60_000 });
    await shot(admin, '3-progress');
    // 4 and 5. Retrieve, edit, approve.
    await press(admin, 'Content repository');
    await admin.getByRole('button', { name: /^Open SIMULATED/ }).first().click();
    const title = `Journey notes ${tag}`;
    await admin.getByLabel('Title').fill(title);
    await press(admin, 'Save changes');
    await admin.getByText('Earlier versions (1)').waitFor();
    await shot(admin, '4-document');
    await press(admin, 'Approve');
    // 6. Publish to the test school's learners.
    await admin.getByLabel('Audience').last().selectOption('LS');
    await press(admin, 'Publish');
    await admin.getByRole('button', { name: 'Withdraw from every workspace' }).waitFor();
    await shot(admin, '6-published');
    // 7. The learner has it.
    const learner = await open('TEST001', 'SIMULATED', '/login', 390);
    await learner.goto(base + '/student/study-hub/library');
    await learner.getByText(title).first().waitFor();
    await shot(learner, '7-learner');
    // Signing in again finds the same record.
    const again = await open('reviewer@staging.local');
    await again.goto(base + '/platform/curriculum-registry');
    await press(again, 'Content repository');
    await press(again, 'Published');
    await again.getByText(title).waitFor();

    const teacher = await open('teacher@staging.local');
    await teacher.goto(base + '/teacher/documents');
    await teacher.getByLabel('Document type').selectOption('LESSON_PLANS');
    await menu(teacher, 'Grade or level').selectOption('G8');
    await menu(teacher, 'Subject').selectOption('Integrated Science');
    await strand(teacher);
    await teacher.getByLabel('Class', { exact: true }).fill('8 East').catch(() => {});
    await press(teacher, 'Write a draft');
    await teacher.getByRole('button', { name: 'Word', exact: true }).waitFor({ timeout: 60_000 });
    await shot(teacher, '8-teacher');
    const [file] = await Promise.all([teacher.waitForEvent('download'), press(teacher, 'Word')]);
    assert.match(file.suggestedFilename(), /\.doc/);
    const [pdf] = await Promise.all([teacher.waitForEvent('download'), press(teacher, 'PDF to print')]);
    assert.match(pdf.suggestedFilename(), /\.pdf$/);
    await teacher.reload();
    await teacher.getByRole('button', { name: /^Open SIMULATED/ }).first().waitFor();

    // The planner: a scheme and a record of work from the same menus.
    const planner = teacher.getByRole('navigation', { name: 'Teacher productivity documents' });
    await teacher.goto(base + '/teacher/productivity');
    await planner.getByRole('button', { name: 'Schemes of work', exact: true }).click();
    await teacher.getByLabel('Assigned class').selectOption({ index: 1 });
    await strand(teacher);
    await teacher.getByLabel('Number of weeks').selectOption('2');
    await teacher.getByText('Learning outcomes', { exact: true }).first().waitFor();
    await shot(teacher, '10-scheme');
    const asked = teacher.waitForRequest((r) => r.url().endsWith('/teacher/sow/generate'));
    await press(teacher, 'Generate scheme');
    const body = (await asked).postDataJSON();
    assert.ok(body.strand && body.sub_strand && body.weeks === 2, JSON.stringify(body));
    await teacher.getByText(/Grade 8 · 2 weeks · Draft/).first().waitFor();
    await planner.getByRole('button', { name: 'Work records', exact: true }).click();
    await press(teacher, 'Add entry');
    const last = await teacher.getByLabel(/^Entry \d+ topic$/).count();
    await teacher.getByLabel(`Entry ${last} learning outcomes`).click();
    await strand(teacher);
    const status = teacher.locator('td select').filter({ hasText: 'Not in this lesson' }).first();
    await status.selectOption('TAUGHT');
    assert.equal(await teacher.getByLabel(`Entry ${last} topic`, { exact: true }).inputValue(), body.sub_strand, 'the sub-strand names the work covered');
    const stored = teacher.waitForResponse((r) => /teacher\/records\/1$/.test(r.url()) && r.request().method() === 'POST');
    await press(teacher, 'Save records');
    assert.ok((await stored).ok());
    await shot(teacher, '11-records');
    await teacher.setViewportSize({ width: 390, height: 844 });
    await teacher.waitForTimeout(600); // the side menu slides away
    assert.ok(await teacher.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
    await shot(teacher, '11-records-phone');

    const trainee = await open('trainee@staging.local', '', '/login?account=trainee', 390);
    await trainee.waitForTimeout(2000);
    assert.ok(await trainee.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    await shot(trainee, '9-trainee');
    assert.deepEqual(errors, []);
    console.log('PASS simulated journey');
  } catch (e) { let i = 0; for (const c of browser.contexts()) for (const p of c.pages()) if (process.env.SCREENSHOT_DIR) await p.screenshot({ path: `${process.env.SCREENSHOT_DIR}/failed-${i++}.png`, fullPage: true }).catch(() => {}); throw e; } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
