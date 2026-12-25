// the settings on the start and pause screens, by real clicks, at phone and desktop sizes: node test/settings.js [folder for pictures]
const { serve, browser, offline } = require('./lib'), out = process.argv[2];
(async () => {
  const site = serve();
  const b = await browser('--autoplay-policy=no-user-gesture-required'); let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, x); bad += !c; };
  await Promise.all([[390, 780], [780, 390], [1200, 750]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 1000 }), N = w + 'x' + h, st = () => p.evaluate(() => ({ s: __g.state, talk: __g.radio.on, show: __g.wandM[0].visible, g: document.body.dataset.guide, a: __g.radio.snd.c?.state, mv: __g.radio.snd.music }));
    p.on('pageerror', e => ok(N + ' ' + e.message, false)); await offline(p); await p.goto(site.url + '#debug'); await p.waitForFunction(() => window.__g && __g.ready, null, { timeout: 60000 });
    await p.evaluate(() => { __g.scale = .2; __g.resize(); __g.shots = false; __g.manual = true; __g.draw(.01); }); const pic = n => out && p.screenshot({ path: `${out}/${n}-${w}.png` }), hit = async id => { const c = p.locator(id); await c.scrollIntoViewIfNeeded(); await c.click(); };
    await pic('menu'); await p.evaluate(() => __g.begin('camp2')); let a = await st(); ok(N + ' starts with the radio only', a.talk && !a.show && a.g.trim() === 'radio');
    await p.evaluate(() => document.getElementById('bpause').click()); await hit('label[for=g2]'); a = await st(); ok(N + ' path added while paused', a.s === 'pause' && a.talk && a.show, a.g); await p.evaluate(() => __g.draw(.01)); await pic('pause');
    const out0 = await p.evaluate(() => { const e = document.getElementById('pause'), r = e.getBoundingClientRect(); return [...e.querySelectorAll('button:not([hidden]),label,h2')].filter(q => { const k = q.getBoundingClientRect(); return k.width && (k.left < 0 || k.right > innerWidth + 1 || k.top < 0 || k.bottom > innerHeight + 1); }).length + (r.top < 0 ? 100 : 0); }); ok(N + ' pause screen fits', !out0, out0);
    await p.locator('#music').fill('0.3'); await p.waitForTimeout(500); a = await st(); ok(N + ' music plays a taste at the new level', a.mv === .3 && a.a === 'running'); await p.waitForTimeout(3200); a = await st(); ok(N + ' then goes quiet again', a.a === 'suspended', a.a);
    await hit('label[for=g1]'); await hit('label[for=caps]'); await hit('#resume'); await p.waitForTimeout(300); a = await st(); ok(N + ' skis on with the path only', a.s === 'play' && !a.talk && a.show && a.a === 'running', JSON.stringify(a)); ok(N + ' captions off', !(await p.evaluate(() => document.getElementById('caps').checked)));
    await p.evaluate(() => { document.getElementById('bpause').click(); document.getElementById('tomenu').click(); }); ok(N + ' settings back on the start screen, as he left them', await p.evaluate(() => { const q = s => document.querySelector('#menu ' + s); return q('#g2').checked && !q('#g1').checked && +q('#music').value === .3; })); await pic('menu2'); }));
  console.log(bad ? 'FAILED ' + bad : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
