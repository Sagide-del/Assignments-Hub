const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.AUTH_UI_BASE_URL || 'http://127.0.0.1:4197';
(async () => {
 const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'], ...(process.env.AUTH_CHROMIUM_EXECUTABLE ? { executablePath: process.env.AUTH_CHROMIUM_EXECUTABLE } : {}) });
 try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const user = { id: 1, schoolId: 1, name: 'Owner', role: 'PLATFORM_ADMIN' };
  let schools = [{ id: 8, name: 'Demo Academy', code: 'DEMO001', type: 'DAY', contactEmail: 'admin@example.test', createdAt: '2026-01-01' }], createdAdmin = false, deleted = false;
  await ctx.addInitScript(u => localStorage.setItem('assignments-hub-auth', JSON.stringify({ state: { accessToken: 'fixture', refreshToken: 'fixture', accessTokenExpiresAt: Date.now() + 3600000, user: u }, version: 0 })), user);
  await ctx.route('**/api/v1/**', async route => {
   const path = new URL(route.request().url()).pathname.replace('/api/v1', ''); const method = route.request().method(); let value = {};
   if (path === '/auth/me') value = user;
   else if (path === '/schools' && method === 'GET') value = schools;
   else if (path === '/schools' && method === 'POST') { const body = route.request().postDataJSON(); assert.equal(body.name, 'New School'); assert.match(body.logoUrl, /logo\.png$/); const school = { ...body, id: 9, code: 'NEW001' }; schools.push(school); value = school; }
   else if (path === '/uploads/single') value = { url: 'https://example.test/logo.png', filename: 'logo.png', size: 100 };
   else if (path === '/users' && method === 'POST') { const body = route.request().postDataJSON(); assert.equal(body.role, 'SCHOOL_ADMIN'); assert.equal(body.schoolId, 9); createdAdmin = true; value = { id: 20 }; }
   else if (path === '/schools/9' && method === 'DELETE') { assert.equal(route.request().postDataJSON().confirmation, 'NEW001'); deleted = true; schools = schools.filter(s => s.id !== 9); value = { deleted: true }; }
   else if (path === '/platform/operations/payments') value = { total: 1, pageSize: 25, recordedAt: '2026-11-29', confirmed: { learner: { amountKES: 300, count: 1 }, teacher: { amountKES: 199, count: 1 }, school: { amountKES: 0, count: 0 } }, items: [{ id: 'pay1', user: 'Paid learner', email: 'learner@example.test', amount: 300, status: 'CONFIRMED', payerPhone: '254722222222', receipt: 'RECEIPT001', reference: 'invoice1', createdAt: '2026-11-29', expiresAt: '2026-12-29' }] };
   else if (path === '/platform/operations/accounts') value = { total: 1, items: [{ id: 4, name: 'Registered learner', role: 'STUDENT', accountType: 'Independent learner', school: { code: 'INDEPENDENT' }, contactPhone: '+254711111111', isActive: true, entitlement: 'ACTIVE', subscriptionScope: 'Learner subscription', expiresAt: '2026-12-29' }] };
   await route.fulfill({ json: value });
  });
  await ctx.route('https://example.test/**', route => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNf8AAAAASUVORK5CYII=', 'base64') }));
  const page = await ctx.newPage();
  await page.goto(base + '/platform/billing'); await page.getByRole('heading', { name: 'Payments & subscriptions' }).waitFor(); await page.getByText('RECEIPT001', { exact: false }).waitFor();
  assert.deepEqual(await page.locator('aside nav a').allTextContents(), ['Overview', 'Create & publish', 'Content library', 'Question bank', 'Curriculum', 'Schools', 'Users', 'Payments', 'Messages', 'All tools', 'Account & Security']);
  await page.goto(base + '/platform/all-tools'); assert.equal(await page.getByRole('link', { name: 'Workspace tools', exact: true }).count(), 1);
  assert.equal(await page.getByRole('link', { name: 'STEM Studio', exact: true }).count(), 0);
  await page.goto(base + '/platform/accounts'); await page.getByRole('cell', { name: /\+254711111111/ }).waitFor();
  await page.goto(base + '/platform/schools'); await page.getByRole('button', { name: 'Add school', exact: true }).click();
  await page.getByLabel('School name', { exact: true }).fill('New School'); await page.getByLabel('Contact email', { exact: true }).fill('new@example.test');
  await page.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNf8AAAAASUVORK5CYII=', 'base64') });
  await page.getByAltText('School logo preview').waitFor(); await page.getByRole('button', { name: 'Create school & set up admin', exact: true }).click();
  await page.getByLabel('Full name', { exact: true }).fill('School Administrator'); await page.getByRole('button', { name: 'Create administrator', exact: true }).click();
  await page.getByRole('heading', { name: 'Administrator credentials', exact: true }).waitFor(); assert(createdAdmin);
  await page.getByRole('button', { name: 'I have saved the credentials', exact: true }).click();
  const row = page.locator('div.flex.flex-wrap').filter({ has: page.locator('strong', { hasText: /^New School$/ }) }).last();
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  assert(await page.getByRole('button', { name: 'Permanently delete school', exact: true }).isDisabled());
  await page.getByRole('dialog').locator('input').fill('NEW001'); await page.getByRole('button', { name: 'Permanently delete school', exact: true }).click();
  await page.getByText('School permanently deleted.', { exact: true }).waitFor(); assert(deleted);
  for (const width of [390, 320]) { await page.setViewportSize({ width, height: 844 }); for (const path of ['/platform/billing', '/platform/accounts', '/platform/schools']) { await page.goto(base + path); await page.locator('h1').waitFor(); await page.waitForTimeout(200); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} overflows at ${width}`); } }
  console.log('PASS: compact admin navigation, payment/contact register, PNG school logo, administrator credentials, typed deletion and 320/390px layouts.');
  await ctx.close();
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
