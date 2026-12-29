// the home screen button, and nothing under an iPhone's notch, clock or home bar: node test/install.js [folder for pictures]
const { serve, browser, offline, ready } = require('./lib');
const out = process.argv[2], IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
let bad = 0;
const ok = (what, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, good ? '' : more); };

(async () => {
  const s = serve(), b = await browser();
  const open = async (o, before) => { const c = await b.newContext({ hasTouch: true, isMobile: true, ...o }), p = await c.newPage(); await offline(p); if (before) await p.addInitScript(before); const cdp = await c.newCDPSession(p); if (o.insets) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: o.insets }); await p.goto(s.at()); await ready(p); await p.evaluate(() => { __g.scale = 0.25; __g.resize(); __g.manual = true; }); return p; };
  const seen = p => p.evaluate(() => { const i = document.getElementById('install'); return i.offsetWidth > 0 && !i.hidden; });

  // what can be read or pressed and is not inside the clear part of the screen, and buttons over each other
  const wrong = (p, [t, r, bt, l], roots) => p.evaluate(([t, r, bt, l, roots]) => {
    const all = [...document.querySelectorAll(roots)].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity > 0), R = e => e.getBoundingClientRect(), name = e => e.id || e.textContent.trim().slice(0, 20), list = [];
    for (const e of all) { const q = R(e); if (q.left < l - 1 || q.right > innerWidth - r + 1 || q.top < t - 1 || q.bottom > innerHeight - bt + 1) list.push(`${name(e)} ${[q.left, q.top, q.right, q.bottom].map(Math.round)}`); }
    const B = all.filter(e => e.tagName === 'BUTTON' && !e.closest('#menu,#pause')); B.forEach((a, i) => B.slice(i + 1).forEach(c => { const x = R(a), y = R(c); if (x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) list.push(name(a) + ' over ' + name(c)); }));
    return list;
  }, [t, r, bt, l, roots]);

  await Promise.all([
    ...[['upright', 393, 852, [59, 0, 34, 0]], ['sideways', 852, 393, [0, 59, 21, 59]], ['small, sideways', 812, 375, [0, 50, 21, 50]]].map(async ([name, width, height, i]) => {
      const p = await open({ viewport: { width, height }, userAgent: IPHONE, insets: { top: i[0], right: i[1], bottom: i[2], left: i[3] } }), N = `iPhone ${name}: `;
      const pic = async n => { if (out) { await p.evaluate(() => __g.draw(0.01)); await p.screenshot({ path: `${out}/install-${width}-${n}.png` }); } };
      ok(N + 'the phone says what is covered', (await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;padding:var(--t) var(--r) var(--b) var(--l)'; document.body.append(d); const q = getComputedStyle(d).padding; d.remove(); return q; })).includes('px'), 'no');
      const check = async (what, roots) => { const w = await wrong(p, i, roots); ok(N + what + ' is clear of the edges', !w.length, w.join(' | ')); };
      ok(N + 'the picture fills the screen', await p.evaluate(() => { const q = document.getElementById('view').getBoundingClientRect(); return q.left === 0 && q.top === 0 && q.right === innerWidth && q.bottom === innerHeight; }));
      ok(N + 'home screen button', await seen(p)); await check('start screen', '#menu > *, #picks button'); ok(N + 'start screen does not spill', await p.evaluate(() => { const m = document.getElementById('menu'); return m.scrollWidth <= m.clientWidth + 1; })); await pic('menu');
      await p.locator('#install').scrollIntoViewIfNeeded(); await p.tap('#install'); ok(N + 'shows how', await p.evaluate(() => how.open)); await check('how to', '#how'); ok(N + 'how to fits without scrolling', await p.evaluate(() => how.scrollHeight <= how.clientHeight + 1)); await pic('how');
      await p.tap('#how button'); ok(N + 'and closes', !(await p.evaluate(() => how.open)));
      await p.evaluate(async () => { const g = __g, $ = i => document.getElementById(i); g.shots = false; g.radio.on = false; await g.begin('camp2'); g.busy = false; g.sim(0.03); g.frame(0.01); $('toast').classList.remove('on'); $('keys').classList.remove('on'); $('nh').textContent = 'Camp 2'; $('nb').textContent = 'Two cliffs below you. The way goes between them.'; $('note').classList.add('on'); document.body.toggleAttribute('data-still', true); $('cap').textContent = 'Keep left of the rocks and hold that line until the snow opens out below you.'; $('cap').classList.add('on'); });
      await p.waitForTimeout(700); await check('playing', '#nums, #where, #line, #btns button, #bpause, #note, #cap'); await pic('play');
      for (const [st, what] of [['pause', '#pause'], ['map', '#mapback, #zoom button'], ['done', '#done, #zoom button']]) { await p.evaluate(v => { const c = i => document.getElementById(i).click(); if (v === 'pause') c('bpause'); else if (v === 'map') { c('resume'); c('bmap'); } else { c('mapback'); __g.finish(); } }, st); if (st === 'done') ok(N + 'the figures and both buttons fit', await p.evaluate(() => { const d = document.getElementById('done'); return d.scrollHeight <= d.clientHeight + 1 && [...d.querySelectorAll('button')].filter(b => b.offsetWidth).length === 2; }), await p.locator('#done').innerText()); await check(st, what); await pic(st); }
    }),
    (async () => {
      const p = await open({ viewport: { width: 412, height: 915 } }); ok('Android: no button until the phone offers', !(await seen(p)));
      const offer = () => p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.asked = (window.asked || 0) + 1; return { outcome: 'accepted' }; }; dispatchEvent(e); return e.defaultPrevented; });
      ok('Android: takes the offer', await offer()); ok('Android: then there is a button', await seen(p)); if (out) await p.screenshot({ path: `${out}/install-android.png` });
      await p.tap('#install'); ok('Android: it asks the phone, once', (await p.evaluate(() => window.asked)) === 1 && !(await p.evaluate(() => how.open)) && !(await seen(p))); await offer(); ok('Android: it comes back if he said no', await seen(p)); await p.evaluate(() => dispatchEvent(new Event('appinstalled'))); ok('Android: and goes once it is there', !(await seen(p)));
    })(),
    (async () => { const p = await open({ viewport: { width: 393, height: 852 }, userAgent: IPHONE }, () => Object.defineProperty(navigator, 'standalone', { value: true })); ok('iPhone from the home screen: no button', !(await seen(p))); })(),
    (async () => { const p = await open({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false }); await p.evaluate(() => dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))); ok('computer: no button', !(await seen(p))); })(),
  ]);
  await b.close(); console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
