// Shapes measured finer than the satellite's, laid over its ground: a ridge (1 m squares), steep walls (surfaces of their own), and patches of ground.
// A mountain may have any of them or none; then these answer that there is nothing there.
import { T } from './map.js';

// ---- the ridge: { x, z, w, h } metres, and for each square metre: dl height to add, rk how rocky (0: not known), cv how hollow, sink how far the ground is drawn lower, own how much it counts
const inR = (x, z) => {
  const r = T.ridge;
  return !!r && x > r.x && z > r.z && x < r.x + r.w - 1.01 && z < r.z + r.h - 1.01;
};
const square = (x, z) => Math.round(z - T.ridge.z) * T.ridge.w + Math.round(x - T.ridge.x);
export function ridgeLift(x, z) {
  if (!inR(x, z)) return 0;
  const r = T.ridge,
    fx = x - r.x,
    fz = z - r.z,
    i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = j * r.w + i,
    l = k + r.w,
    d = r.dl;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[l] * (1 - u) + d[l + 1] * u) * v;
}
export const ridgeRock = (x, z) => {
  if (!inR(x, z)) return -1;
  const v = T.ridge.rk[square(x, z)];
  return v ? (v - 1) / 254 : -1;
}; // -1: the satellite's rock map stands
export const sinkAt = (x, z) => (inR(x, z) ? T.ridge.sink[square(x, z)] : 0);
export const ownAt = (x, z) => T.ridge.own[square(x, z)];
export const hollowAt = (x, z) => (inR(x, z) ? T.ridge.cv[square(x, z)] : 0);

