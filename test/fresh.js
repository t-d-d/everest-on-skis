// an update never leaves a phone with old and new files mixed: node test/fresh.js
// GitHub Pages lets a browser keep each file for ten minutes without asking, and each has its own ten. So a server that does the same, and an update between two visits
const { ROOT, browser } = require('./lib');
const http = require('http'), fs = require('fs'), path = require('path');
let bad = 0;
const ok = (what, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, more); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg' };
const PAGE = 'everest/', MARKED = ['game/main.js', 'game/ui.js', 'game/run.js', 'mountains/index.js'], EXPIRED = ['game/run.js', 'mountains/index.js']; // the second visit finds these gone from the phone, and the rest still there

(async () => {
  let version = 1, asked = [], index = 600;
  const s = http.createServer((q, r) => {
    const u = q.url.split('?')[0].slice(1).replace(/(^|\/)$/, '$1index.html'), three = u === 'three.js', file = three ? process.env.THREE_JS : path.join(ROOT, u);
    fs.readFile(file, (e, d) => {
      if (e) { r.writeHead(404); return r.end(); }
      if (u === PAGE + 'index.html') d = String(d).replace(/"three":"[^"]*"/, '"three":"/three.js"').replace(/<link rel="stylesheet" href="https[^>]*>/, '').replace('<body', `<body data-version="${version}"`);
      if (u === 'style.css') d = d + `\n#load { --version: ${version}; }`;
      if (MARKED.includes(u)) d = d + `\n(globalThis.got ??= {})['${u}'] = ${version};`;
      const tag = `"${version}-${d.length}"`, h = { 'content-type': TYPES[path.extname(u)] || 'application/octet-stream', etag: tag, 'last-modified': new Date(Date.UTC(2026, 0, version)).toUTCString(), 'cache-control': `max-age=${u === PAGE + 'index.html' ? index : EXPIRED.includes(u) ? 0 : 600}` };
      asked.push(`${q.method} ${u}`);
      if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
      r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : d);
    });
  }).listen(0);
  const url = `http://127.0.0.1:${s.address().port}/`, b = await browser();
  const visit = async (c, what, want) => {
    const p = await c.newPage(); let loads = 0; p.on('pageerror', e => ok(what + ': ' + e.message, false)); p.on('framenavigated', () => loads++); asked = [];
    await p.addInitScript(() => sessionStorage.setItem('chosen', '1')); await p.goto(url + PAGE + '#debug'); await p.waitForFunction(n => Object.keys(window.got || {}).length === n, MARKED.length, { timeout: 30000 }).catch(() => 0);
    const got = await p.evaluate(() => ({ ...window.got, page: +document.body.dataset.version, style: +getComputedStyle(document.getElementById('load')).getPropertyValue('--version') }));
    ok(what, Object.keys(got).length === MARKED.length + 2 && Object.values(got).every(v => v === want), JSON.stringify(got)); ok(what + ': loaded at most twice', loads <= 2, loads);
    return { p, js: [...new Set(asked)].filter(a => /^GET .*\.js$/.test(a) && !EXPIRED.includes(a.slice(4))) };
  };
  for (const [what, keep] of [['the page is asked for again', 0], ['the page is kept too', 600]]) {
    version = 1; index = keep; const c = await b.newContext(); // no routes here: they would turn the browser's own store off
    const first = await visit(c, `first visit, ${what}`, 1); await first.p.close();
    const again = await visit(c, 'the next, nothing new', 1); ok('asks for no more than it has to', !again.js.length, again.js.join(' ')); await again.p.close();
    version = 2; const after = await visit(c, 'after an update all of it is new', 2); ok('what runs beside it as well', ['game/worker.js', 'game/load.js'].every(f => asked.includes('GET ' + f))); await after.p.close();
    const last = await visit(c, 'and stays so', 2); ok('without asking again', !last.js.length, last.js.join(' ')); await c.close();
  }
  await b.close(); s.close(); console.log(bad ? 'FAILED ' + bad : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
