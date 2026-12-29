// Every kind of ground on one sheet, to be looked at: rows, teeth, grids, herringbone and blotches give a made-up mountain away, and no number finds them all. Each is photographed straight on from several distances, and so is a ski track from close by.
//   node test/look.js sheets/                 every descent, two at a time, a sheet each. About five minutes
//   node test/look.js sheets/ bargiel2018     one descent
//   node test/look.js looked [descent]        once somebody has looked at them and is content: writes it down in looked.json. Until then rules.mjs fails
// The number on each picture says how much it is like itself when moved, times how strong it is. It only says where to look first: a saw-toothed crevasse came to 9, but so can a harmless long edge
const fs = require('fs'), path = require('path'), { serve, browser, offline, ready } = require('./lib');
const AWAY = [30, 60, 200, 600, 2500], CLOSE = [2.5, 6];
const args = process.argv.slice(2), looked = args[0] === 'looked', out = args.find(a => a.includes('/')), names = args.filter(a => !a.includes('/') && a !== 'looked');
if (!looked && !out) { console.log('Say where to put the sheets: node test/look.js sheets/'); process.exit(1); }

// Runs in the page. The best places for each kind of ground: a wide, even stretch of it, in the sun if there is one
async function places() {
  const g = __g, I = await import('/game/core.js'), { iceAt, carvedAt } = await import('/game/cover.js'), { MOUNTAIN } = await import('/game/day.js'), { inside } = await import('/game/map.js'), { U } = await import('/game/light.js'), S = U.uSun.value, T = MOUNTAIN.top, best = {};
  const up = (x, z, y) => { const e = 60, a = (g.height(x + e, z, 1) - g.height(x - e, z, 1)) / (2 * e), b = (g.height(x, z + e, 1) - g.height(x, z - e, 1)) / (2 * e), l = Math.hypot(a, b, 1); return [-a / l, 1 / l, -b / l]; };
  for (let i = 0; i < 7000; i++) {
    const x = T.x + (((i * 0.7548777) % 1) - 0.5) * 9000, z = T.z + (((i * 0.5698403) % 1) - 0.5) * 9000; if (!inside(x, z, 6500)) continue;
    const y = g.height(x, z, 1), N = up(x, z, y), st = Math.sqrt(1 - N[1] ** 2) / N[1], sum = [0, 0, 0, 0, 0, 0, 0]; let n = 0;
    for (let a = -90; a < 91; a += 45) for (let b = -90; b < 91; b += 45) { const X = x + a, Z = z + b; [I.rockAt(X, Z), iceAt(X, Z), I.slickAt(X, Z), I.softAt(X, Z), I.crustAt(X, Z), carvedAt(X, Z), Math.abs(g.height(X, Z, 1) - y + (N[0] * a + N[2] * b) / N[1])].forEach((v, k) => (sum[k] += v)); n++; }
    const [rock, glacier, ice, soft, crust, carved, bend] = sum.map(v => v / n), snow = 1 - rock - glacier, even = (N[0] * S.x + N[1] * S.y + N[2] * S.z > 0.2 ? 0.15 : 0) - bend / 60;
    const put = (k, much, more = 0) => { if (much > 0.45 && (!best[k] || much + more + even > best[k].v)) best[k] = { v: much + more + even, at: [x, y, z], N }; };
    put('firm snow', snow - soft - ice - crust - carved / 2); put('soft snow', snow - ice, soft); put('carved snow', snow - soft, carved); put('steep snow', snow - soft / 2 - ice - crust, Math.min(st, 0.9)); put('ice', ice); put('crust', crust); put('glacier', glacier - rock); if (st < 0.7) put('rock', rock); if (st > 1) put('rock wall', rock);
  }
  return best;
}
// Runs in the page. A track across the slope there, as his skis would leave it
async function ski({ at, N }) {
  const { lay, layEnd, TR } = await import('/game/track.js'), { floor, normal } = await import('/game/core.js'), l = Math.hypot(N[0], N[2]) || 1, fx = -N[2] / l, fz = N[0] / l; layEnd();
  for (let s = -9; s < 9; s += 0.4) { const x = at[0] + fx * s, z = at[2] + fz * s; lay({ x, y: floor(x, z), z }, normal(x, z), fx, fz, { lies: 0.15, deep: 0.16 }, 0); } TR.show();
}
// Runs in the page. Takes the picture and scores it
async function look({ at, N, d }) {
  const g = __g, C = g.cam3, { setFov, R } = await import('/game/render.js'), n = 512, gl = R.getContext();
  const put = () => { C.position.set(at[0] + N[0] * d, at[1] + N[1] * d, at[2] + N[2] * d); if (N[1] > 0.98) C.up.set(0, 0, -1); else C.up.set(0, 1, 0); C.lookAt(...at); setFov(40, d > 100 ? 25 : 1); C.updateMatrixWorld(); };
  g.scale = 1; g.resize(); g.fade = 1; put(); g.settle(60); for (let i = 0; i < 3; i++) { put(); g.draw(0.001); }
  const px = new Uint8Array(n * n * 4); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); let a = new Float32Array(n * n); for (let k = 0; k < n * n; k++) a[k] = px[k * 4] * 0.3 + px[k * 4 + 1] * 0.59 + px[k * 4 + 2] * 0.11;
  const blur = (s, r) => { for (const [st, os] of [[1, n], [n, 1]]) for (let t = 0; t < 2; t++) { const b = new Float32Array(n * n); for (let j = 0; j < n; j++) { let v = 0; const q = i => s[j * os + Math.max(0, Math.min(n - 1, i)) * st]; for (let i = -r; i <= r; i++) v += q(i); for (let i = 0; i < n; i++) { b[j * os + i * st] = v / (2 * r + 1); v += q(i + r + 1) - q(i - r); } } s = b; } return s; };
  const wide = blur(a, 20); a = a.map((v, k) => v - wide[k]); let sd = 0; for (const v of a) sd += v * v; sd = Math.sqrt(sd / a.length); if (sd < 0.25) return { score: 0, sd }; // nothing to see at all
  const near = blur(a.map(v => v * v), 20); a = a.map((v, k) => (v / Math.sqrt(near[k] + sd * sd * 0.05)) * sd); // evened out, or one strong edge between sun and shade outweighs all the rest
  // how alike the picture is to itself at every shift, by way of its waves
  const M = 1024, wave = (re, im, back) => { const L = 10, tr = new Float32Array(M), ti = new Float32Array(M), one = (o, st) => { for (let i = 0; i < M; i++) { let r = 0; for (let b = 0; b < L; b++) r |= ((i >> b) & 1) << (L - 1 - b); tr[r] = re[o + i * st]; ti[r] = im[o + i * st]; } for (let s = 2; s <= M; s *= 2) { const h = s / 2, w = ((back ? 2 : -2) * Math.PI) / s; for (let k = 0; k < h; k++) { const c = Math.cos(w * k), q = Math.sin(w * k); for (let i = k; i < M; i += s) { const x = tr[i + h] * c - ti[i + h] * q, y = tr[i + h] * q + ti[i + h] * c; tr[i + h] = tr[i] - x; ti[i + h] = ti[i] - y; tr[i] += x; ti[i] += y; } } } for (let i = 0; i < M; i++) { re[o + i * st] = tr[i]; im[o + i * st] = ti[i]; } }; for (let j = 0; j < M; j++) one(j * M, 1); for (let i = 0; i < M; i++) one(i, M); };
  const self = f => { const re = new Float32Array(M * M), im = new Float32Array(M * M); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) re[j * M + i] = f(i, j); wave(re, im); for (let k = 0; k < M * M; k++) { re[k] = re[k] ** 2 + im[k] ** 2; im[k] = 0; } wave(re, im, true); return re; };
  const win = i => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n), A = self((i, j) => Math.max(-4 * sd, Math.min(4 * sd, a[j * n + i])) * win(i) * win(j)), W = self((i, j) => win(i) * win(j)), at2 = (x, y) => { const k = ((y + M) % M) * M + ((x + M) % M); return ((A[k] / W[k]) * W[0]) / A[0]; };
  // the highest peak away from the middle, against the average round it
  const V = new Float32Array(M * M); for (let y = -256; y < 257; y++) for (let x = -256; x < 257; x++) V[((y + M) % M) * M + ((x + M) % M)] = at2(x, y);
  const v2 = (x, y) => V[((y + M) % M) * M + ((x + M) % M)]; let top = { p: 0 };
  for (let y = 0; y < 190; y++) for (let x = -190; x < 190; x++) { const r = Math.hypot(x, y); if (r < 14 || r > 190) continue; const v = v2(x, y); if (v < 0.1 || v < top.p) continue; let peak = true; for (let b = -4; b < 5 && peak; b++) for (let a = -4; a < 5; a++) if (v2(x + a, y + b) > v) { peak = false; break; } if (!peak) continue; let s = 0, w = 0; for (let b = -30; b < 31; b += 2) for (let a = -30; a < 31; a += 2) { const g = Math.exp(-(a * a + b * b) / 200); s += g * v2(x + a, y + b); w += g; } const p = v - Math.max(0, s / w); if (p > top.p) top = { p, r }; }
  return { score: top.p * sd, fit: top.p, sd, every: ((top.r ?? 0) * 2 * d * Math.tan(0.349)) / n };
}

