// Serves a built frontend and forwards /api to a local API.
const http = require('http'), fs = require('fs'), path = require('path');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.wasm': 'application/wasm' };
function serve(dist, api) {
  return new Promise(done => { const s = http.createServer((q, r) => {
    const url = q.url.split('?')[0];
    if (url.startsWith('/api/')) { const p = http.request(api + q.url, { method: q.method, headers: { ...q.headers, host: new URL(api).host } }, a => { r.writeHead(a.statusCode, a.headers); a.pipe(r); }); p.on('error', () => r.writeHead(502).end()); return void q.pipe(p); }
    let f = path.join(dist, decodeURIComponent(url)); if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dist, 'index.html');
    r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1', () => done(s)); });
}
module.exports = { serve };
