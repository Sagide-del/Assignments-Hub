const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4197';
const fp = 'a'.repeat(64);
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], ...(process.env.AUTH_CHROMIUM_EXECUTABLE ? { executablePath: process.env.AUTH_CHROMIUM_EXECUTABLE } : {}) });
  try {
    const open = async (role, viewport) => {
      const ctx = await browser.newContext({ viewport });
      const user = { id: 1, schoolId: 1, name: 'Owner', role };
      const state = { calls: [], edition: { fingerprint: fp, id: 'e1', title: 'Sample Core Mathematics', pages: 10, source_state: 'KICD_PREVIEW', preview_url: 'javascript:alert(1)', listings: [], status: 'PENDING', version: 0, details: {}, reason: null }, events: [], conflict: true };
      await ctx.addInitScript(u => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: 'fixture', refreshToken: 'fixture', accessTokenExpiresAt: Date.now() + 3600000, user: u }, version: 0 })), user);
      await ctx.route('**/api/v1/**', async route => {
        const url = new URL(route.request().url()), path = url.pathname.replace('/api/v1', '');
        const list = items => ({ page: 1, pageSize: 50, total: items.length, items });
        let status = 200, value = {};
        if (path === '/auth/me') value = user;
        if (path.startsWith('/platform/curriculum/')) state.calls.push(path + url.search);
        const name = path.replace('/platform/curriculum/', '');
        if (name === 'coverage') value = [{ fingerprint: fp, level: 'G10', stage: 'Senior', courses: 2, with_source: 1, approved: 0 }];
        if (name === 'subjects') value = [{ fingerprint: fp, id: 'core', label: 'Core Mathematics' }, { fingerprint: fp, id: 'ess', label: 'Essential Mathematics' }];
        if (name === 'courses') value = list(['Core Mathematics', 'Essential Mathematics'].map((subject, i) => ({ fingerprint: fp, id: `c${i}`, level: 'G10', subject, sources: [], candidates: 0, status: 'PENDING', version: 0, details: {}, reason: null })));
        if (name === 'editions') value = list([state.edition]);
        if (name === 'candidates') value = list([]);
        if (path === '/platform/ai-costs') value = { prices: { input: 1.32, output: 3.96, confirmed: false }, rows: [{ purpose: 'CURRICULUM_BATCH', component: 'learner.labs', model: 'm', requests: 3, failed: 1, retries: 1, input_tokens: 3000, output_tokens: 1500, resources: 2, estimated_usd: 0.1, actual_usd: 0.01, retry_usd: 0.005, unsettled_usd: 0.03 }] };
        if (path === '/platform/curriculum-testing/status') value = [{ level: 'G10', subject: 'Biology', status: 'PROVISIONAL', outcomes: 12 }];
        if (name === 'coverage/subjects') value = list([url.searchParams.get('area') === 'school' ? { fingerprint: fp, id: 'c0', level: 'G10', subject: 'Core Mathematics', status: 'PENDING', sources: 0, candidates: 4, approved: 1, rejected: 1, unverified: 2 } : { fingerprint: fp, id: 'd0', level: 'DTE', subject: 'Child Development', status: 'PENDING', sources: 1, candidates: 0, approved: 0, rejected: 0, unverified: 0 }]);
        if (name === 'resource-types') value = [{ code: 'MARKING_GUIDE', label: 'Marking guide', category: 'TEACHER', teacher_only: true, status: 'ACTIVE', profiles: ['TS', 'TI'], courses: 2, ready: 0 }];
        if (name === 'import-runs') value = list([{ id: 'r1', fingerprint: fp, counts: { courses: 280, page_chunks: 18710 }, ran_at: '2026-12-23T00:00:00Z', validation: { result: 'DIFFERENT', differences: ['courses: 279 instead of 280'] } }]);
        if (name === 'feature-links') { if (route.request().method() === 'DELETE') state.removed = true; value = list(state.removed ? [] : [{ id: 5, target: 'lab', target_id: 'l1', title: 'Pure Sciences lab', outcome: 'Measure mass', active: true, created_by: 'Owner', alignment: state.judged?.alignment ?? 'REQUIRES_REVIEW', note: state.judged?.note ?? null }]); }
        if (name === 'completeness') value = list([{ fingerprint: fp, id: 'c0', level: 'G10', subject: 'Core Mathematics', state: 'HINTS_ONLY', sources: 1, hints: 84, entered: 0, usable: 0, guided: 0 }]);
        if (name === 'capabilities') value = [{ key: 'music.dance', area: 'Music Studio', label: 'Dance activities', does: 'Dance technique.', status: 'PLANNED', alignment: 'UNMAPPED', outcomes: 0 }];
        if (path === '/mathematics/bulk') { state.bulk = route.request().postDataJSON(); value = { updated: [], skipped: [{ student_id: 9, reason: 'This record changed.' }] }; }
        if (name === 'feature-links/5' && route.request().method() === 'PATCH') { state.judged = route.request().postDataJSON(); value = {}; }
        else if (name === 'feature-links/5') { state.removed = true; value = { removed: true }; }
        if (path === '/mathematics/reconciliation') value = { ...list([{ student_id: 9, name: 'Learner Nine', admission_number: 'A9', school: 'Test School', grade: 'Grade 10', pathway: 'STEM', selection: 'PENDING_SELECTION', version: 0, issue: 'UNRESOLVED' }]), summary: [{ selection: 'PENDING_SELECTION', issue: 'UNRESOLVED', learners: 1 }], assignments: [{ form: 'UNSPECIFIED', assignments: 3 }] };
        if (path === '/mathematics/learners/9') { state.maths = route.request().postDataJSON(); value = {}; }
        if (path === '/academic/levels') value = { levels: [{ code: 'G10', label: 'Grade 10', stage: 'Senior school' }], pathways: [{ pathway: 'STEM', tracks: [{ id: 1, name: 'Pure Sciences' }] }] };
        if (path === '/academic/subjects') value = { level: 'G10', senior: true, combinations: [], subjects: [['Biology', true, false], ['History', false, true]].map(([subject, ready, awaiting]) => ({ subject, kind: 'ELECTIVE', placements: [{ pathway: subject === 'Biology' ? 'STEM' : 'Social Sciences', track: null }], ready, awaiting, official: true })) };
        if (path === '/academic/outline') value = { level: 'G10', subject: 'Biology', version: 'July 2025', versions: ['July 2025'], source: 'Biology design', approved: 1, awaiting: 1, sub_strands: [{ strand: 'S', sub_strand: 'Cells', guidance: { values: 'Respect' }, outcomes: [{ id: 'a', text: 'describe a cell', blocked: null }, { id: 'b', text: 'draw a cell', blocked: 'AWAITING_REVIEW' }] }] };
        if (name === 'gaps') value = list([{ fingerprint: fp, kind: 'COURSE_WITHOUT_SOURCE', id: 'c1', label: 'G10 Essential Mathematics' }]);
        if (name === 'issues') value = list([]);
        if (name === 'designs') value = [{ level: 'G10', subject: 'Biology', title: 'Biology', version: 'July 2025', publication: 'UNCONFIRMED', origin: 'TRANSCRIPTION', url: 'https://example.test/b', imported: !!state.imported }];
        if (name === 'designs/import') { state.imported = route.request().postDataJSON(); value = { imported: [{}], failed: [], remaining: 0 }; }
        if (path === '/platform/curriculum-batches') { if (route.request().method() === 'POST') { state.batch = route.request().postDataJSON(); value = { queued: ['j1'], reused: 0, skipped: [] }; } else value = state.batch ? [{ id: 'j1', status: 'COMPLETED', input: state.batch, result: { count: 10 }, error: null, createdAt: '2026-12-24T00:00:00Z' }] : []; }
        if (path === '/platform/curriculum-batches/preview') value = { enabled: true, jobs: [{ strand: 'S', subStrand: 'Cells', outcomes: ['a'] }], skipped: [{ strand: 'S', subStrand: 'Tissues', missing: ['learningExperiences'] }], resources: 10, already_saved: 5, ai_requests: 1, estimate: { input_tokens: 2000, output_tokens: 3500, cost_usd: 0.02, budget_needed_usd: 0.05, prices: { input: 1.32, output: 3.96, confirmed: false } }, within_budget: route.request().postDataJSON().budget_usd >= 0.02 };
        const doc = { id: 'd1', title: 'Cells lesson plan', body: 'Body text', type_code: 'LESSON_PLANS', level: 'G10', subject: 'Biology', strand: 'S', difficulty: 'MIXED', review_status: state.docStatus ?? 'DRAFT', updated_at: state.docStatus ? '2026-12-24T00:00:02.000Z' : '2026-12-24T00:00:01.000Z', type: { label: 'Lesson plans', profiles: [{ profile: 'TS' }] }, _count: { publications: 0 }, publications: state.published ? [{ id: 3, profile: 'TS', school_id: null, requires_subscription: true, publish_at: '2027-01-04T00:00:00Z', expires_at: null, cycle_weeks: 4, cycle_week: 2, component: 'teacher.planner', lab: null }] : [], provenance: { curriculum_version: 'July 2025', outcomes: [{ id: 'a', strand: 'S', sub_strand: 'Cells' }], sources: [{ title: 'Biology design', url: 'https://example.test/b', pages: '6' }] } };
        if (path === '/platform/library-documents/places') value = { components: [{ key: 'teacher.planner', workspace: 'TEACHER', label: 'Teaching planner', types: ['LESSON_PLANS'] }, { key: 'learner.labs', workspace: 'LEARNER', label: 'STEM Labs', types: ['LABORATORY_ACTIVITY'] }], labs: [{ key: 'music', label: 'Music Studio', grades: [10, 12], subjects: [], tools: [{ key: 'music.beat-maker', label: 'Master Beat', available: true }, { key: 'music.dance', label: 'Dance activities', available: false }] }, { key: 'pure', label: 'Pure Sciences Lab', grades: [10, 12], subjects: [], tools: [] }] };
        if (path === '/platform/academic-calendar') { if (route.request().method() === 'POST') state.period = { id: 3, ...route.request().postDataJSON() }; value = state.period ? [state.period] : []; }
        if (path.startsWith('/platform/library-documents/schedule')) { state.schedule = [path.endsWith('preview'), route.request().postDataJSON()]; value = { enabled: true, publications: 1, left: [], skipped: [{ id: 'x', title: 'Old notes', reason: 'It is already published there in this time.' }], releases: [{ release: 1, publish_at: '2027-04-04T21:00:00Z', expires_at: null, items: [{ id: 'd1', title: 'Beat practical', subject: 'Music and Dance', level: 'G10', places: [{ profile: 'LS', component: 'learner.labs', lab: 'music' }] }] }], ...(path.endsWith('preview') ? {} : { series_id: 's1' }) }; }
        if (path === '/platform/library-documents') value = { ...list([doc]), pageSize: 25, publishing_enabled: true };
        if (path === '/platform/library-documents/d1') value = { ...doc, quality: [{ area: 'STRUCTURE', severity: 'CHECK', message: 'A fixture finding' }] };
        if (path === '/platform/library-documents/d1/review') { state.docStatus = route.request().postDataJSON().decision; value = doc; }
        if (path === '/platform/library-documents/d1/publications') { state.published = route.request().postDataJSON(); value = {}; }
        if (name === 'history') value = { events: state.events };
        if (name === 'review/batches') value = [{ course: 'g10-biology', level: 'G10', subject: 'Batch Biology', ready: 8, waiting: 12, excluded: { READ_ONCE: 3, DRAFT_SOURCE: 1 } }];
        if (name === 'review/sheet') value = [{ fingerprint: 'f', id: 'o1', status: 'PENDING', version: 0, details: {}, reason: null, page_no: 12, preview_url: 'https://example.test/source',
          source: { title: 'Source design', version: '2024', publication: 'UNCONFIRMED', first_page: 12, last_page: 14 }, warnings: ['Check against the source: a stray word'],
          full: { strand: '1.0 Numbers', subStrand: '1.1 Sheet part', outcome: 'read the sample outcome', learningExperiences: 'Discuss the sample.', assessmentRubric: 'Reads it well.' },
          extracted: { number: '1.1', strand: '1.0 Numbers', subStrand: '1.1 Sheet part', outcome: 'read the sample outcome', guidance: {}, firstPage: 12, lastPage: 14, problems: ['a stray word'] } }];
        if (name === 'review/brief') value = { course: 'G10-core', level: 'G10', subject: 'Core Mathematics', outcomes: 12, sub_strands: 4, approved: 0, ready: 8, assessment: 12, excluded: { NEEDS_CHECKING: 4 }, sources: [{ id: 'e1', title: 'Source design', version: '2024', publication: 'UNCONFIRMED', status: 'PENDING', rights: true, outcomes: 12 }], missing: [{ field: 'values', outcomes: 2 }], opens: [{ type: 'LEARNER_NOTES', label: 'Learner notes', sub_strands: 3, of: 4 }] };
        if (name === 'review/subject') {
          if (route.request().method() === 'POST') { state.together = route.request().postDataJSON(); value = { outcomes: 3, editions: 1, subjects: 1, left_out: {} }; }
          else {
            const strand = url.searchParams.get('strand'), sources = url.searchParams.get('sources');
            value = { ready: sources ? (strand ? 3 : 8) : 0, waiting: strand ? 5 : 12, excluded: sources ? { NEEDS_CHECKING: strand ? 2 : 4 } : { SOURCE_NOT_APPROVED: 12 }, editions: [{ name: 'e1', ready: 8, waiting: 12 }], strands: [{ name: '1.0 Numbers', ready: 3, waiting: 5 }, { name: '2.0 Shapes', ready: 5, waiting: 7 }] };
          }
        }
        if (name === 'review') {
          const body = route.request().postDataJSON();
          if (body.action === 'CONFIRM_RIGHTS') {
            state.rights = body;
            state.edition = { ...state.edition, version: 2, details: { rightsHolder: body.rightsHolder, rightsScope: body.rightsScope, rightsEvidence: body.reason } };
            value = { status: 'APPROVED', version: 2 };
          } else if (state.conflict) { state.conflict = false; status = 409; value = { message: 'Another administrator changed this record. Reload it before deciding.' }; }
          else {
            assert.deepEqual(body, { type: 'EDITION', fingerprint: fp, id: 'e1', action: 'APPROVE', expectedVersion: 0, reason: 'Written permission', rightsConfirmed: true });
            state.edition = { ...state.edition, status: 'APPROVED', version: 1 };
            state.events = [{ id: 1, action: 'APPROVE', from_status: 'PENDING', to_status: 'APPROVED', reason: body.reason, changes: {}, actor_name: 'Owner', created_at: '2026-12-23T00:00:00Z' }];
            value = { status: 'APPROVED', version: 1 };
          }
        }
        await route.fulfill({ status, json: value });
      });
      return { page: await ctx.newPage(), state };
    };
    for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
      const { page, state } = await open('PLATFORM_ADMIN', viewport);
      const button = name => page.getByRole('button', { name, exact: true });
      // Sections used less often are under More.
      const tab = async name => { if (!(await button(name).isVisible())) await page.getByText('More', { exact: true }).click(); await button(name).click(); };
      await page.goto(base + '/platform/tools');
      await page.getByRole('link', { name: 'Curriculum registry' }).click();
      await page.getByRole('cell', { name: 'G10 · Core Mathematics' }).waitFor();
      await tab('Teacher education');
      await page.getByRole('cell', { name: 'Child Development' }).waitFor();
      await tab('Resource types');
      await page.getByText('School teacher, Independent teacher', { exact: true }).waitFor();
      await tab('Mathematics');
      await button('Set mathematics for Learner Nine').click();
      await page.getByLabel('Reason').fill('School timetable');
      await button('Save').click();
      await page.getByRole('form').waitFor({ state: 'detached' });
      assert.deepEqual(state.maths, { selection: 'CORE_MATHEMATICS', expectedVersion: 0, reason: 'School timetable' });
      await page.getByLabel('Select Learner Nine').check();
      await button('Set mathematics for 1 selected').click();
      await page.getByLabel('Mathematics subject').selectOption('ESSENTIAL_MATHEMATICS');
      await page.getByLabel('Reason').fill('Class list');
      await button('Save').click();
      await page.getByText('Learner Nine: This record changed.').waitFor();
      assert.deepEqual(state.bulk, { selection: 'ESSENTIAL_MATHEMATICS', reason: 'Class list', learners: [{ student_id: 9, expectedVersion: 0 }] });
      await tab('Completeness');
      await page.getByRole('cell', { name: 'Extraction hints only' }).waitFor();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-completeness-${viewport.width}.png` });
      await tab('Components');
      await page.getByRole('cell', { name: 'Not built' }).waitFor();
      await tab('Linked content');
      await page.getByLabel('Alignment of Pure Sciences lab').selectOption('PARTIALLY_ALIGNED');
      assert.equal(await button('Save').isDisabled(), true, 'a judgement needs a basis');
      await page.getByLabel('Basis for Pure Sciences lab').fill('Covers measuring only');
      await button('Save').click();
      await page.getByRole('paragraph').filter({ hasText: 'Partly aligned' }).waitFor();
      assert.deepEqual(state.judged, { alignment: 'PARTIALLY_ALIGNED', note: 'Covers measuring only' });
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-links-${viewport.width}.png` });
      await button('Remove link to Pure Sciences lab').click();
      await page.getByText('No content is linked yet.').waitFor();
      await tab('Import designs');
      await button('Import next designs (1 waiting)').click();
      await page.getByText('1 imported, 0 left.').waitFor();
      assert.deepEqual(state.imported, { level: 'G10' });
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-designs-${viewport.width}.png`, fullPage: true });
      await tab('Generate content');
      await page.getByRole('option', { name: 'Biology', exact: true }).waitFor({ state: 'attached' });
      await page.getByRole('combobox', { name: 'Subject', exact: true }).selectOption('Biology');
      // One outcome is chosen by hand; the one still under review cannot be.
      await page.getByRole('combobox', { name: 'Strand', exact: true }).selectOption('S');
      await page.getByRole('combobox', { name: 'Sub-strand', exact: true }).selectOption('Cells');
      assert.equal(await page.getByLabel(/draw a cell/).isDisabled(), true);
      await page.getByText('Blocked: waiting for academic review').waitFor();
      await page.getByLabel(/describe a cell/).check();
      // Another pathway does not offer Biology, and choosing one clears everything below it.
      await page.getByLabel('Pathway').selectOption('STEM');
      assert.equal(await page.getByRole('combobox', { name: 'Strand', exact: true }).count(), 0);
      await page.getByLabel('Pathway').selectOption('');
      await page.getByRole('combobox', { name: 'Subject', exact: true }).selectOption('Biology');
      await button('Check this request').click();
      await page.getByText('1 job(s), 10 resource(s), 1 AI request(s). 5 already in the repository.').waitFor();
      await page.getByText(/About 5,500 tokens, \$0\.02/).waitFor();
      await page.getByLabel('Budget (US dollars)').fill('0.01');
      await button('Check this request').click();
      await page.getByText('This is above the budget.').waitFor();
      assert.equal(await button('Generate and save as draft').isDisabled(), true, 'a request above its budget cannot start');
      await page.getByLabel('Budget (US dollars)').fill('5');
      await button('Check this request').click();
      await page.getByText(/About 5,500 tokens/).waitFor();
      await page.getByText(/Skipped Tissues/).waitFor();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-generate-${viewport.width}.png`, fullPage: true });
      await button('Generate and save as draft').click();
      await page.getByText(/10 of 10 saved/).waitFor();
      assert.deepEqual(state.batch, { level: 'G10', subject: 'Biology', resourceType: 'PRACTICE_QUESTIONS', difficulty: 'MIXED', quantity: 10, profile: 'LS', budget_usd: 5 });
      await tab('Content repository');
      await button('Open Cells lesson plan').click();
      assert.equal(await button('Publish').count(), 0, 'a draft cannot be published');
      await button('Approve').click();
      await page.getByLabel('Repeat every (weeks, optional)').fill('4');
      await page.getByLabel('Show in week (optional)').fill('2');
      await page.getByLabel('Subscribers only').check();
      await button('Publish').click();
      await page.getByText(/week 2 of every 4/).waitFor();
      assert.deepEqual(state.published, { profile: 'TS', requires_subscription: true, cycle_weeks: 4, cycle_week: 2 });
      await page.getByText('School teachers · Teaching planner').waitFor();
      await page.getByText('Curriculum used (version July 2025)').click();
      await page.getByText('Biology design, pages 6').waitFor();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-document-${viewport.width}.png`, fullPage: true });
      // A rotation is previewed first. A lab must be named, and a tool that is not built cannot be chosen.
      await tab('Publishing schedule');
      await page.getByLabel('Name', { exact: true }).fill('April holiday');
      await page.getByLabel('Kind').selectOption('HOLIDAY');
      await page.getByLabel('First day').fill('2027-04-05');
      await page.getByLabel('Last day').fill('2027-04-25');
      await button('Add dates').click();
      await page.getByText('April holiday · 2027-04-05 to 2027-04-25').waitFor();
      await page.getByLabel('Content').selectOption('LABORATORY_ACTIVITY');
      await page.getByRole('combobox', { name: 'Lab', exact: true }).selectOption('music');
      assert.equal(await page.locator('option', { hasText: 'Dance activities (not built yet)' }).evaluate(o => o.disabled), true);
      await page.getByLabel('Lab tool (optional)').selectOption('music.beat-maker');
      await page.getByLabel('Term or holiday').selectOption({ label: 'April holiday' });
      await button('Preview schedule').click();
      await page.getByText('Beat practical · G10 Music and Dance · STEM Labs, Music Studio').waitFor();
      await page.getByText('Left out Old notes: It is already published there in this time.').waitFor();
      assert.equal(state.schedule[0], true);
      await button('Publish this schedule').click();
      await button('Cancel this schedule').waitFor();
      assert.deepEqual(state.schedule, [false, { level: 'G10', type: 'LABORATORY_ACTIVITY', profiles: ['LS'], every: 'WEEK', rotate_by: 'SUBJECT', per_release: 1, keep: true, requires_subscription: false, lab: 'music', tool: 'music.beat-maker', period_id: 3 }]);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await tab('AI spending');
      await page.getByText('These prices are not confirmed with the provider').waitFor();
      await page.getByRole('cell', { name: 'learner.labs' }).waitFor();
      await button('Curriculum status').click();
      await page.getByRole('columnheader', { name: 'Provisional or draft' }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await tab('Import history');
      await page.getByText('courses: 279 instead of 280').waitFor();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-imports-${viewport.width}.png` });
      await button('Coverage').click();
      await button('G10').click();
      await page.getByText('G10 · Core Mathematics', { exact: true }).waitFor();
      await page.getByText('G10 · Essential Mathematics', { exact: true }).waitFor();
      await button('Source documents').click();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-${viewport.width}.png` });
      await button('Review Sample Core Mathematics').click();
      assert.equal(await page.getByRole('link', { name: 'Open source document' }).count(), 0, 'unsafe links are not rendered');
      const dialog = page.getByRole('dialog'), approve = dialog.getByRole('button', { name: 'Approve', exact: true });
      assert.equal(await approve.isDisabled(), true);
      await dialog.getByLabel('Reason or basis for usage rights').fill('Written permission');
      assert.equal(await approve.isDisabled(), true, 'rights confirmation is required');
      await dialog.getByRole('checkbox').check();
      await dialog.getByLabel('Notes').fill('unsaved');
      assert.equal(await approve.isDisabled(), true, 'unsaved corrections block decisions');
      await dialog.getByLabel('Notes').fill('');
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/review-${viewport.width}.png` });
      await approve.click();
      await dialog.getByRole('alert').filter({ hasText: 'Another administrator' }).waitFor();
      await approve.click();
      await dialog.waitFor({ state: 'hidden' });
      await page.getByRole('cell', { name: 'Approved', exact: true }).waitFor();
      await button('Review Sample Core Mathematics').click();
      await page.getByText('Written permission').waitFor();
      assert.equal(await page.getByRole('dialog').getByRole('button', { name: 'Withdraw', exact: true }).isDisabled(), true);
      await page.getByRole('dialog').getByLabel(/^What the permission from KICD covers/).fill('Online resources only');
      await page.getByRole('dialog').getByLabel('Reason', { exact: true }).fill('Statement held on file');
      await button('Record permission').click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      assert.deepEqual(state.rights, { type: 'EDITION', fingerprint: fp, id: 'e1', action: 'CONFIRM_RIGHTS', expectedVersion: 1, reason: 'Statement held on file', rightsHolder: 'KICD', rightsScope: 'Online resources only' });
      await button('Review Sample Core Mathematics').click();
      await page.getByText('Permission from KICD: Online resources only Evidence: Statement held on file').waitFor();
      await button('Withdraw permission').waitFor();
      await button('Close').click();
      await button('Review together').click();
      await page.getByLabel('Level').selectOption('G10');
      await page.getByRole('row', { name: /Batch Biology.*8 of 12.*3 read from one copy only.*1 from a KICD draft/ }).waitFor();
      await page.getByRole('combobox', { name: /^Subject/ }).selectOption('G10-core');
      await page.getByRole('region', { name: 'Review summary' }).getByText(/Source design/).waitFor();
      const sheet = page.getByRole('region', { name: 'Outcomes to read' });
      await sheet.getByText(/read the sample outcome/).click();
      for (const text of ['Discuss the sample.', 'Reads it well.', /Source design, outcome on page 12, details on pages 12 to 14\. Edition: 2024, status not confirmed/, 'Check against the source: a stray word']) await sheet.getByText(text).waitFor();
      await sheet.getByRole('button', { name: 'Approve, reject or correct' }).click();
      assert.equal(await button('Reject').isDisabled(), true, 'rejecting needs a reason');
      await button('Close').click();
      await page.getByText('0 of 12 waiting outcomes can be approved together.').waitFor();
      await page.getByText('12 left out: from a source document that is not approved').waitFor();
      await page.getByLabel(/I have also checked the source documents/).check();
      await page.getByLabel('Strand').selectOption('1.0 Numbers');
      await page.getByText('3 of 5 waiting outcomes can be approved together.').waitFor();
      await page.getByText('2 left out: with a reading problem to check one by one').waitFor();
      assert.equal(await button('Approve 3 outcomes').isDisabled(), true, 'approval needs a basis');
      await page.getByLabel('How you checked them').fill('Read against the design');
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-together-${viewport.width}.png`, fullPage: true });
      await button('Approve 3 outcomes').click();
      await page.getByText('3 outcomes approved.').waitFor();
      assert.deepEqual(state.together, { fingerprint: fp, level: 'G10', course: 'G10-core', action: 'APPROVE', sources: 'yes', strand: '1.0 Numbers', expected: 3, reason: 'Read against the design' });
      await tab('Outcome candidates'); await page.getByText('No matching records.').waitFor();
      await tab('Gaps & issues'); await page.getByRole('cell', { name: 'Subject has no source document' }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways page scroll');
      assert.ok(state.calls.some(c => c.includes('courses?') && c.includes('level=G10')));
    }
    for (const role of ['SCHOOL_ADMIN', 'TEACHER', 'STUDENT']) {
      const { page, state } = await open(role, { width: 1280, height: 900 });
      await page.goto(base + '/platform/curriculum-registry');
      await page.waitForURL(url => !url.pathname.startsWith('/platform/curriculum-registry'));
      assert.deepEqual(state.calls, [], `${role} must not request registry data`);
    }
    console.log('Curriculum registry browser checks passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exit(1); });
