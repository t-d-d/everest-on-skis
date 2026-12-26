// node test/menu.js outdir   the menu at several screen sizes: every start shows its height and grade, nothing spills
const path = require('path'), { serve, browser, offline, ready } = require('./lib'), dir = process.argv[2] || '.';
(async () => {
  const site = serve();
  const b = await browser(), p = await b.newPage({ viewport: { width: 960, height: 540 } }); let bad = 0; p.on('pageerror', e => { bad++; console.log('ERR', e.message); });
  await offline(p);
  await p.goto(site.url + '#debug'); await ready(p); await p.evaluate(() => { __g.scale = .3; __g.resize(); __g.manual = true; }); await p.waitForTimeout(1500);
  for (const [w, h] of [[667, 375], [844, 390], [360, 740], [390, 844], [320, 568], [960, 540], [1440, 900]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(400);
    const r = await p.evaluate(() => { const m = document.getElementById('menu'); return { spill: [...document.querySelectorAll('#picks button')].filter(b => { const n = b.querySelector('b').getBoundingClientRect(), i = b.querySelector('i').getBoundingClientRect(); return [b, ...b.children].some(e => e.scrollWidth > e.clientWidth + 1) || n.right > i.left && n.bottom > i.top + 2; }).map(b => b.innerText), film: (() => { const a = document.querySelector('#film a'); return !a.offsetWidth || a.getBoundingClientRect().right > innerWidth; })(), which: [...document.querySelectorAll('#which span')].filter(s => s.scrollWidth > s.clientWidth || s.offsetHeight > 58 || s.querySelector('.stage')?.offsetHeight > 20).map(s => s.innerText), hidden: [...document.querySelectorAll('#picks i,.grade,.stage')].filter(e => !e.offsetWidth).length, sameRow: [...document.querySelectorAll('#picks i')].filter(e => e.offsetHeight > 26).length, scroll: m.scrollHeight - m.clientHeight, text: document.getElementById('picks').innerText.replace(/\s+/g, ' ') }; });
    if (r.spill.length || r.which.length || r.film || r.hidden || r.sameRow) bad++; console.log(w + 'x' + h, JSON.stringify(r)); await p.screenshot({ path: path.join(dir, `menu-${w}.png`) }); }
  console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
