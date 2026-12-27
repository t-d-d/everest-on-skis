// the opening: a tap, the flight over the mountain with sound, and the start screen, on every descent: node test/opening.js [folder for pictures]
const { serve, browser, offline, ready } = require('./lib'), out = process.argv[2];
let bad = 0;
const ok = (what, good, more = '') => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', what, more); };
(async () => {
  const s = serve(), b = await browser('--autoplay-policy=user-gesture-required'), days = (await import('../mountains/index.js')).default.flatMap(m => m.descents.map(d => d.k));
  const open = async (day, o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, ...o }), p = await c.newPage(); p.on('pageerror', e => ok(day + ' ' + e.message, false)); await offline(p); await p.addInitScript(() => { if (!window.name) { sessionStorage.removeItem('chosen'); localStorage.removeItem('help'); } window.name = 'been'; const id = setInterval(() => { if (window.__g) { window.__g.manual = true; window.__g.scale = 0.3; clearInterval(id); } }, 1); }); await p.goto(s.at(day)); await ready(p); return p; };
  const at = p => p.evaluate(() => document.body.dataset.state), menu = p => p.waitForFunction(() => __g.state === 'menu', null, { timeout: 20000 });
  const todo = [
    ...days.map(day => async () => {
      const p = await open(day); await p.waitForFunction(() => __g.state === 'wait');
      ok(day + ': waits for a tap', (await at(p)) === 'wait' && (await p.locator('#tap').isVisible())); if (out) { await p.evaluate(() => __g.frame(0.01)); await p.screenshot({ path: `${out}/opening-${day}.png` }); }
      await p.touchscreen.tap(200, 400); await p.waitForFunction(() => __g.state === 'fly', null, { timeout: 5000 });
      const r = await p.evaluate(async () => {
        const g = __g, F = g.flight(), C = g.cam3, look = () => { C.updateMatrixWorld(); const e = C.matrixWorld.elements; return [C.position.x, C.position.y, C.position.z, -e[8], -e[9], -e[10]]; }, dt = 1 / 30, angle = (a, b) => Math.acos(Math.min(1, a[3] * b[3] + a[4] * b[4] + a[5] * b[5])) * 57.3; let clear = 1e9, turn = 0, jerk = 0, was = look(), w0 = 0, near = 1e9; const { flyCam } = await import('/game/fly.js'), { final } = await import('/game/picture.js'), light = [], expose = () => { g.draw(0.001); light.push(final.uniforms.uExp.value); }; let step = 0;
        while (g.state === 'fly' && F.t < F.len - dt * 1.5) { flyCam(dt); const q = look(), w = angle(q, was) / dt; clear = Math.min(clear, q[1] - g.height(q[0], q[2], 2)); near = Math.min(near, Math.hypot(q[0] - g.PLACES[0].x, q[1] - g.height(g.PLACES[0].x, g.PLACES[0].z, 1), q[2] - g.PLACES[0].z)); turn = Math.max(turn, w); if (F.t > 0.2) jerk = Math.max(jerk, Math.abs(w - w0)); w0 = w; was = q; if (!(step++ % 15)) expose(); }
        flyCam(dt); flyCam(dt); const a = look(), lens = C.fov; await new Promise(r => setTimeout(r, 400)); g.frame(0.001); const c = look(); expose();
        return { s: F.len, clear, near, turn, jerk, gap: Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), swing: angle(a, c), lens: Math.abs(C.fov - lens), light: Math.max(...light) / Math.min(...light), state: document.body.dataset.state, menu: getComputedStyle(document.getElementById('menu')).display };
      });
      ok(day + ': flies clear of the ground', r.clear > 40, `${r.clear.toFixed(0)} m, passes the top at ${r.near.toFixed(0)} m`); ok(day + ': close over the top', r.near < 220); ok(day + ': turns gently', r.turn < 50 && r.jerk < 6, `${r.turn.toFixed(0)} deg/s, jerk ${r.jerk.toFixed(1)}`); ok(day + ': ends at the start screen without a cut', r.state === 'menu' && r.menu !== 'none' && r.gap < 20 && r.swing < 0.3 && r.lens < 0.1, `${r.gap.toFixed(1)} m, ${r.swing.toFixed(2)} deg, the lens ${r.lens.toFixed(1)} deg`); ok(day + ': equally bright all the way', r.light < 1.02, `at most ${r.light.toFixed(2)} times as bright as at its darkest`);
      return p.context();
    }),
    async () => {
      const p = await open(days[0]); await p.waitForFunction(() => __g.state === 'wait'); await p.touchscreen.tap(200, 400); await p.waitForTimeout(500); ok('one tap begins it, and does not skip it too', (await at(p)) === 'fly');
      ok('there is sound', await p.evaluate(async () => { const { snd } = await import('/game/voice.js'); return snd.on && snd.c.state === 'running'; })); await p.touchscreen.tap(200, 400); await menu(p); await p.waitForTimeout(900); ok('a second tap skips it', await p.evaluate(() => __g.fade > 0.95));
const picks = () => p.evaluate(() => [...document.querySelectorAll('#picks button')].map(b => b.innerText.split('\n')[0] + (b.classList.contains('first') ? '*' : '')).join(' | '));
      ok('the starts go from the top down, with the easiest marked', (await picks()) === 'Summit, full run | South Summit | The Balcony | South Col | Camp 2* | Camp 1', await picks()); const help = () => p.evaluate(() => [__g.talk, __g.show, document.getElementById('g2').checked].join()); ok('a new player has the radio and the path', (await help()) === 'true,true,true', await help()); await p.tap('#bset'); await p.waitForTimeout(500); await p.tap('label[for=g2]'); await p.tap('#bset'); ok('and can turn the path off', (await help()) === 'true,false,false'); if (out) { await p.evaluate(() => { __g.scale = 1; __g.resize(); __g.frame(0.01); }); await p.screenshot({ path: `${out}/opening-menu.png` }); }
      await Promise.all([p.waitForEvent('load'), p.tap(`label[for=d-${days[1]}]`)]); await ready(p); await p.waitForTimeout(300); ok('no flight when he changes descent', (await at(p)) === 'menu'); await p.evaluate(() => (__g.shots = false)); await p.locator('#picks button').first().tap(); await p.waitForFunction(() => __g.state === 'play' && !__g.busy, null, { timeout: 20000 }); await p.evaluate(() => __g.menu()); await p.goto(s.at(days[0]).replace('#', '?again#')); await ready(p); ok('the path stays off the next time', (await help()) === 'true,false,false', await help()); ok('and not once he has skied', !(await picks()).includes('*'), await picks());
      return p.context();
    },
    async () => { const p = await open(days[0], { reducedMotion: 'reduce' }); await p.waitForTimeout(300); ok('no flight for those who asked for less movement', (await at(p)) === 'menu'); return p.context(); },
  ];
  // Two at a time, each closed when it is done: a game left open goes on drawing, and with all of them open the slowest to load never got its turn
  const turn = async () => { for (let f; (f = todo.shift()); ) { const c = await f(); await c?.close(); } };
  await Promise.all([turn(), turn()]);
  await b.close(); console.log(bad ? 'FAILED' : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
