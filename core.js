// Terrain data + the one height() function that both physics and rendering use.
// World units are metres. x = east, z = south, y = altitude. Origin = UTM45N 490692E 3096692N.
export const NEAR = { n: 2048, size: 16384, res: 8 }, FAR = { n: 1536, size: 98304, res: 64 };
export const T = {};

async function pixels(url, tick) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = await r.blob(); tick(b.size);
  const im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = typeof document === 'undefined' ? new OffscreenCanvas(im.width, im.height) : Object.assign(document.createElement('canvas'), { width: im.width, height: im.height });
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, c.width, c.height).data;
}
// the big height grids are stored as the difference from a guess made from the three neighbours before each point (tools/pack.py), which halves the download
function unpack(d, w, k, o) { const n = d.length / 4, h = new Float32Array(n), a = new Uint16Array(w); let l = 0, c = 0; for (let i = 0; i < n; i++) { const x = i % w, z = d[i * 4] * 256 + d[i * 4 + 1]; if (!x) l = c = 0; const u = a[x]; a[x] = l + u - c + (z & 1 ? -(z + 1) >> 1 : z >> 1); l = a[x]; c = u; h[i] = l / k + o; } return h; }

export async function load(tick) {
  const A = new URL('assets/', import.meta.url).href;
  const lw = await fetch(A + 'low.json').then(r => r.json()), [ip, nh, fh, nm, fm, nc, rt, rp, rg, wp, wj, fp, fj, ep, ej, ...lp] = await Promise.all([
    pixels(A + 'ice.webp', tick), pixels(A + 'near_h.webp', tick), pixels(A + 'far_h.webp', tick), pixels(A + 'near_m.webp', tick),
    pixels(A + 'far_m.webp', tick), pixels(A + 'near_c.png', tick), fetch(A + 'routes.json').then(r => r.json()),
    pixels(A + 'ridge.webp', tick), fetch(A + 'ridge.json').then(r => r.json()),
    pixels(A + 'wall.webp', tick), fetch(A + 'wall.json').then(r => r.json()),
    pixels(A + 'face.webp', tick), fetch(A + 'face.json').then(r => r.json()),
    pixels(A + 'east.webp', tick), fetch(A + 'east.json').then(r => r.json()), ...lw.map(l => pixels(A + l.f.replace('.png', '.webp'), tick))]);
  T.ice = unpack(ip, 1024, 100, -16); // real icefall shapes, measured from film and joined into a sheet that repeats every 768 m
  T.near = unpack(nh, NEAR.n, 7, 0); T.far = unpack(fh, FAR.n, 7, 0); T.nm = nm; T.fm = fm; T.nc = nc; T.routes = rt;
  const k = rg.w * rg.h; rg.dl = new Float32Array(k); rg.rk = new Uint8Array(k); for (let i = 0; i < k; i++) { rg.dl[i] = (rp[i * 4] * 256 + rp[i * 4 + 1]) / 150 - 200; rg.rk[i] = rp[i * 4 + 2]; } T.ridge = rg; rg.path.unshift([1950.4, 799.2], [1949.9, 801.2], [1949.5, 803]); // the film's marks for the footpath begin just below the top
  { const w = rg.w, n = rg.h, d = rg.dl; rg.cv = new Float32Array(k); for (let j = 6; j < n - 6; j++) for (let i = 6; i < w - 6; i++) { const q = j * w + i; let s = 0; for (const [a, b] of [[3, 0], [-3, 0], [0, 3], [0, -3], [6, 0], [-6, 0], [0, 6], [0, -6]]) s += d[q + b * w + a]; rg.cv[q] = Math.max(-.4, Math.min(.8, (s / 8 - d[q]) * .8)); } } // hollows, which are shaded
  T.low = lw.map((l, i) => { // further down: patches measured from film. Top half of each picture is height and rock, bottom half how far to trust it
    const d = lp[i], k = l.w * l.h; l.dl = new Float32Array(k); l.rk = new Uint8Array(k); l.own = new Uint8Array(k); for (let q = 0; q < k; q++) { l.dl[q] = (d[q * 4] * 256 + d[q * 4 + 1]) / 200 - 160; l.rk[q] = d[q * 4 + 2]; l.own[q] = d[(q + k) * 4]; } l.X = l.x + (l.w - 1.01) * l.step; l.Z = l.z + (l.h - 1.01) * l.step; return l;
  });
  wallInit(wp, wj); wallInit(fp, fj); wallInit(ep, ej);
  for (const p of rg.lip) { // and under the overhanging snow, as far in as it reaches
    let dp = 9; for (const q of rg.path.slice(3)) dp = Math.min(dp, Math.hypot(q[0] - p[0], q[1] - p[2])); const r = Math.min(2.2, dp - 1.6), R = 2.2;
    for (let z = Math.ceil(p[2] - R); z <= p[2] + R; z++) for (let x = Math.ceil(p[0] - R); x <= p[0] + R; x++) { const i = x - rg.x, j = z - rg.z; if (i < 0 || j < 0 || i >= rg.w || j >= rg.h) continue; const v = x > p[0] ? .6 : .28 * Math.min(1, (r - Math.hypot(x - p[0], z - p[2])) / .8), k = j * rg.w + i; if (v > rg.sink[k]) rg.sink[k] = v; }
  }
  { // how much the measured rock counts: all of it inside, fading to the satellite's over the last few metres
    const w = rg.w, n = rg.h, R = 9; let a = Float32Array.from(rg.rk, v => v ? 1 : 0);
    for (const [st, len, m, os] of [[1, w, n, w], [w, n, w, 1]]) { const b = new Float32Array(a.length); for (let j = 0; j < m; j++) { let s = 0; const g = i => a[j * os + Math.max(0, Math.min(len - 1, i)) * st]; for (let i = -R; i <= R; i++) s += g(i); for (let i = 0; i < len; i++) { b[j * os + i * st] = s / (2 * R + 1); s += g(i + R + 1) - g(i - R); } } a = b; }
    rg.own = a.map(v => Math.max(0, Math.min(1, v * 2 - 1)));
  }
  rt.slice(0, 2).forEach((r, ri) => { // along the summit ridge both lines follow the real footpath, he skis just below it
    r.pts.unshift([0, 799.6 + (ri ? 0 : 1)], [0, 805.5], [0, 811.5]); for (let i = 0; i < 3; i++) r.pts[i][0] = 1950; // both begin at the very top
    const P = rg.path, e = P[P.length - 1], at = z => { let i = 1; while (i < P.length - 1 && P[i][1] < z) i++; const a = P[i - 1], b = P[i]; return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, (z - a[1]) / (b[1] - a[1] || 1))); }, off = ri ? 0 : -2.6; let last = 0;
    for (const p of r.pts) { if (p[0] < 1900 || p[0] > 2080 || p[1] > 1262) break; if (p[1] <= e[1]) { const x = at(p[1]) + off * (.62 + .38 * ss(800, 815, p[1]) + ss(1075, 1095, p[1]) * .9); last = x - p[0]; p[0] = x; } else p[0] += last * (1 - ss(e[1], 1260, p[1])); }
  });
  for (const r of rt) {
    r.d = [0];
    for (let i = 1; i < r.pts.length; i++) r.d.push(r.d[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    r.len = r.d[r.d.length - 1];
  }
  T.line = rt[0];
  hashRoutes(); ribs();
}

// ---- noise -------------------------------------------------------------
const P = new Float32Array(65536); { let s = 1234567; for (let i = 0; i < 65536; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; P[i] = (s >> 8 & 0xffff) / 65535; } }
const hsh = (i, j) => P[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 7 & 65535];
export function vn(x, y) { // value noise 0..1
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
export { ss };

// ---- grid sampling -----------------------------------------------------
function cubic(g, n, fx, fz, spline) {
  let i = Math.floor(fx), j = Math.floor(fz); const u = fx - i, v = fz - j;
  i = i < 1 ? 1 : i > n - 3 ? n - 3 : i; j = j < 1 ? 1 : j > n - 3 ? n - 3 : j;
  let a0, a1, a2, a3, b0, b1, b2, b3;
  if (spline) {
    const w = 1 - u, q = 1 - v;
    a0 = w * w * w / 6; a1 = (4 - 6 * u * u + 3 * u * u * u) / 6; a3 = u * u * u / 6; a2 = 1 - a0 - a1 - a3;
    b0 = q * q * q / 6; b1 = (4 - 6 * v * v + 3 * v * v * v) / 6; b3 = v * v * v / 6; b2 = 1 - b0 - b1 - b3;
  } else {
    a0 = u * (-.5 + u * (1 - .5 * u)); a1 = 1 + u * u * (-2.5 + 1.5 * u); a2 = u * (.5 + u * (2 - 1.5 * u)); a3 = u * u * (-.5 + .5 * u);
    b0 = v * (-.5 + v * (1 - .5 * v)); b1 = 1 + v * v * (-2.5 + 1.5 * v); b2 = v * (.5 + v * (2 - 1.5 * v)); b3 = v * v * (-.5 + .5 * v);
  }
  const k = (j - 1) * n + i - 1, l = k + n, m = l + n, o = m + n;
  return b0 * (a0 * g[k] + a1 * g[k + 1] + a2 * g[k + 2] + a3 * g[k + 3]) + b1 * (a0 * g[l] + a1 * g[l + 1] + a2 * g[l + 2] + a3 * g[l + 3])
    + b2 * (a0 * g[m] + a1 * g[m + 1] + a2 * g[m + 2] + a3 * g[m + 3]) + b3 * (a0 * g[o] + a1 * g[o + 1] + a2 * g[o + 2] + a3 * g[o + 3]);
}
function bil(d, n, res, ch, x, z) {
  let fx = (x + 8192) / res - .5, fz = (z + 8192) / res - .5; fx = fx < 0 ? 0 : fx > n - 1.01 ? n - 1.01 : fx; fz = fz < 0 ? 0 : fz > n - 1.01 ? n - 1.01 : fz;
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = (j * n + i) * 4 + ch, l = k + n * 4;
  return ((d[k] * (1 - u) + d[k + 4] * u) * (1 - v) + (d[l] * (1 - u) + d[l + 4] * u) * v) / 255;
}
// the summit ridge, measured from film: 1 m squares added on top of the satellite heights, with their own rock map
const inR = (x, z) => { const r = T.ridge; return x > r.x && z > r.z && x < r.x + r.w - 1.01 && z < r.z + r.h - 1.01; };
function ridge(x, z) { const r = T.ridge, fx = x - r.x, fz = z - r.z, i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * r.w + i, l = k + r.w, d = r.dl; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[l] * (1 - u) + d[l + 1] * u) * v; }
export const ridgeRock = (x, z) => { if (!inR(x, z)) return -1; const r = T.ridge, v = r.rk[Math.round(z - r.z) * r.w + Math.round(x - r.x)]; return v ? (v - 1) / 254 : -1; }; // -1: the satellite's rock map stands
// the steep side by the Hillary Step, the face below it and the fluted east face have their own finer surfaces (ridge.js); the ground under it is drawn a little lower so it stays hidden
function wallInit(px, w) {
  const n = w.w * w.h, a = 50 * Math.PI / 180, R = T.ridge; w.p = new Float32Array(n * 3); w.rock = new Float32Array(n); w.hol = new Float32Array(n); w.on = new Uint8Array(n); R.sink = R.sink || new Float32Array(R.w * R.h);
  for (let k = 0; k < n; k++) w.on[k] = px[(k + n) * 4 + 1] > 127 ? 1 : 0;
  const m = Math.max(1, Math.round(1.2 / w.step)), md = Math.max(1, Math.round(1.2 / w.down)), sd = w.side, all = (i, j, n) => { const r = m * n, t = md * n; if (i < r || j < t || i >= w.w - r || j >= w.h - t) return 0; for (const [u, v] of [[-r, -t], [0, -t], [r, -t], [-r, 0], [0, 0], [r, 0], [-r, t], [0, t], [r, t]]) if (!w.on[(j + v) * w.w + i + u]) return 0; return 1; };
  for (let j = 0, k = 0; j < w.h; j++) for (let i = 0; i < w.w; i++, k++) {
    const d = (px[k * 4] * 256 + px[k * 4 + 1]) / 1000 - 32, s = w.s + j * w.down, x = w.x[i] + (s * Math.cos(a) - d * Math.sin(a)) * sd, y = w.y[i] + s * Math.sin(a) + d * Math.cos(a), z = w.z + i * w.step;
    w.p[k * 3] = x; w.p[k * 3 + 1] = y; w.p[k * 3 + 2] = z; w.rock[k] = px[k * 4 + 2] / 255; w.hol[k] = px[(k + n) * 4] / 255 * 1.25 - .4;
    let e = 0; while (e < 5 && all(i, j, e + 1)) e++;
    if (e && x > R.x && z > R.z && x < R.x + R.w - 1 && z < R.z + R.h - 1) { const q = Math.round(z - R.z) * R.w + Math.round(x - R.x); R.sink[q] = Math.max(R.sink[q], Math.min(1, e / 3) * (sd < 0 ? 1.7 : 1)); }
  }
  (T.walls = T.walls || []).push(w);
}
export const sinkAt = (x, z) => inR(x, z) ? T.ridge.sink[Math.round(z - T.ridge.z) * T.ridge.w + Math.round(x - T.ridge.x)] : 0;
export const ownAt = (x, z) => T.ridge.own[Math.round(z - T.ridge.z) * T.ridge.w + Math.round(x - T.ridge.x)];
export const hollowAt = (x, z) => inR(x, z) ? T.ridge.cv[Math.round(z - T.ridge.z) * T.ridge.w + Math.round(x - T.ridge.x)] : 0;
// patches further down the mountain
const lowAt = (x, z) => { const L = T.low; for (let i = 0; i < L.length; i++) { const l = L[i]; if (x > l.x && z > l.z && x < l.X && z < l.Z) return l; } return null; };
const lowBil = (l, a, x, z) => { const fx = (x - l.x) / l.step, fz = (z - l.z) / l.step, i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * l.w + i, m = k + l.w; return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[m] * (1 - u) + a[m + 1] * u) * v; };
export const lowOwn = (x, z) => { const l = lowAt(x, z); return l ? lowBil(l, l.own, x, z) / 255 : 0; };
export const rockAt = (x, z) => { const r = ridgeRock(x, z); if (r >= 0) return r; const s = satRock(x, z), l = lowAt(x, z); if (!l) return s; const o = lowBil(l, l.own, x, z) / 255; return s * (1 - o) + lowBil(l, l.rk, x, z) / 255 * o; };
const satRock = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 8100 ? 0 : bil(T.nm, 2048, 8, 0, x, z);
export const iceAt = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 8100 ? 0 : bil(T.nc, 512, 32, 0, x, z);
// The Cwm floor above the icefall is ribbed from wall to wall by real crevasses. The satellite saw every rib, only blurred: bring them back to the depth and sharp edges they have on film, softer along the ski lines
const RY = [5905, 5975], RX = -3300, RZ = 200, RW = 330, RH = 200;
function ribs() {
  const i0 = Math.round((RX + 8192) / 8), j0 = Math.round((RZ + 8192) / 8), n = T.near, A = new Float32Array(RW * RH); let a = A; for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) A[j * RW + i] = n[(j + j0) * 2048 + i + i0];
  for (let k = 0; k < 2; k++) for (const [st, len, m, os] of [[1, RW, RH, RW], [RW, RH, RW, 1]]) { const b = new Float32Array(a.length); for (let j = 0; j < m; j++) for (let i = 0; i < len; i++) { let s = 0; for (let q = -3; q < 4; q++) s += a[j * os + Math.max(0, Math.min(len - 1, i + q)) * st]; b[j * os + i * st] = s / 7; } a = b; }
  T.rib = new Float32Array(RW * RH);
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { const k = j * RW + i, x = (i + i0 + .5) * 8 - 8192, z = (j + j0 + .5) * 8 - 8192, w = Math.min(1, iceAt(x, z) + cwmAt(x, z)) * ss(RY[0], RY[1], a[k]) * ss(0, 5, Math.min(i, j, RW - 1 - i, RH - 1 - j)) * (i > 1 && j > 1 && i < RW - 2 && j < RH - 2 ? 1 - ss(.22, .36, Math.hypot(a[k + 2] - a[k - 2], a[k + 2 * RW] - a[k - 2 * RW]) / 32) : 0); if (w <= 0) continue; const d = A[k] - a[k], up = A[k + RW + 1], dn = A[k - RW - 1], low = A[k] <= Math.min(up, dn, A[k + RW], A[k - RW]) + .15; T.rib[k] = low ? w * Math.max(0, -d) : 0; n[(j + j0) * 2048 + i + i0] += w * (.35 + .65 * ss(10, 38, routeDist(x, z))) * (2.7 * Math.tanh(d / .7) + .2 * d); }
}
export const cwmAt = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 8100 ? 0 : bil(T.nc, 512, 32, 1, x, z);

