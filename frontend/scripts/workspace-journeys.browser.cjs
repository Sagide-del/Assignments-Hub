// Trainee, learner mathematics and school mathematics journeys on a real local API.
// DIST  API_URL  DATABASE_URL (a compat_ copy)  JWT_SECRET
const { chromium } = require('playwright');
const { createRequire } = require('module');
const assert = require('node:assert/strict'), path = require('path');
const { serve } = require('./local-app.cjs');
const load = createRequire(path.resolve(__dirname, '../../backend/package.json'));
if (!/@(127\.0\.0\.1|localhost)[:/].*\/compat_/.test(process.env.DATABASE_URL || '')) throw Error('Use a local compat_ database.');
(async () => {
  const db = new (load('@prisma/client').PrismaClient)(), jwt = new (load('@nestjs/jwt').JwtService)({ secret: process.env.JWT_SECRET });
  const server = await serve(path.resolve(process.env.DIST), process.env.API_URL), base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const shot = (page, name) => process.env.SCREENSHOT_DIR && page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png`, fullPage: true });
  const as = async (u, viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport }), accessToken = jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role }, { expiresIn: '1h' });
    await ctx.addInitScript(([user, accessToken]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user }, version: 0 })), [{ id: u.id, schoolId: u.schoolId, role: u.role, name: u.name, email: u.email, admissionNumber: u.admissionNumber, grade: u.grade, isIndependentTrial: false }, accessToken]);
    return ctx.newPage();
  };
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(), email = `trainee-${Date.now()}@example.test`;
    await page.goto(base + '/register?account=trainee');
    for (const [label, value] of [['Full name', 'Test Trainee'], ['Email address', email], ['Phone number', `07${String(Date.now()).slice(-8)}`], ['Password (at least 12 characters)', 'long-test-password'], ['Confirm password', 'long-test-password']]) await page.getByLabel(label, { exact: true }).fill(value);
    await shot(page, 'trainee-register');
    await page.getByRole('button', { name: 'Create trainee account' }).click();
    await page.waitForURL('**/trainee?section=choices');
    await page.getByRole('navigation', { name: 'Workspace sections' }).getByRole('button', { name: 'My documents', exact: true }).click();
    await page.getByRole('button', { name: 'New document' }).click();
    await page.getByLabel('Type').selectOption({ index: 1 });
    await page.getByLabel('Title').fill('Observation one');
    await page.getByLabel('Text', { exact: true }).fill('Notes');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Observation one').waitFor();
    await shot(page, 'trainee-home');
    for (const closed of ['/teacher', '/school-admin', '/platform', '/student']) { await page.goto(base + closed); await page.waitForURL(u => !u.pathname.startsWith(closed)); }
    await page.goto(base + '/trainee/transition');
    await page.getByRole('combobox', { name: 'Grade you teach' }).selectOption('10');
    await page.getByRole('combobox', { name: 'Subject', exact: true }).selectOption({ index: 1 });
    await page.getByRole('checkbox').check();
    await shot(page, 'trainee-transition');
    await page.getByRole('button', { name: 'Change my account' }).click();
    await page.waitForURL('**/teacher/productivity');
    await page.goto(base + '/teacher/documents');
    await page.getByText('Observation one').waitFor();
    await page.goto(base + '/teacher/marking');
    await page.waitForURL(u => u.pathname !== '/teacher/marking');
    console.log('trainee: register, document, closed areas, transition, document kept');

    const u = await db.user.findFirst({ where: { name: 'Senior Social · Humanities' } }), learner = await as(u);
    await learner.goto(base + '/student/my-assignments');
    // Nothing recorded yet: both forms stay open and a school learner cannot choose.
    await learner.getByText('Your school has not recorded your mathematics subject yet.').waitFor();
    await learner.getByRole('button', { name: 'Open Essential Mathematics' }).waitFor();
    assert.equal(await learner.getByRole('button', { name: 'Essential Mathematics', exact: true }).count(), 0);
    await shot(learner, 'learner-mathematics');
    const home = await db.school.upsert({ where: { code: 'INDEPENDENT' }, create: { code: 'INDEPENDENT', name: 'Independent Students' }, update: {} });
    const solo = await db.user.create({ data: { name: 'Independent Senior', role: 'STUDENT', schoolId: home.id, grade: 'Grade 10', elective_subjects: ['Biology', 'Geography', 'Physics'], studentProfile: { create: { grade: 'Grade 10', pathway: 'STEM' } } } });
    const own = await as(solo);
    await own.goto(base + '/student/my-assignments');
    await own.getByRole('button', { name: 'Essential Mathematics', exact: true }).click();
    await own.locator('button[aria-pressed=true]', { hasText: 'Essential Mathematics' }).waitFor();
    await shot(own, 'independent-mathematics');
    assert.equal((await db.seniorMathematicsSelection.findUnique({ where: { student_id: solo.id } })).selection, 'ESSENTIAL_MATHEMATICS');
    const admin = await db.user.findFirst({ where: { role: 'SCHOOL_ADMIN', schoolId: u.schoolId } }) ?? await db.user.create({ data: { name: 'Test Admin', role: 'SCHOOL_ADMIN', schoolId: u.schoolId, email: `admin-${Date.now()}@example.test` } });
    const school = await as(admin);
    await school.goto(base + '/school-admin/mathematics');
    await school.getByLabel('Search name or admission number').fill('Humanities');
    await school.getByLabel(`Select ${u.name}`).check();
    await school.getByRole('button', { name: 'Set mathematics for 1 selected' }).click();
    await school.getByLabel('Mathematics subject').selectOption('CORE_MATHEMATICS');
    await school.getByLabel('Reason').fill('Confirmed against school allocation');
    await school.getByRole('button', { name: 'Save' }).click();
    await school.getByRole('cell', { name: 'Confirmed', exact: true }).waitFor();
    await shot(school, 'school-mathematics');
    await learner.reload();
    await learner.getByText('Core Mathematics · set by your school').waitFor();
    // Marked Essential work stays with the learner; other Essential content closes.
    await learner.getByRole('button', { name: 'Open Essential Mathematics' }).waitFor();
    const token = jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role }, { expiresIn: '1h' });
    const labs = await (await fetch(process.env.API_URL + '/api/v1/labs', { headers: { authorization: `Bearer ${token}` } })).json();
    assert.deepEqual([...new Set(labs.map(l => l.subject).filter(x => /mathematics/i.test(x)))].sort(), ['Core Mathematics', 'Mathematics']);
    console.log('mathematics: both forms until recorded, independent choice, school bulk record');
  } finally { await browser.close(); server.close(); await db.$disconnect(); }
})().catch(e => { console.error(e); process.exit(1); });
