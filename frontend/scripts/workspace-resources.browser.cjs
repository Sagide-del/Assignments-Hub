// Where reviewed resources appear for each of the five customer profiles, on a real local API.
// DIST  API_URL (started with CURRICULUM_PUBLISHING_ENABLED=true)  DATABASE_URL (a compat_ copy)  JWT_SECRET
const { chromium } = require('playwright');
const { createRequire } = require('module');
const { randomUUID } = require('crypto');
const assert = require('node:assert/strict'), path = require('path');
const { serve } = require('./local-app.cjs');
const load = createRequire(path.resolve(__dirname, '../../backend/package.json'));
if (!/@(127\.0\.0\.1|localhost)[:/].*\/compat_/.test(process.env.DATABASE_URL || '')) throw Error('Use a local compat_ database.');
(async () => {
  const db = new (load('@prisma/client').PrismaClient)(), jwt = new (load('@nestjs/jwt').JwtService)({ secret: process.env.JWT_SECRET });
  const server = await serve(path.resolve(process.env.DIST), process.env.API_URL), base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), tag = randomUUID().slice(0, 6), subject = 'Music and Dance';
  const token = (u) => jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role }, { expiresIn: '1h' });
  const call = async (u, url, init = {}) => { const r = await fetch(`${process.env.API_URL.replace(/\/api\/v1\/?$/, '')}/api/v1/${url}`, { ...init, headers: { Authorization: `Bearer ${token(u)}`, 'Content-Type': 'application/json' } }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const as = async (u, width = 1280) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(([user, accessToken]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user }, version: 0 })), [{ id: u.id, schoolId: u.schoolId, role: u.role, name: u.name, email: u.email, admissionNumber: u.admissionNumber, grade: u.grade, isIndependentTeacher: u.isIndependentTeacher, isIndependentTrial: false }, token(u)]);
    return ctx.newPage();
  };
  const shot = (page, name) => process.env.SCREENSHOT_DIR && page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png`, fullPage: true });
  const noScroll = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways page scroll');
  try {
    await db.personalResource.deleteMany({ where: { owner: { name: 'Fixture Owner' } } }); // an earlier run on this copy
    const month = 30 * 86_400_000, soon = new Date(Date.now() + month);
    const school = await db.school.create({ data: { name: 'Resource School', code: `RS${tag}`, subscriptionStatus: 'ACTIVE' } });
    const other = await db.school.create({ data: { name: 'Other School', code: `OS${tag}`, subscriptionStatus: 'ACTIVE' } });
    const home = await db.school.upsert({ where: { code: 'INDEPENDENT' }, create: { code: 'INDEPENDENT', name: 'Independent Students' }, update: {} });
    const personal = () => db.school.create({ data: { name: 'Personal teaching workspace', code: `TCHR-${randomUUID()}` } });
    const learner = (name, schoolId, grade = 'Grade 10') => db.user.create({ data: { name, role: 'STUDENT', schoolId, grade, admissionNumber: `${name}${tag}`, elective_subjects: grade === 'Grade 10' ? [subject, 'Fine Arts', 'Geography'] : [], studentProfile: { create: { grade, stream: 'East', ...(grade === 'Grade 10' ? { pathway: 'Arts & Sports Science' } : {}) } } } });
    const LS = await learner('LS', school.id), LI = await learner('LI', home.id), junior = await learner('JR', school.id, 'Grade 8');
    // Music Studio opens for the music track, as in the learner's own pathway choice.
    const track = await db.studentPathwaySelection.findFirstOrThrow({ where: { isActive: true, student: { name: 'Senior Arts · Music' } } });
    for (const u of [LS, LI]) await db.studentPathwaySelection.create({ data: { schoolId: u.schoolId, studentId: u.id, trackId: track.trackId, isActive: true } });
    const TS = await db.user.create({ data: { name: 'TS', role: 'TEACHER', schoolId: school.id, email: `ts${tag}@example.test` } });
    const stream = await db.stream.create({ data: { school_id: school.id, grade: 'Grade 10', name: 'East' } });
    await db.teacherAssignment.create({ data: { teacher_id: TS.id, school_id: school.id, stream_id: stream.id, subject } });
    const TI = await db.user.create({ data: { name: 'TI', role: 'TEACHER', isIndependentTeacher: true, schoolId: (await personal()).id, email: `ti${tag}@example.test`, independentTeacherProfile: { create: { email: `ti${tag}@example.test`, phone: `07${String(Date.now()).slice(-8)}`, teaching_subjects: [{ id: randomUUID(), grade: 10, subject }] } } } });
    const DT = await db.user.create({ data: { name: 'DT', role: 'TEACHER_TRAINEE', schoolId: (await personal()).id, email: `dt${tag}@example.test`, traineeProfile: { create: { phone: '0711111111' } } } });
    const admin = await db.user.create({ data: { name: 'Fixture Owner', role: 'PLATFORM_ADMIN', schoolId: school.id, email: `pa${tag}@example.test` } });

    const doc = async (title, type_code, publications, extra = {}) => db.personalResource.create({ data: {
      owner_id: admin.id, type_code, title: `${title} ${tag}`, body: `## Aim\n\nKeep a steady beat.\n\n## Steps\n\nTap four beats and record them.\n\n## Answer key\n\nHidden answer ${tag}.`,
      level: 'G10', subject, strand: 'Rhythm', difficulty: 'MIXED', review_status: 'APPROVED', content_hash: randomUUID(), ...extra,
      publications: { create: publications.map((p) => ({ requires_subscription: false, publish_at: new Date(Date.now() - 1000), expires_at: soon, created_by: admin.id, ...p })) } } });
    const lab = await doc('Beat practical', 'LABORATORY_ACTIVITY', [{ profile: 'LS', component: 'learner.labs', lab: 'music', tool: 'music.beat-maker' }, { profile: 'LI', component: 'learner.labs', lab: 'music' }, { profile: 'TS', component: 'teacher.practicals', lab: 'music' }]);
    await doc('Rhythm revision', 'REVISION_LOOPS', [{ profile: 'LS', component: 'learner.assignments' }, { profile: 'LI', component: 'learner.assignments' }]);
    await doc('Paid notes', 'TEACHING_NOTES', [{ profile: 'TI', component: 'teacher.resources', requires_subscription: true }]);
    await doc('Free notes', 'TEACHING_NOTES', [{ profile: 'TI', component: 'teacher.resources' }, { profile: 'TS', component: 'teacher.resources' }]);
    await doc('Micro task', 'MICROTEACHING', [{ profile: 'DT', component: 'trainee.microteaching' }], { level: 'DTE', subject: 'Mathematics' });
    const foreign = await doc('Other school lab', 'LABORATORY_ACTIVITY', [{ profile: 'LS', school_id: other.id, component: 'learner.labs', lab: 'music' }]);
    const draft = await doc('Draft lab', 'LABORATORY_ACTIVITY', [], { review_status: 'DRAFT' });
    const late = await doc('Future lab', 'LABORATORY_ACTIVITY', [{ profile: 'LS', component: 'learner.labs', lab: 'music', publish_at: soon, expires_at: null }]);
    await db.academicPeriod.create({ data: { name: `Fixture holiday ${tag}`, kind: 'HOLIDAY', starts_on: new Date('2091-04-03'), ends_on: new Date('2091-04-25'), created_by: admin.id } });

    // School learner: the activity is inside Music Studio, and the dashboard points to it.
    let page = await as(LS, 390);
    await page.goto(base + '/student');
    const advice = page.getByRole('region', { name: 'Recommended for you' });
    await advice.getByText(`Beat practical ${tag}`).click();
    await page.waitForURL('**/student/labs/music');
    await page.getByRole('button', { name: `Read Beat practical ${tag}` }).click();
    await page.getByLabel('What I did and found').fill('I kept a steady beat.');
    await page.getByRole('button', { name: 'Mark as done' }).click();
    await page.getByText('Done', { exact: true }).waitFor();
    await noScroll(page);
    await shot(page, 'learner-music-studio');
    for (const hidden of ['Other school lab', 'Draft lab', 'Future lab']) assert.equal(await page.getByText(`${hidden} ${tag}`).count(), 0, hidden);
    assert.equal((await db.personalResourceProgress.findFirstOrThrow({ where: { resource_id: lab.id, user_id: LS.id } })).evidence, 'I kept a steady beat.');
    for (const id of [foreign.id, draft.id, late.id]) assert.equal((await call(LS, `workspace/library/${id}`)).status, 404);
    assert.deepEqual((await call(junior, 'workspace/library')).body, [], 'another grade sees none of it');
    await page.goto(base + '/student/my-assignments');
    await page.getByRole('region', { name: 'Practice and revision' }).getByText(`Rhythm revision ${tag}`).waitFor();
    console.log('school learner: dashboard, Music Studio, evidence, My Assignments, nothing unpublished');

    page = await as(LI);
    await page.goto(base + '/student/labs/music');
    await page.getByRole('region', { name: 'Lab activities' }).getByText(`Beat practical ${tag}`).waitFor();
    assert.equal((await call(LI, 'workspace/library')).body.find((d) => d.id === lab.id).progress, null, 'progress is personal');
    console.log('independent learner: Music Studio');

    // School teacher: finds the activity under Curriculum and assigns it to a class.
    page = await as(TS);
    await page.goto(base + '/teacher');
    await page.getByRole('link', { name: 'Curriculum', exact: true }).first().click();
    await page.getByText('The outcomes for this subject are not confirmed yet').waitFor();
    await page.getByText(`Free notes ${tag}`).waitFor();
    await shot(page, 'teacher-curriculum');
    await page.getByRole('link', { name: `Assign Beat practical ${tag}` }).click();
    await page.getByPlaceholder('e.g. Volume of Solids').waitFor();
    await page.waitForFunction((t) => document.querySelector('input[placeholder="e.g. Volume of Solids"]').value === t, `Beat practical ${tag}`);
    assert.equal(await page.getByLabel('Purpose (optional)').inputValue(), 'PRACTICAL');
    await page.getByLabel('Purpose (optional)').selectOption('HOLIDAY');
    await page.getByLabel('Holiday (optional)').selectOption({ label: `Fixture holiday ${tag}, to 2091-04-25` });
    await page.getByLabel('My classes').selectOption({ index: 1 });
    await shot(page, 'teacher-assign');
    await page.getByRole('button', { name: 'Continue to questions' }).click();
    const drafting = page.getByRole('region', { name: 'Draft questions' });
    await drafting.getByText(/not switched on yet/).waitFor();
    assert.ok(await drafting.getByRole('button', { name: 'Draft questions' }).isDisabled(), 'the menus stay, but nothing can be drafted while AI is off');
    await page.getByRole('button', { name: 'Review assignment' }).click();
    await page.getByRole('button', { name: /publish/i }).last().click();
    await page.waitForURL('**/teacher');
    const made = await db.assignment.findFirstOrThrow({ where: { createdById: TS.id }, include: { questions: true } });
    assert.ok(!made.questions[0].contentHtml.includes('Hidden answer'), 'the answer key is not given to learners');
    assert.equal(made.dueDate.toISOString(), '2091-04-25T20:59:59.000Z');
    const setting = await db.assignmentSetting.findUniqueOrThrow({ where: { assignment_id: made.id } });
    assert.deepEqual([setting.purpose, setting.resource_id], ['HOLIDAY', lab.id]);
    page = await as(LS);
    await page.goto(base + '/student/my-assignments');
    const seen = (await call(LS, 'assignments')).body.find((a) => a.id === made.id);
    assert.deepEqual([seen.purpose, seen.periodName], ['HOLIDAY', `Fixture holiday ${tag}`]);
    assert.ok(!(await call(LI, 'assignments')).body.some((a) => a.id === made.id), 'a school assignment stays in its school');
    console.log('school teacher: curriculum, assign a published activity as holiday work, learner receives it');

    page = await as(TI, 390);
    await page.goto(base + '/teacher/curriculum');
    await page.getByText(`Free notes ${tag}`).waitFor();
    assert.equal(await page.getByText(`Paid notes ${tag}`).count(), 0, 'subscribers only');
    assert.equal(await page.getByRole('region', { name: 'How your classes are doing' }).count(), 0);
    await noScroll(page);
    await shot(page, 'independent-teacher-curriculum');
    assert.equal((await call(TI, 'teacher/outcomes')).status, 403, 'no learner records');
    assert.equal((await call(TI, 'teacher/students')).status, 403);
    console.log('independent teacher: curriculum, subscription kept, no learner records');

    page = await as(DT, 390);
    await page.goto(base + '/trainee');
    await page.getByRole('button', { name: 'Teaching practice' }).click();
    await page.getByRole('region', { name: 'Microteaching' }).getByText(`Micro task ${tag}`).waitFor();
    await shot(page, 'trainee-practice');
    await page.getByRole('button', { name: 'My learning areas' }).click();
    await page.getByLabel('Grade 4').check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Saved.').waitFor();
    assert.deepEqual((await db.teacherTraineeProfile.findUniqueOrThrow({ where: { user_id: DT.id } })).practice_levels, ['G4']);
    await page.goto(base + '/trainee/curriculum');
    await page.getByRole('heading', { name: 'Curriculum' }).waitFor();
    await noScroll(page);
    for (const closed of ['teacher/outcomes', 'teacher/classes', 'platform/library-documents', 'platform/curriculum-testing/status']) assert.equal((await call(DT, closed)).status, 403, closed);
    assert.equal((await call(DT, `workspace/library/${lab.id}`)).status, 404);
    console.log('trainee: teaching practice, choices, curriculum, no school or platform access');

    const test = await call(admin, `platform/curriculum-testing/preview?level=G10&subject=Biology&resourceType=LESSON_PLANS`);
    assert.equal(test.status, 403, 'testing with unconfirmed curriculum is off by default');
    console.log('PASS workspace resources');
  } finally { await browser.close(); server.close(); await db.$disconnect(); }
})().catch((e) => { console.error(e); process.exit(1); });
