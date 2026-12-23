// Read-only live check. Uses no account, password or learner record.
// Role, stream and school permissions are tested against PostgreSQL in CI.
const base = (process.env.LIVE_API_URL || 'https://api.assignmenthub.co.ke/api/v1').replace(/\/$/, '');
if (!base.startsWith('https://') && !/^http:\/\/127\.0\.0\.1:\d+\//.test(base)) throw Error('Use HTTPS for live verification.');
const request = (path, options = {}) => fetch(base + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(20000) });
const capabilities = await request('/teacher/capabilities');
if (!capabilities.ok || (await capabilities.json()).teacherScopeVersion !== 1) throw Error('Teacher scope capability or schema is not ready.');
const privateRoutes = [
  ['GET', '/users'], ['GET', '/users/1'], ['GET', '/teacher/classes'], ['GET', '/teacher/students'],
  ['GET', '/sba/student/1'], ['GET', '/sba/import/template'], ['POST', '/sba/import/upload'], ['POST', '/sba/import/merge'],
  ['GET', '/csl/pending'], ['GET', '/csl/my-hours'], ['GET', '/csl/1/logbook-pdf'],
  ['GET', '/study-hub/timetable'], ['GET', '/student/content-scope'], ['GET', '/student/assignments'], ['GET', '/library'],
];
for (const [method, path] of privateRoutes) {
  const { status } = await request(path, { method });
  if (status !== 401) throw Error(`Signed-out ${method} ${path}: expected HTTP 401, got ${status}.`);
}
console.log(`Verified live API readiness and signed-out denial on ${privateRoutes.length} private routes.`);
