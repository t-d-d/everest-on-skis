// the page that lists the mountains, and that each of them is a game of its own: node test/home.js [folder for pictures]
const { serve, browser, offline, ready } = require('./lib'), out = process.argv[2];
let bad = 0;
const ok = (what, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, more); };
const SIZES = [[320, 568], [360, 740], [390, 844], [667, 375], [844, 390], [820, 1180], [1440, 900]];

(async () => {
  const s = serve(), b = await browser(), all = (await import('../mountains/index.js')).default, listed = all.filter(m => !m.hidden); // a hidden one is reached only by its address
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...o }), p = await c.newPage(); p.on('pageerror', e => ok(e.message, false)); await offline(p); await p.addInitScript(() => { const id = setInterval(() => { if (window.__g) { __g.scale = 0.1; clearInterval(id); } }, 1); }); return p; };
  const left = [...all], game = async m => {
    const p = await open({ reducedMotion: 'reduce' }), N = m.name + ': '; await p.goto(m.hidden ? s.url + m.k + '/' : s.url); if (!m.hidden) await p.tap(`a[href="${m.k}/"]`); await p.waitForURL('**/' + m.k + '/'); await ready(p);
    const r = await p.evaluate(async () => { const at = q => document.querySelector(q), get = async u => { const r = await fetch(u); return r.ok ? r : null; }, link = at('link[rel=manifest]').href, man = await (await get(link))?.json(), dead = [];
      for (const u of [at('link[rel=icon]').href, at('link[rel=apple-touch-icon]').href, ...man.icons.map(i => new URL(i.src, link).href), new URL(at('meta[property="og:image"]').content).pathname.replace(/^\/[^/]+/, '')]) if (!(await get(u))) dead.push(u);
      return { title: document.title, heads: [...new Set([...document.querySelectorAll('#menu h1, #load h1')].map(h => h.textContent))].join(), man, dead, runs: [...document.querySelectorAll('#which input')].map(i => i.id.slice(2)), shown: at('#which').offsetHeight > 0, stage: at('#menu .stage')?.textContent ?? '', about: at('meta[name=description]').content }; });
    ok(N + 'its own name everywhere', r.title === m.name + ' on skis' && r.heads === r.title && r.man.name === r.title && r.man.short_name === m.name, r.title); ok(N + 'its own icon and picture, all there', !r.dead.length && r.man.icons.every(i => i.src.includes(m.k)), r.dead.join(' ')); ok(N + 'described', r.about.startsWith(m.about) && r.stage === (m.stage ?? ''));
    ok(N + 'only its own descents, and none to choose if there is one', m.descents.length > 1 ? r.shown && r.runs.join() === m.descents.map(d => d.k).join() : !r.shown, r.runs.join());
    if (out) { await p.waitForTimeout(900); await p.evaluate(() => { __g.scale = 1; __g.resize(); }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/home-${m.k}.png` }); }
    // left behind, it lets go of the graphics memory, which the next one needs; come back to, it starts again
    if (m === all[0]) { const [, lost] = await Promise.all([p.waitForEvent('load'), p.evaluate(() => { const gl = document.getElementById('view').getContext('webgl2'), was = gl.isContextLost(); dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); const now = gl.isContextLost(); dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); return !was && now; })]); ok('left behind, it frees its graphics memory, and starts again if he comes back', lost); return p.context().close(); }
    await p.locator('#all').tap(); await p.waitForURL(s.url); ok(N + 'and back to all of them', await p.locator('a.m').count() === listed.length); await p.context().close();
  };
  await Promise.all([
    (async () => {
      const p = await open(); let bytes = 0; const asked = []; p.on('response', async r => { asked.push(r.url()); bytes += (await r.body().catch(() => '')).length; });
      await p.goto(s.url); await p.waitForTimeout(500);
      const cards = await p.evaluate(() => [...document.querySelectorAll('a.m')].map(a => [a.getAttribute('href'), a.querySelector('b').textContent, a.querySelector('.stage')?.textContent ?? '', a.querySelector('img').naturalWidth > 0]));
      ok('every mountain that is not hidden is there, in order', cards.map(c => c.slice(0, 3).join()).join(' ') === listed.map(m => [m.k + '/', m.name, m.stage ?? ''].join()).join(' '), cards.map(c => c[1]).join(', ')); ok('each with its picture', cards.every(c => c[3]));
      ok('it is light, and none of the game is fetched', bytes < 1.5e6 && !asked.some(u => /\/game\/|three/.test(u)), Math.round(bytes / 1000) + ' kB');
      for (const [width, height] of SIZES) { await p.setViewportSize({ width, height }); await p.waitForTimeout(150);
        const r = await p.evaluate(() => { const R = e => e.getBoundingClientRect(), A = [...document.querySelectorAll('a.m')]; return { spill: document.documentElement.scrollWidth > innerWidth, below: A.filter(a => R(a).bottom > innerHeight + 1).length, cut: A.filter(a => [...a.querySelectorAll('b, i, .stage')].some(e => { const q = R(e), z = R(a); return q.width && (q.left < z.left || q.right > z.right || q.top < z.top || q.bottom > z.bottom || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'); })).map(a => a.innerText), small: A.filter(a => R(a).height < 90 || R(a).width < 130).length, over: (() => { const h = R(document.querySelector('header')); return A.some(a => [...a.querySelectorAll('b, i')].some(e => { const q = R(e); return q.top < h.bottom && q.bottom > h.top && q.left < h.right && q.right > h.left; })); })() }; });
        ok(`${width}x${height}: all to be seen at once, nothing cut off or in the way`, !r.spill && !r.below && !r.cut.length && !r.small && !r.over, JSON.stringify(r)); if (out) await p.screenshot({ path: `${out}/home-${width}.png` }); }
    })(),
    ...[0, 1].map(async () => { for (let m; (m = left.shift()); ) await game(m); }),
    (async () => { // addresses from before each mountain had a page
      const p = await open(); for (const m of all) for (const d of m.descents) { await p.goto(s.url + 'manifest.webmanifest'); await p.goto(s.url + '#' + d.k); await p.waitForURL(`**/${m.k}/#${d.k}`, { timeout: 8000 }).catch(() => 0); ok('an old link to ' + d.k, p.url().endsWith(`/${m.k}/#${d.k}`), p.url()); }
    })(),
  ]);
  await b.close(); console.log(bad ? 'FAILED ' + bad : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