// px: its picture. path: the trodden path, of which the first `top` points lie on the summit itself; lip: points along the overhanging edge
export function ridge(px, r) {
  const { w, h } = r,
    k = w * h;
  r.dl = new Float32Array(k);
  r.rk = new Uint8Array(k);
  r.sink = new Float32Array(k);
  for (let i = 0; i < k; i++) {
    r.dl[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 150 - 200;
    r.rk[i] = px[i * 4 + 2];
  }
  r.cv = hollows(r.dl, w, h);
  r.own = trust(r.rk, w, h);
  return r;
}
// hollows, which are shaded
function hollows(d, w, h) {
  const cv = new Float32Array(w * h),
    round = [3, -3, 3 * w, -3 * w, 6, -6, 6 * w, -6 * w];
  for (let j = 6; j < h - 6; j++)
    for (let i = 6; i < w - 6; i++) {
      const q = j * w + i;
      let s = 0;
      for (const o of round) s += d[q + o];
      cv[q] = Math.max(-0.4, Math.min(0.8, (s / 8 - d[q]) * 0.8));
    }
  return cv;
}
// how much the measured rock counts: all of it inside, fading to the satellite's over the last few metres
function trust(rk, w, h) {
  const R = 9;
  let a = Float32Array.from(rk, v => (v ? 1 : 0));
  for (const [st, len, m, os] of [
    [1, w, h, w],
    [w, h, w, 1],
  ]) {
    const b = new Float32Array(a.length);
    for (let j = 0; j < m; j++) {
      let s = 0;
      const g = i => a[j * os + Math.max(0, Math.min(len - 1, i)) * st];
      for (let i = -R; i <= R; i++) s += g(i);
      for (let i = 0; i < len; i++) {
        b[j * os + i * st] = s / (2 * R + 1);
        s += g(i + R + 1) - g(i - R);
      }
    }
    a = b;
  }
  return a.map(v => Math.max(0, Math.min(1, v * 2 - 1)));
}
// under the overhanging snow the ground is drawn lower too, as far in as it reaches. After the walls, which lower it as well
export function lipSink(r) {
  const R = 2.2,
    path = r.path.slice(r.top || 0);
  for (const p of r.lip) {
    let dp = 9;
    for (const q of path) dp = Math.min(dp, Math.hypot(q[0] - p[0], q[1] - p[2]));
    const far = Math.min(R, dp - 1.6);
    for (let z = Math.ceil(p[2] - R); z <= p[2] + R; z++)
      for (let x = Math.ceil(p[0] - R); x <= p[0] + R; x++) {
        const i = x - r.x,
          j = z - r.z;
        if (i < 0 || j < 0 || i >= r.w || j >= r.h) continue;
        const v = x > p[0] ? 0.6 : 0.28 * Math.min(1, (far - Math.hypot(x - p[0], z - p[2])) / 0.8),
          k = j * r.w + i;
        if (v > r.sink[k]) r.sink[k] = v;
      }
  }
}

// ---- walls: steep sides and faces have their own finer surfaces (ridge.js); the ground under them is drawn a little lower so it stays hidden
export function wall(px, w) {
  const n = w.w * w.h,
    a = (50 * Math.PI) / 180,
    R = T.ridge;
  w.p = new Float32Array(n * 3);
  w.rock = new Float32Array(n);
  w.hol = new Float32Array(n);
  w.on = new Uint8Array(n);
  for (let k = 0; k < n; k++) w.on[k] = px[(k + n) * 4 + 1] > 127 ? 1 : 0;
  const m = Math.max(1, Math.round(1.2 / w.step)),
    md = Math.max(1, Math.round(1.2 / w.down)),
    sd = w.side,
    all = (i, j, n) => {
      const r = m * n,
        t = md * n;
      if (i < r || j < t || i >= w.w - r || j >= w.h - t) return 0;
      for (const [u, v] of [
        [-r, -t],
        [0, -t],
        [r, -t],
        [-r, 0],
        [0, 0],
        [r, 0],
        [-r, t],
        [0, t],
        [r, t],
      ])
        if (!w.on[(j + v) * w.w + i + u]) return 0;
      return 1;
    };
  for (let j = 0, k = 0; j < w.h; j++)
    for (let i = 0; i < w.w; i++, k++) {
      const d = (px[k * 4] * 256 + px[k * 4 + 1]) / 1000 - 32,
        s = w.s + j * w.down,
        x = w.x[i] + (s * Math.cos(a) - d * Math.sin(a)) * sd,
        y = w.y[i] + s * Math.sin(a) + d * Math.cos(a),
        z = w.z + i * w.step;
      w.p[k * 3] = x;
      w.p[k * 3 + 1] = y;
      w.p[k * 3 + 2] = z;
      w.rock[k] = px[k * 4 + 2] / 255;
      w.hol[k] = (px[(k + n) * 4] / 255) * 1.25 - 0.4;
      let e = 0;
      while (e < 5 && all(i, j, e + 1)) e++;
      if (e && x > R.x && z > R.z && x < R.x + R.w - 1 && z < R.z + R.h - 1) {
        const q = Math.round(z - R.z) * R.w + Math.round(x - R.x);
        R.sink[q] = Math.max(R.sink[q], Math.min(1, e / 3) * (sd < 0 ? 1.7 : 1));
      }
    }
  return w;
}

// ---- patches further down. Top half of each picture is height and rock, bottom half how far to trust it
export function patchInit(px, l) {
  const k = l.w * l.h;
  l.dl = new Float32Array(k);
  l.rk = new Uint8Array(k);
  l.own = new Uint8Array(k);
  for (let q = 0; q < k; q++) {
    l.dl[q] = (px[q * 4] * 256 + px[q * 4 + 1]) / 200 - 160;
    l.rk[q] = px[q * 4 + 2];
    l.own[q] = px[(q + k) * 4];
  }
  l.X = l.x + (l.w - 1.01) * l.step;
  l.Z = l.z + (l.h - 1.01) * l.step;
  return l;
}
export const patchAt = (x, z) => {
  const L = T.low;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (x > l.x && z > l.z && x < l.X && z < l.Z) return l;
  }
  return null;
};
// a value of a patch: a is one of its lists
export const patch = (l, a, x, z) => {
  const fx = (x - l.x) / l.step,
    fz = (z - l.z) / l.step,
    i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = j * l.w + i,
    m = k + l.w;
  return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[m] * (1 - u) + a[m + 1] * u) * v;
};
