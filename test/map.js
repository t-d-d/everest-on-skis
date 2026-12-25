// the map by touch: pinch, two-finger slide, one-finger turn, zoom buttons, and lines hidden behind mountains: node test/map.js [picture.png]
const { serve, browser, offline } = require('./lib');
(async () => {
  const site = serve();
  const b = await browser('--autoplay-policy=no-user-gesture-required'); let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, x); bad += !c; };
  const p = await b.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true }); p.on('pageerror', e => ok(e.message, false)); await offline(p); await p.goto(site.url + '#debug'); await p.waitForFunction(() => window.__g && __g.ready, null, { timeout: 60000 });
  await p.evaluate(async () => { __g.shots = false; __g.manual = true; __g.scale = .3; __g.resize(); await __g.begin('camp2'); document.getElementById('bmap').click(); }); const c = await p.context().newCDPSession(p), touch = (type, a) => c.send('Input.dispatchTouchEvent', { type, touchPoints: a.map(([x, y], id) => ({ x, y, id })) });
  const fr = n => p.evaluate(n => { for (let i = 0; i < n; i++) __g.frame(.1); }, n), look = () => p.evaluate(() => ({ z: __g.zoom, state: __g.state, cam: __g.cam3.position.toArray(), dir: __g.cam3.rotation.y, near: __g.height && __g.cam3.position.distanceTo(__g.skier.p), scale: visualViewport.scale })), two = async (A, B, n = 6) => { await touch('touchStart', [A[0]]); await touch('touchStart', A); for (let i = 1; i <= n; i++) { await touch('touchMove', A.map((q, k) => q.map((v, j) => v + (B[k][j] - v) * i / n))); await fr(1); } await touch('touchEnd', []); };
  await fr(1); const a = await look(); ok('zoom buttons show', await p.locator('#zin').isVisible());
  await two([[170, 380], [220, 420]], [[60, 280], [330, 520]]); const z1 = await look(); ok('spreading two fingers zooms in', z1.z < .4 && z1.scale === 1, a.z + ' to ' + z1.z.toFixed(2));
  await two([[120, 400], [220, 400]], [[220, 400], [320, 400]]); const s1 = await look(); ok('two fingers together slide it', Math.abs(s1.z - z1.z) < .05 && Math.hypot(s1.cam[0] - z1.cam[0], s1.cam[2] - z1.cam[2]) > 200, Math.round(Math.hypot(s1.cam[0] - z1.cam[0], s1.cam[2] - z1.cam[2])) + ' m');
  await two([[60, 280], [330, 520]], [[185, 390], [205, 410]]); const z2 = await look(); ok('pinching zooms out again', z2.z > .9, z2.z.toFixed(2));
  await touch('touchStart', [[100, 400]]); await touch('touchMove', [[220, 400]]); await touch('touchEnd', []); await fr(1); const t1 = await look(); ok('one finger still turns it, zoom unchanged', Math.hypot(t1.cam[0] - z2.cam[0], t1.cam[2] - z2.cam[2]) > 800 && t1.z === z2.z);
  for (let i = 0; i < 4; i++) await p.locator('#zin').click(); await fr(9); const z3 = await look(); ok('the + button closes in on the skier', z3.z < .25 && z3.near < 3000, Math.round(z3.near) + ' m away'); if (process.argv[2]) { await fr(12); await p.screenshot({ path: process.argv[2] }); }
  for (let i = 0; i < 5; i++) await p.locator('#zout').click(); await fr(9); ok('the − button goes back out', (await look()).z > 1);
  await p.locator('#mapback').click(); ok('back to skiing', (await look()).state === 'play' && !(await p.locator('#zin').isVisible()));
  console.log(bad ? 'FAILED ' + bad : 'passed'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log(e.message); process.exit(1); });
