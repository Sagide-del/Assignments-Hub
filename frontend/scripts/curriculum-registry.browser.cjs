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
      const state = { calls: [], edition: { fingerprint: fp, id: 'e1', title: 'Sample Core Mathematics', pages: 10, source_state: 'pending', preview_url: 'javascript:alert(1)', listings: [], status: 'PENDING', version: 0, details: {}, reason: null }, events: [], conflict: true };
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
        if (name === 'gaps') value = list([{ fingerprint: fp, kind: 'COURSE_WITHOUT_SOURCE', id: 'c1', label: 'G10 Essential Mathematics' }]);
        if (name === 'issues') value = list([]);
        if (name === 'history') value = { events: state.events };
        if (name === 'review') {
          const body = route.request().postDataJSON();
          if (state.conflict) { state.conflict = false; status = 409; value = { message: 'Another administrator changed this record. Reload it before deciding.' }; }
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
      await page.goto(base + '/platform/tools');
      await page.getByRole('link', { name: 'Curriculum registry' }).click();
      await page.getByRole('cell', { name: 'G10 · Core Mathematics' }).waitFor();
      await button('Teacher education').click();
      await page.getByRole('cell', { name: 'Child Development' }).waitFor();
      await button('Resource types').click();
      await page.getByText('School teacher, Independent teacher', { exact: true }).waitFor();
      await button('Mathematics').click();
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
      await button('Completeness').click();
      await page.getByRole('cell', { name: 'Extraction hints only' }).waitFor();
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-completeness-${viewport.width}.png` });
      await button('Components').click();
      await page.getByRole('cell', { name: 'Not built' }).waitFor();
      await button('Linked content').click();
      await page.getByLabel('Alignment of Pure Sciences lab').selectOption('PARTIALLY_ALIGNED');
      assert.equal(await button('Save').isDisabled(), true, 'a judgement needs a basis');
      await page.getByLabel('Basis for Pure Sciences lab').fill('Covers measuring only');
      await button('Save').click();
      await page.getByRole('paragraph').filter({ hasText: 'Partly aligned' }).waitFor();
      assert.deepEqual(state.judged, { alignment: 'PARTIALLY_ALIGNED', note: 'Covers measuring only' });
      if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.SCREENSHOT_DIR}/registry-links-${viewport.width}.png` });
      await button('Remove link to Pure Sciences lab').click();
      await page.getByText('No content is linked yet.').waitFor();
      await button('Import history').click();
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
      await button('Close').click();
      await button('Outcome candidates').click(); await page.getByText('No matching records.').waitFor();
      await button('Gaps & issues').click(); await page.getByRole('cell', { name: 'Subject has no source document' }).waitFor();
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