(async () => {
  const all = (await import('../mountains/index.js')).default.flatMap(m => m.descents.map(d => d.k)), todo = names.length ? names : all; let bad = 0;
  if (looked) { const { drawn, LOOKED } = await import('./drawn.mjs'), was = fs.existsSync(LOOKED) ? JSON.parse(fs.readFileSync(LOOKED)) : {}; fs.writeFileSync(LOOKED, JSON.stringify(Object.fromEntries(all.filter(k => names.length === 0 || names.includes(k) || was[k]).map(k => [k, todo.includes(k) ? drawn(k) : was[k]])), null, 2) + '\n'); console.log('written down for ' + todo.join(', ')); return; }
  const s = serve(), b = await browser();
  fs.mkdirSync(out, { recursive: true });
  const one = async day => {
    const p = await b.newPage({ viewport: { width: 512, height: 512 } }), t = Date.now(), rows = []; p.on('pageerror', e => { bad++; console.log('FAIL', day, e.message); }); p.on('console', m => { if (m.type() === 'error' && /Shader/.test(m.text())) { bad++; console.log('FAIL', day, 'not drawn at all:', m.text().slice(0, 600)); } }); await offline(p);
    await p.addInitScript(() => { sessionStorage.removeItem('chosen'); const id = setInterval(() => { if (window.__g) { window.__g.manual = true; clearInterval(id); } }, 1); });
    await p.goto(s.at(day + '&debug')); await ready(p); await p.waitForFunction(() => __g.state === 'wait'); await p.addStyleTag({ content: 'body > :not(#view){display:none!important} body::before{display:none!important}' });
    const spots = await p.evaluate(places), run = look;
    const views = Object.entries(spots).map(([kind, s]) => [kind, s, AWAY]), snow = spots['soft snow'] ?? spots['firm snow']; if (snow) { views.push(['his track', snow, CLOSE]); } // a track is grooves side by side, so it is always like itself: it is on the sheet to be looked at, and not scored
    for (const [kind, { at, N }, away] of views) for (const d of away) { if (away === CLOSE && d === CLOSE[0]) await p.evaluate(ski, snow); const r = await p.evaluate(run, { at, N, d }); const pic = (await p.screenshot({ type: 'jpeg', quality: 85 })).toString('base64'); rows.push({ kind, d, ...r, pic }); }
    console.log(`== ${day} (${Math.round((Date.now() - t) / 1000)} s): ${Object.keys(spots).join(', ')}`); for (const r of rows.filter(r => r.kind !== 'his track').sort((x, y) => y.score - x.score).slice(0, 3)) console.log(`   look first at ${r.kind} from ${r.d} m: ${r.score.toFixed(1)}, every ${(r.every ?? 0).toFixed(1)} m`);
    { const q = await b.newPage({ viewport: { width: AWAY.length * 420, height: 800 } }); await q.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${AWAY.length},420px);font:14px sans-serif}div{position:relative}img{width:416px;display:block}b{position:absolute;left:4px;top:4px;background:#fffc;padding:2px 5px}</style>` + rows.map(r => `<div><img src="data:image/jpeg;base64,${r.pic}"><b>${r.kind}, ${r.d} m: ${r.score.toFixed(2)}</b></div>`).join('')); await q.screenshot({ path: path.join(out, `ground-${day}.jpg`), type: 'jpeg', quality: 85, fullPage: true }); await q.close(); }
    await p.close();
  };
  await Promise.all([0, 1].map(async () => { while (todo.length) await one(todo.shift()); }));
  await b.close(); console.log(bad ? `${bad} FAILED` : `Now look at each sheet in ${out}, then: node test/look.js looked`); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
