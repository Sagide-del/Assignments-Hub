// Chosen learners, coverage, the trainee coach, school dates and the review tools, on a real local API.
// DIST  API_URL (context, generation and publishing switched on, with no AI key)  JWT_SECRET
// DATABASE_URL (a compat_ copy of a registry where Grade 8 Integrated Science and DTE Microteaching are approved)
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
  const browser = await chromium.launch({ args: ['--no-sandbox'] }), tag = randomUUID().slice(0, 6), subject = 'Integrated Science', year = new Date().getFullYear();
  const token = (u) => jwt.sign({ sub: u.id, schoolId: u.schoolId, role: u.role }, { expiresIn: '1h' });
  const call = async (u, url) => { const r = await fetch(`${process.env.API_URL}/api/v1/${url}`, { headers: { Authorization: `Bearer ${token(u)}` } }); return { status: r.status, body: await r.json().catch(() => null) }; };
  const errors = [];
  const as = async (u, width = 1280) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(([user, accessToken]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user }, version: 0 })),
      [{ id: u.id, schoolId: u.schoolId, role: u.role, name: u.name, grade: u.grade, isIndependentTeacher: u.isIndependentTeacher, isActive: true }, token(u)]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(12_000);
    page.on('pageerror', (e) => errors.push(e.message));
    return page;
  };
  const shot = (page, name) => process.env.SCREENSHOT_DIR && page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/${name}.png`, fullPage: true });
  const noScroll = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways page scroll');
  try {
    const school = await db.school.create({ data: { name: 'Activation School', code: `AC${tag}`, subscriptionStatus: 'ACTIVE' } });
    await db.curriculumTaxonomy.upsert({ where: { id: 'activation-g8-science' }, create: { id: 'activation-g8-science', level: 'Junior', grade: 8, subject, topics: [] }, update: {} });
    const learner = (name) => db.user.create({ data: { name: `${name} ${tag}`, role: 'STUDENT', schoolId: school.id, grade: 'Grade 8', admissionNumber: `${name}${tag}`, studentProfile: { create: { grade: 'Grade 8', stream: 'East' } } } });
    const weak = await learner('Weak'), strong = await learner('Strong');
    const person = (name, role, extra = {}) => db.user.create({ data: { name, role, schoolId: school.id, email: `${name}${tag}@example.test`.toLowerCase(), ...extra } });
    const teacher = await person('Teacher', 'TEACHER'), head = await person('Head', 'SCHOOL_ADMIN'), admin = await person('Admin', 'PLATFORM_ADMIN');
    const trainee = await person('Trainee', 'TEACHER_TRAINEE', { traineeProfile: { create: { phone: '0711111111', learning_areas: ['Microteaching'] } } });
    const stream = await db.stream.create({ data: { school_id: school.id, grade: 'Grade 8', name: 'East' } });
    await db.teacherAssignment.create({ data: { teacher_id: teacher.id, school_id: school.id, stream_id: stream.id, subject } });
    const open = (await call(teacher, `workspace/curriculum/subject?level=G8&subject=${encodeURIComponent(subject)}`)).body.sub_strands[0];
    assert.ok(open, 'the copy needs approved Grade 8 Integrated Science outcomes');
    // Marked work whose questions name an outcome: one learner is weak, the other strong.
    const row = await db.curriculumResourceProvenance.findFirst({ where: { kind: 'assignment_question' } });
    const work = await db.assignment.create({ data: { title: `Marked ${tag}`, subject, grade: 'Grade 8', targetStream: 'East', schoolId: school.id, createdById: teacher.id, isPublished: true, questions: { create: Array.from({ length: 6 }, (_, i) => ({ questionText: `Fixture ${i}`, questionType: 'ESSAY', points: 1, order: i })) } }, include: { questions: true } });
    const version = (await db.curriculumReview.findFirstOrThrow({ where: { candidate_id: open.ids[0], status: 'APPROVED' } })).version;
    const candidate = await db.curriculumImportCandidate.findFirstOrThrow({ where: { id: open.ids[0] } });
    for (const q of work.questions) await db.curriculumResourceProvenance.create({ data: { kind: 'assignment_question', resource_id: String(q.id), level: 'G8', subject, created_by: teacher.id, provenance: { ...(row?.provenance ?? {}), level: 'G8', subject, outcomes: [{ id: candidate.id, fingerprint: candidate.fingerprint, version, strand: open.strand, sub_strand: open.sub_strand }], sources: [] } } });
    for (const [who, right] of [[weak, 1], [strong, 6]]) await db.submission.create({ data: { assignmentId: work.id, studentId: who.id, status: 'GRADED', resultsReleasedAt: new Date(), answers: { create: work.questions.map((q, i) => ({ questionId: q.id, studentAnswer: 'x', pointsAwarded: i < right ? 1 : 0 })) } } });

    // Class results lead to work for the learners who need it, and nobody else sees it.
    let page = await as(teacher);
    await page.goto(base + '/teacher/curriculum');
    await page.getByLabel(`Extra support for ${open.sub_strand}`).click();
    await page.getByText(`Weak ${tag}, East: 17%`).waitFor();
    assert.equal(await page.getByText(`Strong ${tag}`).count(), 0);
    await shot(page, 'extra-support');
    await page.getByRole('link', { name: 'Set work for these 1 learner' }).click();
    await page.getByRole('radio', { name: 'Only learners I choose' }).waitFor();
    assert.ok(await page.getByRole('checkbox', { name: new RegExp(`Weak ${tag}`) }).isChecked());
    assert.equal(await page.getByLabel('Purpose (optional)').inputValue(), 'REMEDIAL');
    await shot(page, 'chosen-learners');
    await page.getByRole('button', { name: 'Continue to questions' }).click();
    await page.locator('[contenteditable=true]').first().fill('Describe the fixture pattern.');
    const kind = page.getByLabel(/question type/i).first();
    if (await kind.count()) await kind.selectOption('ESSAY').catch(() => {});
    await page.getByRole('button', { name: 'Review assignment' }).click();
    await page.getByRole('button', { name: /publish/i }).last().click();
    await page.waitForURL('**/teacher');
    const extra = await db.assignment.findFirstOrThrow({ where: { createdById: teacher.id, id: { not: work.id } }, include: { recipients: true, setting: true } });
    assert.deepEqual([extra.recipients.map((r) => r.student_id), extra.setting.individual, extra.setting.purpose], [[weak.id], true, 'REMEDIAL']);
    await page.getByText('1 chosen learner').waitFor();
    assert.ok((await call(weak, 'assignments')).body.some((a) => a.id === extra.id));
    assert.ok(!(await call(strong, 'assignments')).body.some((a) => a.id === extra.id));
    console.log('teacher: class results, extra support, chosen learners only');

    // A lesson counts as taught once it is recorded.
    page = await as(teacher);
    await page.goto(base + '/teacher/productivity');
    await page.getByRole('button', { name: 'Work records' }).click();
    const coverage = page.getByRole('region', { name: 'Curriculum coverage' }), taught = coverage.locator('dl > div', { hasText: /^Taught/ }).locator('dd');
    assert.equal(await taught.innerText(), '0');
    await page.getByRole('button', { name: 'Add entry' }).click();
    await page.getByLabel('Entry 1 topic').fill('Fixture lesson');
    await page.getByLabel('Entry 1 learning outcomes').click();
    const part = (name) => page.locator('table').getByRole('combobox', { name, exact: true });
    await part('Strand').selectOption({ index: 1 });
    await part('Sub-strand').locator('option', { hasText: open.sub_strand }).waitFor({ state: 'attached' });
    await part('Sub-strand').selectOption({ index: 1 });
    await page.locator('table').getByLabel(open.outcomes[0]).first().selectOption('TAUGHT');
    await page.getByRole('button', { name: 'Save records' }).click();
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Curriculum coverage"] dl > div')].some((d) => /^Taught\s*1$/.test(d.innerText.trim())));
    await coverage.getByText(/Consider teaching this again/).count();
    await shot(page, 'coverage');
    const phone = await as(teacher, 390);
    await phone.goto(base + '/teacher/productivity');
    await phone.getByLabel('Workspace tool').selectOption('records');
    await phone.getByRole('region', { name: 'Curriculum coverage' }).waitFor();
    await noScroll(phone);
    await shot(phone, 'coverage-phone');
    console.log('teacher: records of work and coverage');

    // The school's own dates reach its people.
    page = await as(head);
    await page.goto(base + '/school-admin/calendar');
    await page.getByLabel('Name').fill(`Mid-term tests ${tag}`);
    await page.getByLabel('Kind').selectOption('EXAM');
    await page.getByLabel('First day').fill(`${year + 1}-10-05`);
    await page.getByLabel('Last day').fill(`${year + 1}-10-09`);
    await page.getByRole('button', { name: 'Add dates' }).click();
    await page.getByText('your dates').waitFor();
    await shot(page, 'school-calendar');
    page = await as(weak, 390);
    await page.goto(base + '/student');
    await page.getByRole('region', { name: 'Coming up' }).getByText(`Mid-term tests ${tag}`).waitFor();
    await noScroll(page);
    await shot(page, 'learner-coming-up');
    console.log('school calendar: own dates shown to its learners');

    page = await as(trainee, 390);
    await page.goto(base + '/trainee?section=coach');
    const topics = page.getByRole('region', { name: 'My topics' }), topic = await topics.locator('summary').nth(3).innerText();
    await page.getByLabel(`How sure you are about ${topic}`).selectOption('HELP');
    await page.getByRole('region', { name: 'Work on next' }).locator('li').first().getByText(topic).waitFor();
    await page.getByRole('form', { name: 'Ask the coach' }).waitFor();
    await noScroll(page);
    await shot(page, 'trainee-coach');
    assert.equal((await call(teacher, 'trainee/coach')).status, 403);
    console.log('trainee coach: private ratings order the topics');

    // Review tools for the platform team.
    const doc = (title, body) => db.personalResource.create({ data: { owner_id: admin.id, type_code: 'LEARNER_NOTES', title: `${title} ${tag}`, body, level: 'G8', subject, strand: open.strand, difficulty: 'MIXED', review_status: 'DRAFT', content_hash: randomUUID() } });
    const spec = load('./dist/src/curriculum-registry/document-writer.service.js').DOCUMENTS.LEARNER_NOTES.headings;
    const body = (extra) => spec.map((h) => `## ${h}\n\n${open.outcomes.join('. ')}. ${extra}`).join('\n\n');
    const fine = await doc('Sound notes', body('')), wrong = await doc('Wrong notes', body('Remember that 2 + 2 = 5.'));
    for (const d of [fine, wrong]) await db.curriculumResourceProvenance.create({ data: { kind: 'document', resource_id: d.id, level: 'G8', subject, created_by: admin.id, provenance: { level: 'G8', subject, curriculum_version: 'fixture', resource_type: 'LEARNER_NOTES', intended_profile: 'LS', outcomes: [{ id: candidate.id, fingerprint: candidate.fingerprint, version, strand: open.strand, sub_strand: open.sub_strand }], sources: [], destination: { component: 'learner.resources', lab: null, tool: null } } } });
    page = await as(admin);
    await page.goto(base + '/platform/curriculum-registry');
    await page.getByRole('button', { name: 'Review together' }).click();
    await page.getByLabel('Level').selectOption('G8');
    await page.getByLabel('Subject').selectOption({ label: subject });
    await page.getByRole('region', { name: 'Review summary' }).getByText(/After approval these can be prepared/).waitFor();
    await shot(page, 'review-summary');
    if (!(await page.getByRole('button', { name: 'Generate content', exact: true }).isVisible())) await page.getByText('More', { exact: true }).click();
    await page.getByRole('button', { name: 'Generate content', exact: true }).click();
    await page.getByText('First pilot').click();
    await page.getByText(/41 of 41 resources can be written now/).waitFor();
    await shot(page, 'pilot');
    await page.getByRole('button', { name: /Prepare Integrated Science, 10 structured questions/ }).click();
    assert.equal(await page.getByLabel('Question format').inputValue(), 'STRUCTURED');
    await page.getByRole('button', { name: 'Check this request' }).click();
    await page.getByText(/10 resource\(s\)/).waitFor();
    if (!(await page.getByRole('button', { name: 'Content repository', exact: true }).isVisible())) await page.getByText('More', { exact: true }).click();
    await page.getByRole('button', { name: 'Content repository', exact: true }).click();
    await page.getByLabel(`Choose Sound notes ${tag}`).check();
    await page.getByLabel(`Choose Wrong notes ${tag}`).check();
    await page.getByRole('button', { name: 'Approve 2 I have read' }).click();
    await page.getByText(/1 approved\. 1 kept for you to open/).waitFor();
    await page.getByRole('button', { name: `Open Wrong notes ${tag}` }).click();
    await page.getByText(/Must fix: This is not correct: 2 \+ 2 = 5/).waitFor();
    await page.getByText('Preview as the customer sees it').click();
    await page.getByText('Ask for a new version').waitFor();
    await shot(page, 'document-review');
    assert.deepEqual((await Promise.all([fine, wrong].map((d) => db.personalResource.findUnique({ where: { id: d.id } })))).map((d) => d.review_status), ['APPROVED', 'DRAFT']);
    await db.questionBank.create({ data: { questionText: `Fixture ${tag}: work out 3 + 4`, questionType: 'MULTIPLE_CHOICE', options: ['7', '8', '9', '10'], correctAnswer: '7', explanation: '3 + 4 = 8', points: 1, subject, grade: 'Grade 8', topic: `Topic ${tag}`, status: 'GENERATED', isGlobal: true, createdById: admin.id } });
    await page.goto(base + '/platform/question-bank?view=questions');
    await page.getByRole('button', { name: 'Check this page' }).click();
    await page.getByText(/must be fixed/).waitFor();
    await page.getByText(/This is not correct: 3 \+ 4 = 8/).first().waitFor();
    await shot(page, 'question-checks');
    assert.equal(await db.aiGenerationCost.count({ where: { user_id: { in: [admin.id, trainee.id, teacher.id] } } }).catch(() => 0), 0, 'no AI request was made');
    assert.deepEqual(errors, []);
    console.log('platform: review summary, pilot, batch approval with a fault kept back, preview, question checks');
    console.log('PASS workspace activation');
  } catch (e) { for (const c of browser.contexts()) for (const p of c.pages()) await shot(p, 'failed').catch?.(() => {}); throw e; } finally { await browser.close(); server.close(); await db.$disconnect(); }
})().catch((e) => { console.error(e); process.exit(1); });