// how rough the surface skis: 1 is ordinary wind-packed snow, 0 would be a groomed run, 2 is a rattling mess.
// Speed limits, grip, hops, sound and camera shake all follow from this one number, so new snow types only need to change it here.
export const bumpAt = (x, z) => 1 + rockAt(x, z) * .8 + iceAt(x, z) * .3 + (carvedAt(x, z) - .4) * .5 - softAt(x, z) * .55;
// where the wind has carved the snow into ridges (1) or packed it smooth (0). It is drawn and skied from the same map, so what looks rough is rough.
export const WIND = [.8, .6]; // the way the wind blows, x and z
export const carvedAt = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 8100 ? 0 : bil(T.nc, 512, 32, 2, x, z);
export function carveInit() { softInit(); const n = 512; for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const x = (i + .5) * 32 - 8192, z = (j + .5) * 32 - 8192, a = x * WIND[0] + z * WIND[1], b = z * WIND[0] - x * WIND[1]; T.nc[k + 2] = 255 * (1 - .85 * softAt(x, z)) * ss(.40, .62, vn(a / 260 + 9, b / 130) * .65 + vn(a / 95, b / 60 + 4) * .35) * (1 - .8 * T.nc[k] / 255) * (1 - .55 * T.nc[k + 1] / 255); } }
// How deep the soft snow lies on top of the firm: 0 none, 1 knee deep. The wind strips ridges and bulges, and fills hollows and the sheltered side; the steepest ground sheds it.
// It is kept beside the rock in the ground picture, so it is drawn and skied from the same map, and it changes only as fast as the shape of the ground does: there are no edges.
export const DEEP = .52; // metres, at 1
export const softAt = (x, z) => { if (Math.max(Math.abs(x), Math.abs(z)) > 8100) return 0; const r = ridgeRock(x, z); return bil(T.nm, 2048, 8, 3, x, z) * (r > 0 ? 1 - ss(.15, .5, r) : 1); };
export function softInit() {
  const n = 2048, h = T.near, m = T.nm, box = (a, r) => { // average over a square, 2r+1 wide
    const b = new Float32Array(n * n), c = new Float32Array(n * n), w = 1 / (2 * r + 1), at = i => i < 0 ? 0 : i > n - 1 ? n - 1 : i;
    for (let j = 0; j < n; j++) { const o = j * n; let s = 0; for (let i = -r; i <= r; i++) s += a[o + at(i)]; for (let i = 0; i < n; i++) { b[o + i] = s * w; s += a[o + at(i + r + 1)] - a[o + at(i - r)]; } }
    const s = new Float64Array(n); for (let j = -r; j <= r; j++) { const o = at(j) * n; for (let i = 0; i < n; i++) s[i] += b[o + i]; }
    for (let j = 0; j < n; j++) { const o = j * n, u = at(j + r + 1) * n, v = at(j - r) * n; for (let i = 0; i < n; i++) { c[o + i] = s[i] * w; s[i] += b[u + i] - b[v + i]; } } return c; };
  const near = box(h, 3), wide = box(h, 11), d = new Float32Array(n * n), P = [[4900, -.6], [5380, -.6], [5480, .12], [5900, .22], [6350, .42], [6800, .42], [7300, .40], [7820, .28], [7950, .02], [8080, .24], [8250, .50], [8420, .66], [8600, .84], [8760, .80], [8850, .72]]; // how much lies at each height, as filmed: most on the summit ridge and around the Balcony, blown off at the South Col
  const by = y => { let i = 1; while (i < P.length - 1 && P[i][0] < y) i++; const [a, u] = P[i - 1], [b, v] = P[i]; return u + (v - u) * Math.max(0, Math.min(1, (y - a) / (b - a))); };
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i, y = h[k]; if (y < 4800) continue; const x = i * 8 - 8188, z = j * 8 - 8188, gx = (near[k + 1] - near[k - 1]) / 16, gz = (near[k + n] - near[k - n]) / 16, st = Math.hypot(gx, gz), lee = -(gx * WIND[0] + gz * WIND[1]) / Math.sqrt(1 + st * st), a = x * WIND[0] + z * WIND[1], b = z * WIND[0] - x * WIND[1];
    let v = by(y) + Math.max(y > 8480 ? -.06 : y > 8150 ? -.25 : -.5, Math.min(.5, (near[k] - y) * .16)) + Math.max(-.4, Math.min(.4, (wide[k] - y) * .022)) + lee * .38 + (vn(a / 210 + 31, b / 90) - .5) * .75 + (vn(a / 64, b / 34 + 8) - .5) * .38;
    d[k] = Math.max(0, Math.min(1, v * 1.25 - .12)) * (1 - ss(1.15, 1.75, st)) * (1 - ss(75, 140, m[k * 4])) * (1 - .8 * iceAt(x, z)) * (1 - .35 * cwmAt(x, z));
  }
  { const R = T.ridge, C = (x, z) => base(x, z); for (let j = Math.ceil((R.z + 8188) / 8) + 1; j < (R.z + R.h + 8188) / 8 - 2; j++) for (let i = Math.ceil((R.x + 8188) / 8) + 1; i < (R.x + R.w + 8188) / 8 - 2; i++) { // the summit ridge has its own measured shape: a deep soft crest all along, less where it stands steep
    const x = i * 8 - 8188, z = j * 8 - 8188, w = ownAt(x, z); if (!(w > 0)) continue; const y = C(x, z), st = Math.hypot(C(x + 5, z) - C(x - 5, z), C(x, z + 5) - C(x, z - 5)) / 10, a = x * WIND[0] + z * WIND[1], b = z * WIND[0] - x * WIND[1];
    const v = .66 + Math.max(-.2, Math.min(.25, hollowAt(x, z) * .5)) + (vn(a / 70 + 31, b / 40) - .5) * .7, k = j * n + i; d[k] = d[k] * (1 - w) + w * Math.max(0, Math.min(1, v)) * (1 - .8 * ss(.95, 1.7, st)) * (1 - ss(8560, 8500, y) * .2); } }
  const e = box(d, 1); for (let k = 0; k < n * n; k++) m[k * 4 + 3] = 255 * Math.min(1, e[k]);
}
export const base = (x, z) => ground(x, z, lowAt(x, z));
function ground(x, z, l) {
  const e = 8192 - Math.max(Math.abs(x), Math.abs(z));
  let f = 0, w = ss(40, 700, e);
  if (w < 1) f = cubic(T.far, FAR.n, (x + 49152) / 64 - .5, (z + 49152) / 64 - .5, false);
  if (w > 0) f = f * (1 - w) + w * cubic(T.near, 2048, (x + 8192) / 8 - .5, (z + 8192) / 8 - .5, true);
  if (inR(x, z)) f += ridge(x, z);
  if (l) f += lowBil(l, l.dl, x, z);
  return f;
}

