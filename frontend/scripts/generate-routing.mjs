import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';

export function spaRoutes(source) {
  const file = ts.createSourceFile('routes.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const paths = [];
  function visit(node) {
    if (ts.isPropertyAssignment(node) && node.name.getText(file) === 'path' && ts.isStringLiteral(node.initializer)) {
      const path = node.initializer.text;
      if (path.startsWith('/') && !['/', '/free-revision'].includes(path)) paths.push(path);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return [...new Set(paths)].map(path => ({
    pattern: '^' + path.split('/').map(part => part === '*' ? '.*' : part.startsWith(':') ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('/') + '/?$',
    target: path === '/register' ? '/register/index.html' : path.startsWith('/login') || path === '/platform-console' || path === '/school/:schoolCode/login' ? '/login/index.html' : '/app.html',
  }));
}

// The routing rules, as used by the local preview and tests. CloudFront runs edgeCode(),
// which generateRouting() compares with these rules before anything is published.
export function routeRequest(request, routes) {
  var path = request.uri;
  if (path === '/404.html' || path.indexOf('..') !== -1) return {
    statusCode: 404, statusDescription: 'Not Found',
    headers: { 'content-type': { value: 'text/html; charset=utf-8' }, 'cache-control': { value: 'no-store' }, 'x-robots-tag': { value: 'noindex, nofollow' } },
    body: { encoding: 'text', data: routes.notFound },
  };
  var page = path.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  if (Object.prototype.hasOwnProperty.call(routes.pages, page)) {
    request.uri = routes.pages[page];
    return request;
  }
  for (var i = 0; i < routes.spa.length; i++) {
    if (new RegExp(routes.spa[i].pattern).test(path)) {
      request.uri = routes.spa[i].target;
      return request;
    }
  }
  // Keep uploaded verification documents and other static files out of SPA routing.
  if (/\.(?:html|css|js|mjs|map|json|xml|txt|webmanifest|png|jpe?g|webp|avif|svg|ico|gif|woff2?|ttf|wasm|mp3|wav|mp4|pdf|docx|glb|gltf|bin)$/i.test(path)) return request;
  return {
    statusCode: 404, statusDescription: 'Not Found',
    headers: { 'content-type': { value: 'text/html; charset=utf-8' }, 'cache-control': { value: 'no-store' }, 'x-robots-tag': { value: 'noindex, nofollow' } },
    body: { encoding: 'text', data: routes.notFound },
  };
}

const FILE = /\.(?:html|css|js|mjs|map|json|xml|txt|webmanifest|png|jpe?g|webp|avif|svg|ico|gif|woff2?|ttf|wasm|mp3|wav|mp4|pdf|docx|glb|gltf|bin)$/i;

// CloudFront refuses requests (503 FunctionThrottledError) when a function works too hard,
// and it runs the whole script for every request. So: no start-up work, one text search for
// public pages, and only the patterns that share the first part of the address.
export function edgeCode(keys, patterns, notFound) {
  const targets = [...new Set(patterns.map(r => r.target))], groups = new Map();
  for (const { pattern, target } of patterns) {
    const [, first, rest] = /^\^\/([\w-]+)(.*)\/\?\$$/.exec(pattern) ?? [];
    if (!first || first === 'assets') throw Error('Unexpected app route: ' + pattern);
    const group = groups.get(first) ?? groups.set(first, new Map()).get(first);
    group.set(target, [...(group.get(target) ?? []), rest]);
  }
  const cases = [...groups].map(([first, group]) => `case '${first}':` + targets.filter(t => group.has(t)).map(t =>
    `if(${new RegExp('^(?:' + group.get(t).join('|') + ')/?$')}.test(rest))return '${t}';`).join('') + 'break;').join('\n');
  return `function missing(){return {statusCode:404,statusDescription:'Not Found',headers:{'content-type':{value:'text/html; charset=utf-8'},'cache-control':{value:'no-store'},'x-robots-tag':{value:'noindex, nofollow'}},body:{encoding:'text',data:${JSON.stringify(notFound)}}};}
function app(first,rest){switch(first){
${cases}
}return '';}
function handler(event){
var request=event.request,path=request.uri;
if(path==='/404.html'||path.indexOf('..')!==-1)return missing();
var cut=path.indexOf('/',1),first=cut===-1?path.slice(1):path.slice(1,cut);
if(first==='assets'&&${FILE}.test(path))return request;
var page=path.slice(-11)==='/index.html'?path.slice(0,-10):path;
while(page.length>1&&page.charAt(page.length-1)==='/')page=page.slice(0,-1);
if(page===''||page==='/'){request.uri='/index.html';return request;}
if(page.indexOf(' ')===-1&&' ${keys.join(' ')} '.indexOf(' '+page+' ')!==-1){request.uri=page+'/index.html';return request;}
var target=app(first,cut===-1?'':path.slice(cut));
if(target){request.uri=target;return request;}
return ${FILE}.test(path)?request:missing();
}`;
}

// Every public page and app route, plus awkward addresses, must get the same answer from both.
export function assertSameRouting(code, routes, patterns) {
  const context = {};
  vm.runInNewContext(code, context);
  const samples = patterns.map(r => r.pattern.slice(1, -3).replaceAll('[^/]+', 'a1').replaceAll('.*', 'x/y').replace(/\\(.)/g, '$1'));
  const paths = [...Object.keys(routes.pages), ...samples, '', '/', '//', '/assets', '/assets/', '/assets/a.js', '/assets/a.exe', '/logo.webp', '/404.html', '/no-such-page', '/a b', '/x/../y', '/google9c2cc643b1b10eac.html'];
  for (const path of paths) for (const uri of [path, path + '/', path + '//', path + '/index.html', path + '/extra', path + '/file.pdf', path + 'x', path + '.png', path.toUpperCase(), '/' + path]) {
    const edge = JSON.stringify(context.handler({ request: { uri } })), rule = JSON.stringify(routeRequest({ uri }, routes));
    if (edge !== rule) throw Error(`Edge routing differs from the rules for "${uri}".`);
  }
}

export async function generateRouting(dist = fileURLToPath(new URL('../dist/', import.meta.url))) {
  const pages = {};
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.name === 'index.html') {
        const key = '/' + relative(dist, path).split('\\').join('/');
        const base = key.slice(0, -'index.html'.length);
        pages[base === '/' ? '/' : base.slice(0, -1)] = key;
      }
    }
  }
  await walk(dist);
  const patterns = spaRoutes(await readFile(new URL('../src/app/router/index.tsx', import.meta.url), 'utf8'));
  const targets = [...new Set(patterns.map(r => r.target))];
  const routes = {
    version: 1,
    pages,
    spa: targets.map(target => ({ target, pattern: '^(?:' + patterns.filter(r => r.target === target).map(r => r.pattern.slice(1, -1)).join('|') + ')$' })),
    notFound: await readFile(join(dist, '404.html'), 'utf8'),
  };
  // The 404 needs no app bundle or hidden homepage-schema template at the edge.
  routes.notFound = routes.notFound.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/\s{2,}/g, ' ');
  // Every file is its page plus /index.html, so the edge copy only lists the pages (10 KB limit).
  const keys = Object.keys(pages).filter(page => page !== '/').sort();
  if (keys.some(page => pages[page] !== page + '/index.html' || /\s/.test(page))) throw Error('Unexpected public page file.');
  const code = edgeCode(keys, patterns, routes.notFound);
  assertSameRouting(code, routes, patterns);
  if (Buffer.byteLength(code) > 10000) throw Error('CloudFront routing exceeds its 10 KB limit; split the public route manifest before publishing.');
  await writeFile(join(dist, 'routing-manifest.json'), JSON.stringify(routes, null, 2));
  await writeFile(join(dist, 'cloudfront-function.js'), code);
  console.log(`Generated edge routing: ${Object.keys(pages).length} public aliases and ${routes.spa.length} app routes (${Buffer.byteLength(code)} bytes).`);
  return routes;
}
