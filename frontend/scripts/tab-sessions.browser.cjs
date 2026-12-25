/* A teacher and a student signed in side by side in one browser. Fixture API, no real accounts. BASE_URL=http://127.0.0.1:4173 node scripts/tab-sessions.browser.cjs */
const { chromium } = require('playwright'), assert = require('node:assert/strict'), base = process.env.BASE_URL || 'http://127.0.0.1:4173', KEY = 'assignments-hub-auth';
const people = { teacher: { id: 1, schoolId: 1, role: 'TEACHER', name: 'Test Teacher', email: 't@example.test' }, student: { id: 2, schoolId: 1, role: 'STUDENT', name: 'Test Student', grade: '7' } };
let serial = 0, expired = new Set(), used = new Set(), renewals = 0;
const pair = (who) => { const n = ++serial; return { accessToken: `a-${who}-${n}`, refreshToken: `r-${who}-${n}`, expiresIn: 900 + n, user: people[who] }; };
(async () => {
  const browser = await chromium.launch(), ctx = await browser.newContext();
  await ctx.route('**/api/v1/**', async (route) => {
    const req = route.request(), url = req.url(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const send = (status, body) => route.fulfill({ status, headers: cors, json: body });
    if (req.method() === 'OPTIONS') return send(204, {});
    if (url.endsWith('/auth/refresh')) { const t = req.postDataJSON().refreshToken; if (used.has(t)) return send(401, { message: 'reused' }); used.add(t); renewals++; return send(200, pair(t.split('-')[1])); }
    if (expired.has((req.headers().authorization || '').slice(7))) return send(401, { message: 'expired' });
    return send(200, []);
  });
  const own = (p) => p.evaluate((k) => JSON.parse(sessionStorage.getItem(k) || 'null')?.state, KEY), last = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null')?.state, KEY);
  // The sign-in form replaces the stored account in its own tab.
  const signIn = async (who) => { const p = await ctx.newPage(); await p.goto(base + '/login'); const s = pair(who); await p.evaluate(([k, s]) => { const v = JSON.stringify({ state: { accessToken: s.accessToken, refreshToken: s.refreshToken, user: s.user, accessTokenExpiresAt: Date.now() + s.expiresIn * 1000 }, version: 0 }); sessionStorage.setItem(k, v); localStorage.setItem(k, v); }, [KEY, s]); return p; };
  const teacher = await signIn('teacher'); await teacher.goto(base + '/teacher/curriculum'); await teacher.waitForURL('**/teacher/curriculum');
  const student = await signIn('student'); await student.goto(base + '/student/assignments');
  await teacher.reload(); await teacher.waitForTimeout(1500);
  assert.match(teacher.url(), /\/teacher\/curriculum$/); assert.equal(await teacher.getByText('This page belongs to another workspace.').count(), 0); assert.equal((await own(teacher)).user.id, 1);
  await student.reload(); await student.waitForTimeout(800); assert.match(student.url(), /\/student\//); assert.equal((await own(student)).user.id, 2);
  console.log('ok   both accounts stay in their own workspace after a reload');

  await teacher.evaluate(() => window.dispatchEvent(new Event('focus'))); assert.equal((await last(teacher)).user.id, 1);
  const link = await ctx.newPage(); await link.goto(base + '/teacher/curriculum'); await link.waitForTimeout(1000); assert.match(link.url(), /\/teacher\/curriculum$/);
  console.log('ok   a new tab opens as the account in use');

  for (const p of [teacher, link]) expired.add((await own(p)).accessToken);
  await Promise.all([teacher.reload(), link.reload()]); await teacher.waitForTimeout(2000);
  const a = await own(teacher), b = await own(link); assert.equal(renewals, 1); assert.equal(a.user.id, 1); assert.equal(a.refreshToken, b.refreshToken); assert.equal((await own(student)).user.id, 2);
  console.log('ok   two tabs of one account renew once and both stay signed in');

  await link.close(); await teacher.getByRole('button', { name: /log ?out|sign ?out/i }).first().click(); await teacher.waitForURL('**/login');
  assert.equal((await own(teacher)).user, null); assert.equal((await last(teacher)).user, null); await student.reload(); await student.waitForTimeout(800); assert.equal((await own(student)).user.id, 2); assert.match(student.url(), /\/student\//);
  await teacher.goto(base + '/teacher/curriculum'); await teacher.waitForURL('**/login**');
  console.log('ok   signing out ends only that account, and its tab stays signed out');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
