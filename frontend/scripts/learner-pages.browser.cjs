// Opens every learner page as several learners on two builds and lists text that differs.
// Build both with VITE_API_URL=/api/v1.
// BEFORE=dist,api  AFTER=dist,api  DATABASE_URL (either copy of the compat_ seed)  JWT_SECRET
const { chromium } = require('playwright');
const { createRequire } = require('module');
const { serve } = require('./local-app.cjs');
const fs = require('fs'), path = require('path');
const load = createRequire(path.resolve(__dirname, '../../backend/package.json'));
const PROFILES = ['School · lower primary', 'School · upper primary', 'School · junior', 'School · junior Grade 9', 'Senior STEM · Pure Sciences', 'Senior STEM · Technical', 'Senior STEM · Applied Sciences', 'Senior Arts · Music', 'Senior Arts · Visual', 'Senior Arts · Sports', 'Senior Social · Humanities', 'Senior Social · Languages', 'Senior CTS · Culinary', 'Senior CTS · Trades', 'Independent · junior', 'Independent · senior STEM', 'Independent · trial'];
const PAGES = ['', '/my-assignments', '/kjsea-mock-test', '/coach', '/labs', '/learn-skills', '/career', '/my-pathway', '/csl', '/resources', '/study-hub/library', '/study-hub/timetable', '/study-hub/previous-plans', '/messages', '/support-needs', '/reports', '/activate'];
const MUSIC = ['/labs/music', ...['library', 'beat-maker', 'piano', 'guitar', 'drums', 'loops', 'projects', 'play-along', 'production'].map(x => '/labs/music/' + x)];
(async () => {
  const db = new (load('@prisma/client').PrismaClient)(), jwt = new (load('@nestjs/jwt').JwtService)({ secret: process.env.JWT_SECRET });
  const users = await db.user.findMany({ where: { name: { in: PROFILES } } });
  await db.$disconnect();
  const servers = await Promise.all([process.env.BEFORE, process.env.AFTER].map(x => serve(path.resolve(x.split(',')[0]), x.split(',')[1])));
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const seen = [{}, {}], errors = [[], []], answered = [0, 0], jobs = [];
  for (const u of users) for (const side of [0, 1]) jobs.push(async () => {
    const base = `http://127.0.0.1:${servers[side].address().port}`, ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const user = { id: u.id, schoolId: u.schoolId, role: 'STUDENT', name: u.name, email: null, admissionNumber: u.admissionNumber, grade: u.grade, isIndependentTrial: u.isIndependentTrial };
    const accessToken = jwt.sign({ sub: u.id, schoolId: u.schoolId, role: 'STUDENT' }, { expiresIn: '1h' });
    await ctx.addInitScript(([user, accessToken]) => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken, refreshToken: 'x', accessTokenExpiresAt: Date.now() + 3e6, user }, version: 0 })), [user, accessToken]);
    await ctx.route(x => x.hostname !== '127.0.0.1', r => r.abort());
    const page = await ctx.newPage(); let at = ''; page.on('response', r => { if (r.url().includes('/api/v1/') && r.ok()) answered[side]++; });
    page.on('pageerror', e => errors[side].push(`${u.name} ${at}: ${e.message}`));
    for (at of [...PAGES, ...(u.name.endsWith('Music') ? MUSIC : []), ...(u.name.endsWith('Sports') ? ['/labs/sports', '/labs/sports/muscle'] : [])]) {
      await page.goto(`${base}/student${at}`, { waitUntil: 'domcontentloaded' });
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(150);
      const text = await page.evaluate(() => [location.pathname, ...document.body.innerText.split('\n').map(x => x.trim()).filter(Boolean), ...[...document.querySelectorAll('a[href]')].map(a => 'link ' + a.getAttribute('href')), ...[...document.querySelectorAll('canvas,button')].map(b => b.tagName + ' ' + (b.getAttribute('aria-label') ?? ''))]);
      seen[side][`${u.name} ${at || '/'}`] = text;
    }
    await ctx.close();
  });
  await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
  await browser.close(); servers.forEach(s => s.close());
  if (answered.some(n => n < 100)) throw Error('The pages did not reach the API. Build with VITE_API_URL=/api/v1.');
  const minus = (a, b) => { const left = [...b]; return a.filter(x => { const i = left.indexOf(x); if (i < 0) return true; left.splice(i, 1); return false; }); };
  const diffs = Object.keys(seen[0]).map(k => ({ page: k, removed: minus(seen[0][k], seen[1][k] ?? []), added: minus(seen[1][k] ?? [], seen[0][k]) })).filter(d => d.removed.length || d.added.length);
  const thin = Object.entries(seen[1]).filter(([, t]) => t.length < 6).map(([k]) => k);
  fs.writeFileSync(process.env.OUT || 'learner-pages.json', JSON.stringify({ pages: Object.keys(seen[0]).length, different: diffs.length, thin, errors: { before: errors[0], after: errors[1] }, diffs, lands: Object.fromEntries(Object.entries(seen[1]).map(([k, t]) => [k, t[0]])) }, null, 1));
  console.log(`${Object.keys(seen[0]).length} pages on each build, ${diffs.length} with different text, script errors ${errors[0].length} before / ${errors[1].length} after`);
})().catch(e => { console.error(e); process.exit(1); });