// take over what another thread has loaded
export function adopt(d) { Object.assign(T, d); hashRoutes(); }

// ---- route proximity ---------------------------------------------------
const H = new Map();
function hashRoutes() {
  T.routes.forEach((r, ri) => r.pts.forEach((p, i) => { if (!i) return;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (Math.floor(p[0] / 40) + a) * 4096 + Math.floor(p[1] / 40) + b; H.has(k) || H.set(k, []); H.get(k).push(r.pts[i - 1], p); } }));
}
export function routeDist(x, z) { // metres to nearest real line, capped at 40
  const c = H.get(Math.floor(x / 40) * 4096 + Math.floor(z / 40)); if (!c) return 40; let m = 1600;
  for (let i = 0; i < c.length; i += 2) { const a = c[i], b = c[i + 1], dx = b[0] - a[0], dz = b[1] - a[1]; let u = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-6); u = u < 0 ? 0 : u > 1 ? 1 : u; const p = x - a[0] - u * dx, q = z - a[1] - u * dz, d = p * p + q * q; if (d < m) m = d; }
  return Math.sqrt(m);
}
export function progress(x, z, line = T.line) { // nearest point on a line: {d metres along, off metres away}
  let m = 1e18, k = 0; line.pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < m) { m = d; k = i; } });
  return { i: k, d: line.d[k], off: Math.sqrt(m) };
}
export function along(d, line = T.line) {
  d = Math.max(0, Math.min(line.len - .1, d)); let i = Math.min(line.pts.length - 2, Math.floor(d / 20)); while (i > 0 && line.d[i] > d) i--; while (i < line.pts.length - 2 && line.d[i + 1] < d) i++;
  const u = (d - line.d[i]) / (line.d[i + 1] - line.d[i] || 1), a = line.pts[i], b = line.pts[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

// ---- crevasses: slots across the flow, bridged with snow where the real line crosses -----
const slots = (s, t, D, seed, wide) => {
  const c = Math.floor(s / D); let best = 0;
  for (let k = c - 1; k <= c + 1; k++) {
    const h = hsh(k, seed), pos = (k + .2 + .6 * h) * D, w0 = 1 + wide * hsh(k, seed + 7);
    const on = ss(.42, .62, vn(t / (D * 1.5) + h * 91, k * 7.3)); if (on <= 0) continue;
    const w = w0 * on, d = Math.abs(s - pos); if (d < w + .8) best = Math.max(best, on * (1 - ss(w * .55, w + .8, d)));
  } return best;
};
const BS = [[558, 1992], [650, 2290], [790, 2600], [850, 2870], [1010, 3140], [1208, 3392]]; // bergschrund under the couloir and Lhotse Face
const iceTile = (s, t) => { const u = t / .75, v = s / .75, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, j0 = (j & 1023) << 10, j1 = ((j + 1) & 1023) << 10, i0 = i & 1023, i1 = (i + 1) & 1023, q = T.ice; return (q[j0 + i0] * (1 - a) + q[j0 + i1] * a) * (1 - b) + (q[j1 + i0] * (1 - a) + q[j1 + i1] * a) * b; };
export const out = { carve: 0, raw: 0 };
export function height(x, z, q = 0) { // q = quad size of the mesh asking, so far tiles skip fine detail
  const l = lowAt(x, z); let h = ground(x, z, l); out.carve = out.raw = 0;
  if (q > 20) return h;
  if (Math.abs(x) < 8000 && Math.abs(z) < 8000) {
    const own = l ? lowBil(l, l.own, x, z) / 255 : 0; let r = ridgeRock(x, z); if (r < 0) { r = satRock(x, z); if (l) r = r * (1 - own) + lowBil(l, l.rk, x, z) / 255 * own; } const up = ss(RY[0], RY[1], h), ic0 = iceAt(x, z) * (1 - own), ic = ic0 * (1 - .9 * up), cw = Math.max(cwmAt(x, z), ic0 * up) * (1 - own);
    if (r > .02) h += r * (1 - .75 * own) * ((1 - Math.abs(vn(x / 13, z / 13) * 2 - 1)) * 3.4 + (vn(x / 4.7, z / 4.7) - .5) * 2 + (q < 3 ? (vn(x / 1.7, z / 1.7) - .5) * .9 : 0) - 1.2);
    h += (vn(x / 37, z / 37) - .5) * 1.1 + (vn(x / 11, z / 11) - .5) * .28;
    if (q < 3) h += (vn((x * .8 + z * .6) / 5.5, (x * -.6 + z * .8) / 1.6) - .5) * .09;
    if (ic + cw > .02 && q < 9) {
      const rd = routeDist(x, z), off = ss(15, 30, rd), far = ss(14, 40, rd);
      const sA = x * -.785 - z * .62, tA = x * .62 - z * .785, sC = x * -.958 - z * .287;
      { const w = (sA * ic + sC * cw) / (ic + cw) / 58 + vn(x / 90, z / 90) * 2.2, fr = w - Math.floor(w); h += (ic * .9 + cw * .35) * (.8 + 3 * far) * ss(0, .72, fr) * (1 - ss(.72, 1, fr)) * (.35 + vn(x / 130 + 5, z / 130)); } // long wind-smoothed rolls
      if (ic > .02) h += ic * (.18 + .95 * far) * iceTile(sA, tA); // the real thing, calmer along the line
      let c = 0;
      if (ic > .1) c = slots((x * -.785 - z * .62) + (vn(x / 70, z / 70) - .5) * 40, x * .62 - z * .785, 42, 11, 3.2) * ss(.1, .4, ic);
      if (cw > .2) { const i = (x - RX) / 8 - .5, j = (z - RZ) / 8 - .5; if (i > 0 && j > 0 && i < RW - 2 && j < RH - 2) { const a = Math.floor(i), b = Math.floor(j), u = i - a, v = j - b, k = b * RW + a, q = T.rib; c = Math.max(c, ss(1.3, 2.4, (q[k] * (1 - u) + q[k + 1] * u) * (1 - v) + (q[k + RW] * (1 - u) + q[k + RW + 1] * u) * v + (vn(x / 23, z / 23) - .5) * 1.6) * ss(.2, .5, cw)); } } // open where the real troughs are deepest
      if (z > 1950 && z < 3440 && x > 480 && x < 1280) for (let i = 1; i < BS.length; i++) { const a = BS[i - 1], b = BS[i], dx = b[0] - a[0], dz = b[1] - a[1]; let u = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz); u = u < 0 ? 0 : u > 1 ? 1 : u; const d = Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz) + (vn(x / 16, z / 16) - .5) * 9; c = Math.max(c, 1 - ss(1.6, 4, Math.abs(d))); }
      out.raw = c; c *= off; if (c > 0) { out.carve = c; h -= c * 16; }
    }
  }
  return h;
}
// what holds something up that is at height y: the ground, or the overhanging snow if it is above that. out.over: how far out over the drop, 0 to 1; out.row: which stretch
export function floor(x, z, y = 1e9) {
  const h = height(x, z, 1), c = T.corn ? T.corn.at(x, z) : null; out.over = out.row = out.deck = 0; out.roof = 1e9; if (!c || c.top <= h) return h;
  if (y > c.top - .6) { out.carve = 0; out.deck = 1; if (c.a > .1) { out.over = c.a / c.reach; out.row = c.i; } return c.top; } if (c.under > h) out.roof = c.under; return h;
}
// the slope there. Close to the edge of the overhang it is the slope of the snow he stands on, not of the drop beside it
export function floorNormal(x, z, e, y) {
  if (!T.corn || !T.corn.near(x, z)) return normal(x, z, e); const c = floor(x, z, y), on = out.deck, f = (a, b) => floor(a, b, on ? c + e : c); let l = f(x - e, z), r = f(x + e, z), u = f(x, z - e), d = f(x, z + e);
  if (on) { const cut = c - e * 1.3; if (l < cut) l = r < cut ? c : 2 * c - r; if (r < cut) r = l < cut ? c : 2 * c - l; if (u < cut) u = d < cut ? c : 2 * c - d; if (d < cut) d = u < cut ? c : 2 * c - u; } const a = r - l, b = d - u, k = Math.hypot(a, 2 * e, b); return { x: -a / k, y: 2 * e / k, z: -b / k };
}
export function normal(x, z, e = 1.2, o = {}) {
  const a = height(x + e, z, 1) - height(x - e, z, 1), b = height(x, z + e, 1) - height(x, z - e, 1), l = Math.hypot(a, 2 * e, b); o.x = -a / l; o.y = 2 * e / l; o.z = -b / l; return o;
}
// HUD altitude: the satellite model sits below surveyed heights low on the mountain, so tie it to the known camps.
export function hudAlt(y) { const K = [[5200, 5305], [5259, 5364], [6052, 6060], [6393, 6400], [7894, 7906], [T.top || 8849, 8849], [19999, 19999]]; let i = 1; while (i < K.length - 1 && y > K[i][0]) i++; const a = K[i - 1], b = K[i]; return a[1] + (y - a[0]) / (b[0] - a[0]) * (b[1] - a[1]); }

// ---- sun position for Everest, 22 Sept, Nepal time -------------------------
export function sunDir(hours) {
  const lat = 27.988 * Math.PI / 180, dec = 0.1 * Math.PI / 180, ha = (hours - 5.75 + 86.92 / 15 + .12 - 12) * 15 * Math.PI / 180;
  const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha), e = -Math.cos(dec) * Math.sin(ha), n = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
  return [e, y, -n];
}
