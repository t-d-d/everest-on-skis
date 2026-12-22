// node test/menu.js outdir   the menu at several screen sizes: every start shows its height and grade, nothing spills
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), dir = process.argv[2] || '.';
const ty = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
(async () => {
  const sv = http.createServer((q, r) => { const f = path.join(root, q.url.split(/[?#]/)[0].replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': ty[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); let bad = 0; p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  if (process.env.THREE_JS) await p.route('**/three.module.js', r => r.fulfill({ path: process.env.THREE_JS, contentType: 'text/javascript' }));
  await p.goto('http://127.0.0.1:' + sv.address().port + '/#debug'); await p.waitForFunction(() => window.__g?.ready, null, { timeout: 60000 }); await p.evaluate(() => { __g.scale = .3; __g.resize(); __g.manual = true; }); await p.waitForTimeout(1500);
  for (const [w, h] of [[667, 375], [844, 390], [360, 740], [390, 844], [320, 568], [960, 540], [1440, 900]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const m = document.getElementById('menu'); return { spill: [...document.querySelectorAll('#picks button')].filter(b => { const n = b.querySelector('b').getBoundingClientRect(), i = b.querySelector('i').getBoundingClientRect(); return [b, ...b.children].some(e => e.scrollWidth > e.clientWidth + 1) || n.right > i.left && n.bottom > i.top + 2; }).map(b => b.innerText), hidden: [...document.querySelectorAll('#picks i,.grade')].filter(e => !e.offsetWidth).length, sameRow: [...document.querySelectorAll('#picks i')].filter(e => e.offsetHeight > 26).length, scroll: m.scrollHeight - m.clientHeight, text: document.getElementById('picks').innerText.replace(/\s+/g, ' ') }; });
    if (r.spill.length || r.hidden || r.sameRow) bad++; console.log(w + 'x' + h, JSON.stringify(r)); await p.screenshot({ path: path.join(dir, `menu-${w}.png`) }); }
  console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
