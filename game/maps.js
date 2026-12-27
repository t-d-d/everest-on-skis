// The maps the shaders read, worked out from the heights: which way the ground faces, fine detail, cloud noise. Slow sums, so a second thread does them while loading (helper.js).
import { T, NEAR, FAR, HALF } from './map.js';
import { base } from './core.js';
import { clamp, lerp, ss, vn } from './math.js';
import { iceOf } from './snow.js';
import { SNOW } from './day.js';

export function normals(h, n, res) {
  const d = new Uint8Array(n * n * 2);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = h[j * n + Math.max(0, i - 1)] - h[j * n + Math.min(n - 1, i + 1)],
        b = h[Math.max(0, j - 1) * n + i] - h[Math.min(n - 1, j + 1) * n + i],
        l = Math.sqrt(a * a + b * b + 4 * res * res),
        k = (j * n + i) * 2;
      d[k] = 127.5 + (127.5 * a) / l;
      d[k + 1] = 127.5 + (127.5 * b) / l;
    }
  return d;
}
export function detail() {
  // tileable: r = soft fbm, g = finer fbm, ba = slope of r+g
  const n = 512,
    a = new Float32Array(n * n),
    b = new Float32Array(n * n);
  let s = 77;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = (o, p, amp) => {
    const g = new Float32Array(p * p).map(rnd);
    for (let j = 0; j < n; j++) {
      const y = (j * p) / n,
        y0 = y | 0;
      let v = y - y0;
      v = v * v * (3 - 2 * v);
      for (let i = 0; i < n; i++) {
        const x = (i * p) / n,
          x0 = x | 0;
        let u = x - x0;
        u = u * u * (3 - 2 * u);
        const x1 = (x0 + 1) % p,
          y1 = (y0 + 1) % p;
        o[j * n + i] += amp * (lerp(lerp(g[y0 * p + x0], g[y0 * p + x1], u), lerp(g[y1 * p + x0], g[y1 * p + x1], u), v) - 0.5);
      }
    }
  };
  [
    [4, 0.5],
    [8, 0.28],
    [16, 0.16],
    [32, 0.09],
    [64, 0.05],
    [128, 0.03],
  ].forEach(q => oct(a, ...q));
  [
    [16, 0.4],
    [32, 0.3],
    [64, 0.22],
    [128, 0.14],
    [256, 0.08],
  ].forEach(q => oct(b, ...q));
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        c = (x, y) => {
          const q = ((y + n) % n) * n + ((x + n) % n);
          return a[q] + b[q] * 0.6;
        };
      d[k * 4] = clamp(127 + a[k] * 300, 0, 255);
      d[k * 4 + 1] = clamp(127 + b[k] * 300, 0, 255);
      d[k * 4 + 2] = clamp(127 + (c(i - 1, j) - c(i + 1, j)) * 1100, 0, 255);
      d[k * 4 + 3] = clamp(127 + (c(i, j - 1) - c(i, j + 1)) * 1100, 0, 255);
    }
  return d;
}
export function noise3() {
  // tileable billowy noise for clouds
  const n = 48,
    d = new Uint8Array(n * n * n);
  let s = 991;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    f = new Float32Array(n * n * n);
  for (const [p, amp] of [
    [3, 0.42],
    [6, 0.29],
    [12, 0.18],
    [24, 0.08],
  ]) {
    const pt = new Float64Array(p * p * p * 3).map(rnd),
      near = new Float64Array(81),
      w = n / p; // a point in every cell; how far to the nearest one?
    for (let c = 0; c < p; c++)
      for (let b = 0; b < p; b++)
        for (let a = 0; a < p; a++) {
          let q = 0;
          for (let k = -1; k < 2; k++)
            for (let j = -1; j < 2; j++)
              for (let i = -1; i < 2; i++) {
                const g = (((c + k + p) % p) * p * p + ((b + j + p) % p) * p + ((a + i + p) % p)) * 3;
                near[q++] = a + i + pt[g];
                near[q++] = b + j + pt[g + 1];
                near[q++] = c + k + pt[g + 2];
              }
          for (let z = c * w; z < (c + 1) * w; z++)
            for (let y = b * w; y < (b + 1) * w; y++)
              for (let x = a * w; x < (a + 1) * w; x++) {
                const X = (x * p) / n,
                  Y = (y * p) / n,
                  Z = (z * p) / n;
                let m = 9;
                for (let q = 0; q < 81; q += 3) {
                  const u = near[q] - X,
                    v = near[q + 1] - Y,
                    t = near[q + 2] - Z,
                    e = u * u + v * v + t * t;
                  if (e < m) m = e;
                }
                f[(z * n + y) * n + x] += amp * (1 - Math.min(1, Math.sqrt(m)));
              }
        }
  }
  let lo = 9,
    hi = 0;
  for (const v of f) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  for (let i = 0; i < f.length; i++) d[i] = (255 * (f[i] - lo)) / (hi - lo);
  return d;
}
export function ice() {
  // the measured icefall sheet: which way each block faces, and whether it stands up or lies in a hole
  const n = 1024,
    h = T.ice,
    d = new Uint8Array(n * n * 4),
    w = (a, b) => h[(b & 1023) * n + (a & 1023)];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = w(i - 1, j) - w(i + 1, j),
        b = w(i, j - 1) - w(i, j + 1),
        l = Math.sqrt(a * a + b * b + 2.25),
        k = (j * n + i) * 4;
      d[k] = 127.5 + (127.5 * a) / l;
      d[k + 1] = 127.5 + (127.5 * b) / l;
      d[k + 2] =
        127.5 + Math.max(-127, Math.min(127, (h[j * n + i] - (w(i + 12, j) + w(i - 12, j) + w(i, j + 12) + w(i, j - 12)) / 4) * 16));
      d[k + 3] = 255;
    }
  return d;
}
// Bare ice as it looks from far off: faint streaks down the slope, or along the wind on gentle ground, with no edges. Drawn beyond a few hundred metres, in place of the patches themselves.
// Each square is an average of the ice above and below it on the slope, broken up by long thin noise
export function farIce() {
  const { n, res } = NEAR,
    h = T.near,
    m = T.nm,
    [wx, wz] = SNOW.wind,
    d = new Uint8Array(n * n),
    B = 8, // most of the mountain has none: look at blocks this many squares wide first
    N = n / B,
    some = new Uint8Array(N * N),
    REACH = 7;
  for (let k = 0; k < n * n; k++)
    if (m[k * 4 + 3] < 124) {
      const a = ((k % n) / B) | 0,
        b = (k / n / B) | 0;
      for (let v = Math.max(0, b - 1); v < Math.min(N, b + 2); v++)
        for (let u = Math.max(0, a - 1); u < Math.min(N, a + 2); u++) some[v * N + u] = 1;
    }
  for (let b = 0; b < N; b++)
    for (let a = 0; a < N; a++) {
      if (!some[b * N + a]) continue;
      for (let j = Math.max(REACH + 1, b * B); j < Math.min(n - REACH - 1, (b + 1) * B); j++)
        for (let i = Math.max(REACH + 1, a * B); i < Math.min(n - REACH - 1, (a + 1) * B); i++) {
          const k = j * n + i,
            gx = (h[k + 2] - h[k - 2]) / (4 * res),
            gz = (h[k + 2 * n] - h[k - 2 * n]) / (4 * res),
            st = Math.hypot(gx, gz),
            hang = ss(0.12, 0.4, st);
          let ux = wx * (1 - hang) + (gx / (st + 1e-6)) * hang,
            uz = wz * (1 - hang) + (gz / (st + 1e-6)) * hang,
            l = Math.hypot(ux, uz) || 1,
            s = 0;
          for (let q = -REACH; q <= REACH; q += 2)
            s += iceOf(m[(Math.round(j + (uz / l) * q) * n + Math.round(i + (ux / l) * q)) * 4 + 3] / 255) * (REACH + 1 - Math.abs(q));
          s /= 26;
          if (s < 0.02) continue;
          const x = i * res,
            z = j * res,
            y = h[k],
            p = (gx * gx) / (st * st + 1e-6), // how far it faces along x: the streaks are told apart by z there, and by x where it faces along z
            run = (across, along) => vn(across / 29, along / 330) * 0.5 + vn(across / 12, along / 210 + 9) * 0.5 - 0.5;
          let v = 0;
          if (hang < 1) v += run(x * wz - z * wx + 145, x * wx + z * wz) * (1 - hang);
          if (hang > 0 && p > 0.03) v += run(z + x * 0.2 + 203, y) * p * hang;
          if (hang > 0 && p < 0.97) v += run(x - z * 0.2 + 899, y) * (1 - p) * hang;
          d[k] = 255 * ss(0.05, 1.05, s + v * 2.7 * ss(0.02, 0.3, s));
        }
    }
  return d;
}
export function low(l) {
  // rock, trust and the way the ground faces, so the measured shape still shows from far off
  const { w, h, step: s } = l,
    d = new Uint8Array(w * h * 4),
    H = new Float32Array(w * h);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) H[k] = base(l.x + Math.min(i, w - 1.02) * s, l.z + Math.min(j, h - 1.02) * s);
  for (let j = 0, k = 0; j < h; j++)
    for (let i = 0; i < w; i++, k++) {
      const a = i ? k - 1 : k,
        b = i < w - 1 ? k + 1 : k,
        c = j ? k - w : k,
        e = j < h - 1 ? k + w : k,
        u = (H[a] - H[b]) / ((b - a) * s),
        v = (H[c] - H[e]) / (((e - c) / w) * s),
        q = Math.hypot(u, v, 1);
      d[k * 4] = l.rk[k];
      d[k * 4 + 1] = l.own[k];
      d[k * 4 + 2] = ((u / q) * 0.5 + 0.5) * 255;
      d[k * 4 + 3] = ((v / q) * 0.5 + 0.5) * 255;
    }
  return d;
}
export function shade() {
  // the ground that casts shadows, with the measured patches worked in
  const a = T.near.slice(),
    R = NEAR.res,
    at = v => (v + HALF) / R; // which square of the map
  for (const l of T.low)
    for (let j = Math.ceil(at(l.z)); j < at(l.Z) - 1; j++)
      for (let i = Math.ceil(at(l.x)); i < at(l.X) - 1; i++) {
        let s = 0;
        for (let v = 1; v < 8; v += 2)
          for (let u = 1; u < 8; u += 2)
            s += l.dl[Math.round((j * R - HALF + v - l.z) / l.step) * l.w + Math.round((i * R - HALF + u - l.x) / l.step)] || 0;
        a[j * NEAR.n + i] += s / 16;
      }
  return a;
}
// p0, p1: the measured patches, if there are any. The picture has room for two (shaders.js)
export const all = () => ({
  shade: shade(),
  ...Object.fromEntries(T.low.slice(0, 2).map((l, i) => ['p' + i, low(l)])),
  nn: normals(T.near, NEAR.n, NEAR.res),
  fn: normals(T.far, FAR.n, FAR.res),
  ice: ice(),
  farIce: SNOW.ice ? farIce() : null,
});
export const plain = () => ({ noise: noise3(), detail: detail() }); // these need no heights
