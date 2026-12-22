// node test/back.js   the phone's back gesture must not throw you out of the game (THREE_JS as for run.sh)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const ty = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
(async () => {
  const sv = http.createServer((q, r) => { if (q.url === '/before') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('before'); } const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': ty[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 480, height: 240 }, hasTouch: true }), u = 'http://127.0.0.1:' + sv.address().port; let bad = 0;
  p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  if (process.env.THREE_JS) await p.route('**/three.module.js', r => r.fulfill({ path: process.env.THREE_JS, contentType: 'text/javascript' }));
  await p.goto(u + '/before'); await p.goto(u + '/#debug'); await p.waitForFunction(() => window.__g?.ready, null, { timeout: 60000 }); await p.evaluate(() => { __g.scale = .2; __g.resize(); });
  const at = async () => p.url().endsWith('/before') ? 'left' : p.evaluate(() => __g.state), back = async () => { await p.evaluate(() => { history.back(); }).catch(() => { }); await p.waitForTimeout(700); return at(); }, ok = (n, got, want) => { if (got !== want) bad++; console.log(got === want ? 'ok  ' : 'BAD ', n, got); };
  await p.evaluate(() => { document.querySelector('#picks button').click(); }); await p.waitForFunction(() => __g.state === 'play' && !__g.busy, null, { timeout: 40000 });
  ok('one back swipe while skiing', await back(), 'play'); await p.waitForTimeout(2500);
  ok('another, later', await back(), 'play'); ok('a second quick one', await back(), 'pause');
  await p.evaluate(() => document.getElementById('resume').click()); await p.waitForTimeout(2500); ok('resumed, back swipe', await back(), 'play');
  await p.evaluate(() => document.getElementById('bmap').click()); await p.waitForTimeout(300); ok('map open', await at(), 'map'); ok('back from the map', await back(), 'play');
  await p.waitForTimeout(2500); await back(); ok('twice: paused', await back(), 'pause'); ok('back from pause leaves', await back(), 'left');
  console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
