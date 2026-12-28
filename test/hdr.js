// The HDR trial: node test/hdr.js. Off until chosen, and then only the sunlit snow and the glints go past white; everything else is as WebGL drew it. If WebGPU fails, the normal picture is back
// There is no such screen here, and the browser's own software WebGPU cannot show a canvas, so the page is told it has the one, and the last picture goes to a texture that can be read back
const { serve, browser, offline, ready, pretend, WEBGPU } = require('./lib');
let bad = 0; const ok = (what, good, more = '') => { console.log(good ? 'ok  ' : 'FAIL', what, more); if (!good) bad = 1; };
const read = async () => {
  const t = window.shown, w = t.width, h = t.height, row = Math.ceil((w * 8) / 256) * 256, B = window.dev.createBuffer({ size: row * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), e = window.dev.createCommandEncoder(); e.copyTextureToBuffer({ texture: t }, { buffer: B, bytesPerRow: row }, [w, h]); window.dev.queue.submit([e.finish()]); await B.mapAsync(GPUMapMode.READ);
  const v = new DataView(B.getMappedRange()), half = x => { const e = (x >> 10) & 31, f = x & 1023; return (x >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : f * 2 ** -24); }; let most = 0, past = 0, off = 0, dark = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = half(v.getUint16(y * row + x * 8 + 2, true)), i = (y * w + x) * 4, was = window.drawn[i + 1] / 255; most = Math.max(most, q); if (q > 1.02) past++; if (window.drawn[i + 3] === 255) { dark++; off = Math.max(off, Math.abs(q - was)); } }
  return { most, past: past / w / h, dark: dark / w / h, off };
};
(async () => {
  const s = serve(), b = await browser(...WEBGPU), open = async before => {
    const c = await b.newContext({ viewport: { width: 390, height: 600 } }), p = await c.newPage(); p.on('pageerror', e => ok('no error ' + e.message, false)); await offline(p); await p.addInitScript(pretend); if (before) await p.addInitScript(before); await p.goto(s.at('bargiel&debug')); await ready(p); return p; };
  const off = await open(); await off.evaluate(() => __g.frame(0.01)); ok('off until it is chosen', !(await off.evaluate(() => document.getElementById('bright') || window.shown)));
  ok('there is a switch for it in the settings', (await off.locator('#hdr').count()) === 1 && !(await off.locator('#hdr').isChecked()));
  await off.evaluate(async () => { const g = __g; g.stats = { dist: 0, falls: 0 }; g.state = 'play'; g.busy = false; for (let i = 0; i < 300; i++) g.clock(16.7); g.menu(); }); ok('says how fast the last run was', /60 pictures a second on average.*Slowest: 60, at [\d,]+ m/.test(await off.locator('#ran').textContent()));
  await Promise.all([off.waitForEvent('load'), off.evaluate(() => document.getElementById('hdr').click())]); await ready(off); ok('the switch turns it on', await off.evaluate(() => document.getElementById('hdr').checked && !!document.getElementById('bright'))); await off.close();
  const p = await open(() => (localStorage.hdr = '1')); await p.waitForFunction(() => document.getElementById('bright')); ok('asks for the bright range', (await p.evaluate(() => window.asked)) === 'extended');
  const at = d => p.evaluate(async d => { const g = __g, { go } = await import('/test/inside/helpers.js'); g.shots = false; go(d, false, 1, 0); g.camSnap(); g.sunStep(true); g.settle(20); for (let i = 0; i < 3; i++) g.frame(1e-4); }, d).then(() => p.evaluate(read));
  const sun = await at(3692), shade = await at(7354), say = r => `up to ${r.most.toFixed(2)}, ${(r.past * 100).toFixed(0)}% past white, ${(r.dark * 100).toFixed(0)}% untouched and at most ${r.off.toFixed(3)} off`;
  ok('snow in the sun goes past white', sun.most > 1.1 && sun.most < 2.1 && sun.past > 0.1, say(sun)); ok('the shade is as it was', shade.past < sun.past / 2 && shade.dark > 0.4 && shade.off < 0.01, say(shade));
  await at(3692); await p.evaluate(async () => { const g = __g, { U } = await import('/game/light.js'), C = g.cam3, u = U.uSun.value; C.up.set(0, 1, 0); C.lookAt(C.position.x + u.x * 100, C.position.y + u.y * 100, C.position.z + u.z * 100); C.updateMatrixWorld(); g.settle(4); g.draw(1e-4); });
  const disc = await p.evaluate(async () => { const t = window.shown, i = (Math.floor(t.height / 2) * t.width + Math.floor(t.width / 2)) * 4; return [...window.drawn.slice(i, i + 4)]; }), glare = await p.evaluate(read); ok('the sun itself is the brightest of all, and not black', Math.min(...disc.slice(0, 3)) > 240 && disc[3] > 100 && glare.most > 1.7 && glare.most < 2.1, `${disc}, up to ${glare.most.toFixed(2)}`);
  const lost = await p.evaluate(async () => { window.dev.destroy(); await new Promise(r => setTimeout(r, 300)); __g.frame(0.01); const { HDR } = await import('/game/hdr.js'), gl = document.getElementById('view').getContext('webgl2'), q = new Uint8Array(4); __g.draw(0.001); gl.readPixels(200, 100, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); return { gone: !document.getElementById('bright'), live: HDR.live.value, solid: q[3] }; });
  ok('if it fails, the normal picture is back', lost.gone && !lost.live && lost.solid === 255, JSON.stringify(lost));
  await b.close(); s.close(); process.exit(bad);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
