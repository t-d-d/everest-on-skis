// What the snow is like at each place on a mountain. These are the general rules: they know about wind, height, steepness and shelter, and nothing about any one mountain, or any one day, whose own numbers come in as M (the files in mountains/).
// The answer is one map, a number from 0 to 255 for each square of ground: 0 bare ice, FIRM firm wind-packed snow, 255 deep soft snow. It is one scale so that ice and soft snow can never lie on the same spot, and there is always some firm between them.
// It is both drawn and skied from this map. Nothing here touches the page or the game, so it also runs by itself (test/snow.mjs).
// The numbers in the rules themselves are in settings.js, and come in as M.set.
import { SETTINGS } from './settings.js';
import { ss, clamp as lim } from './math.js';
export const FIRM = 128;
export const softOf = k => Math.max(0, (k * 255 - FIRM) / (255 - FIRM)),
  iceOf = k => Math.max(0, (FIRM - k * 255) / FIRM); // from a map value, 0 to 1
export const along = (P, y) => {
  let i = 1;
  while (i < P.length - 1 && P[i][0] < y) i++;
  const [a, u] = P[i - 1],
    [b, v] = P[i];
  return u + (v - u) * lim((y - a) / (b - a), 0, 1);
}; // reads a list of [height, amount]

// G is the ground: n squares a side, each res metres, the first corner at (x0, x0); h heights; vn(x, y) smooth noise 0 to 1; and, for a square k at (x, z), 0 to 1: rock(k), broken(x, z) shattered glacier, flat(x, z) smooth glacier.
// seen(x, z): how sure the satellite is that ice shows there; line(k): metres from the way down.
// sun(hours): which way the sun is at that time, [x, y, z].
// fine, if there is one: a measured patch { x, z, w, h } with weight(x, z), height(x, z), hollow(x, z)
export function snowMap(G, M) {
  const { n, h } = G,
    near = box(h, n, 3),
    soft = softSnow(G, M, near),
    ice = iceOn(G, M, near, soft, M.ice && G.sun ? sunned(G, M, near) : null),
    edge = box(most(ice, n), n, 1),
    out = new Uint8Array(n * n);
  for (let k = 0; k < n * n; k++)
    out[k] = ice[k] > 0.02 ? FIRM * (1 - ice[k]) : FIRM + 0.5 + (255 - FIRM) * soft[k] * (1 - ss(0, 0.33, edge[k]));
  return out; // soft snow thins out towards the ice
}
// Breakable crust: a thin hard skin on soft snow. It is a second map, how likely it is from 0 to 255, for squares of size metres, because soft snow lies under it all the same. map is what snowMap gave.
// The wind packs a skin on the side it blows at, around the edges of the scoured ground, and lower down the sun and the night's frost do it. It is only ever read together with the soft snow (crustOf): none where there is no soft snow to cover, and none where it lies deep and sheltered
export function crustMap(G, M, map, size = 32) {
  const { n, res, h, rock, line } = G,
    { wind: W, from, glaze, crust: S, set = SETTINGS } = M,
    C = set.crust,
    q = Math.round(size / res),
    N = Math.floor(n / q),
    out = new Uint8Array(N * N);
  if (!S) return out;
  const near = box(h, n, 3),
    sun = G.sun ? sunned(G, M, near) : null;
  for (let j = 1; j < N - 1; j++)
    for (let i = 1; i < N - 1; i++) {
      const a = i * q + (q >> 1),
        b = j * q + (q >> 1),
        k = b * n + a,
        y = near[k];
      if (y < from || rock(k) > 0.45) continue;
      let soft = 0;
      for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) soft += softOf(map[(j * q + v) * n + i * q + u] / 255);
      if (soft === 0) continue;
      soft /= q * q;
      const gx = (near[k + q] - near[k - q]) / (2 * size),
        gz = (near[k + n * q] - near[k - n * q]) / (2 * size),
        s2 = gx * gx + gz * gz,
        st = Math.sqrt(s2),
        face = (gx * W[0] + gz * W[1]) / Math.sqrt(1 + s2),
        old = ss(glaze[0], glaze[1], y);
      let v = along(S.heights, y) + face * C.wind + (1 - old) * (sun ? (sun(a, b) - 0.5) * C.sun : 0);
      if (line) v *= S.line.keep + (1 - S.line.keep) * ss(S.line.near * 0.5, S.line.near * 1.5, line(k));
      out[j * N + i] = 255 * lim(v, 0, 1) * (1 - ss(C.steep[0], C.steep[1], st));
    }
  return out;
}
export const crustOf = (likely, soft, { depth: d } = SETTINGS.crust) => likely * ss(d[0], d[1], soft) * (1 - ss(d[2], d[3], soft));
function most(a, n) {
  // the highest of each square and the eight round it
  const b = a.slice();
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const v = a[j * n + i];
      if (v > 0)
        for (let q = -1; q < 2; q++)
          for (let p = -1; p < 2; p++) {
            const k = (j + q) * n + i + p;
            if (b[k] < v) b[k] = v;
          }
    }
  return b;
}
function box(a, n, r) {
  // average over a square, 2r+1 wide
  const b = new Float32Array(n * n),
    c = new Float32Array(n * n),
    w = 1 / (2 * r + 1),
    at = i => (i < 0 ? 0 : i > n - 1 ? n - 1 : i);
  for (let j = 0; j < n; j++) {
    const o = j * n;
    let s = 0;
    for (let i = -r; i <= r; i++) s += a[o + at(i)];
    for (let i = 0; i < n; i++) {
      b[o + i] = s * w;
      s += a[o + at(i + r + 1)] - a[o + at(i - r)];
    }
  }
  const s = new Float64Array(n);
  for (let j = -r; j <= r; j++) {
    const o = at(j) * n;
    for (let i = 0; i < n; i++) s[i] += b[o + i];
  }
  for (let j = 0; j < n; j++) {
    const o = j * n,
      u = at(j + r + 1) * n,
      v = at(j - r) * n;
    for (let i = 0; i < n; i++) {
      c[o + i] = s[i] * w;
      s[i] += b[u + i] - b[v + i];
    }
  }
  return c;
}
// How deep the soft snow lies, 0 to 1. The wind strips ridges and bulges, and fills hollows and the sheltered side; the steepest ground sheds it. It changes only as fast as the shape of the ground does: there are no edges
function softSnow({ n, res, x0, h, vn, rock, broken, flat, fine }, { wind: W, from, soft: S, set = SETTINGS }, near) {
  const R = set.soft,
    most = (R.patches[0] + R.patches[1]) / 2; // that chance can add
  const wide = box(h, n, 11),
    d = new Float32Array(n * n),
    mid = x0 + res / 2;
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const k = j * n + i,
        y = h[k];
      if (y < from) continue;
      const rk = rock(k);
      if (rk > 0.549) continue;
      const gx = (near[k + 1] - near[k - 1]) / (2 * res),
        gz = (near[k + n] - near[k - n]) / (2 * res),
        s2 = gx * gx + gz * gz,
        st = Math.sqrt(s2);
      if (st > R.steep[1]) continue;
      let cap = 0;
      for (const q of S.stripped ?? [])
        if (y > q[0]) {
          cap = q[1];
          break;
        }
      let v =
        along(S.heights, y) +
        lim((near[k] - y) * R.hollow, -cap, 0.5) +
        lim((wide[k] - y) * R.basin, -0.4, 0.4) -
        ((gx * W[0] + gz * W[1]) / Math.sqrt(1 + s2)) * R.wind;
      if (v < 0.095 - most) continue; // too little for the noise to make up
      const x = i * res + mid,
        z = j * res + mid,
        a = x * W[0] + z * W[1],
        b = z * W[0] - x * W[1];
      v += (vn(a / 210 + 31, b / 90) - 0.5) * R.patches[0] + (vn(a / 64, b / 34 + 8) - 0.5) * R.patches[1];
      if (v < 0.096) continue;
      d[k] =
        lim(v * 1.25 - 0.12, 0, 1) *
        (1 - ss(R.steep[0], R.steep[1], st)) *
        (1 - ss(0.294, 0.549, rk)) *
        (1 - 0.8 * broken(x, z)) *
        (1 - 0.35 * flat(x, z));
    }
  if (fine && S.fine) {
    const C = fine.height,
      F = S.fine,
      i0 = q => Math.ceil((q - mid) / res) + 1;
    for (let j = i0(fine.z); j < (fine.z + fine.h - mid) / res - 2; j++)
      for (let i = i0(fine.x); i < (fine.x + fine.w - mid) / res - 2; i++) {
        const x = i * res + mid,
          z = j * res + mid,
          w = fine.weight(x, z);
        if (!(w > 0)) continue;
        const y = C(x, z),
          st = Math.hypot(C(x + 5, z) - C(x - 5, z), C(x, z + 5) - C(x, z - 5)) / 10,
          a = x * W[0] + z * W[1],
          b = z * W[0] - x * W[1];
        const v = F.deep + lim(fine.hollow(x, z) * 0.5, -0.2, 0.25) + (vn(a / 70 + 31, b / 40) - 0.5) * 0.7,
          k = j * n + i;
        d[k] = d[k] * (1 - w) + w * lim(v, 0, 1) * (1 - 0.8 * ss(0.95, 1.7, st)) * (1 - (1 - ss(F.thin[0], F.thin[1], y)) * F.thin[2]);
      }
  }
  return box(d, n, 1);
}
// How likely the snow is to be glazed, 0 to 1: melted by the sun the day before, frozen overnight, and not yet softened again when he gets there. For every hour of the day it asks whether each place is in the sun, and how squarely.
// Worked out for squares 32 m wide, then read smoothly in between
function sunned({ n, res, x0, h, sun }, { from, glaze, when }, near) {
  const q = Math.max(1, Math.round(32 / res)),
    N = Math.floor(n / q),
    r = q * res,
    H = new Float32Array(N * N),
    a = new Float32Array(N * N),
    b = new Float32Array(N * N),
    top = glaze[1] + 50;
  let hi = 0;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const v = (H[j * N + i] = near[(j * q + (q >> 1)) * n + i * q + (q >> 1)]);
      if (v > hi) hi = v;
    }
  for (let t = 5; t < 20; t++) {
    const [sx, sy, sz] = sun(t + 0.5);
    if (sy < 0.03) continue;
    const l = Math.hypot(sx, sz) || 1e-6,
      dx = sx / l,
      dz = sz / l,
      up = sy / l;
    for (let j = 1; j < N - 1; j++)
      for (let i = 1; i < N - 1; i++) {
        const k = j * N + i,
          y = H[k];
        if (y < from || y > top) continue;
        const gx = (H[k + 1] - H[k - 1]) / (2 * r),
          gz = (H[k + N] - H[k - N]) / (2 * r),
          w = (sy - gx * sx - gz * sz) / Math.sqrt(1 + gx * gx + gz * gz);
        if (w <= 0) continue;
        let lit = 1;
        for (let s = 1.5; s < N; s = s * 1.22 + 0.5) {
          const u = Math.round(i + dx * s),
            v = Math.round(j + dz * s),
            ray = y + s * r * up;
          if (u < 0 || v < 0 || u >= N || v >= N || ray > hi) break;
          if (H[v * N + u] > ray + 8) {
            lit = 0;
            break;
          }
        }
        if (lit) {
          a[k] += w;
          b[k] += w * lim(along(when, y) - t, 0, 1);
        }
      }
  }
  for (let k = 0; k < N * N; k++) a[k] = ss(1.2, 4.2, a[k]) * (1 - ss(0.35, 1.6, b[k])); // sun the day before, and sun that morning
  return (i, j) => {
    const x = lim((i + 0.5) / q - 0.5, 0, N - 1.01),
      z = lim((j + 0.5) / q - 0.5, 0, N - 1.01),
      u = x | 0,
      v = z | 0,
      k = v * N + u,
      p = x - u,
      w = z - v;
    return (a[k] * (1 - p) + a[k + 1] * p) * (1 - w) + (a[k + N] * (1 - p) + a[k + N + 1] * p) * w;
  };
}
// Where bare ice shows, 0 to 1. Wind bares it on bulges and on the side it blows at; steep glacier holds little snow; lower down the sun melts the surface and the night freezes it. How likely it is comes first, and noise then breaks that up into patches, drawn out along the wind
function iceOn({ n, res, x0, h, vn, rock, broken, seen, line, fine }, { wind: W, from, glaze, ice: S, set = SETTINGS }, near, soft, sun) {
  const R = set.ice;
  const d = new Float32Array(n * n),
    mid = x0 + res / 2;
  if (!S) return d;
  const box4 = fine && [fine.x, fine.z, fine.x + fine.w, fine.z + fine.h];
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      // the cheap sums come first, and most squares go no further
      const k = j * n + i,
        y = h[k];
      if (y < from) continue;
      const rk = rock(k);
      if (rk > 0.45) continue;
      const x = i * res + mid,
        z = j * res + mid;
      if (box4 && x > box4[0] && z > box4[1] && x < box4[2] && z < box4[3] && fine.weight(x, z) > 0.5) continue;
      const gx = (near[k + 1] - near[k - 1]) / (2 * res),
        gz = (near[k + n] - near[k - n]) / (2 * res),
        s2 = gx * gx + gz * gz,
        st = Math.sqrt(s2),
        q = Math.sqrt(1 + s2),
        old = ss(glaze[0], glaze[1], y),
        sn = seen(x, z);
      let v = along(S.heights, y) + S.seen * sn - 0.55 * soft[k] * (1 - sn);
      if (old > 0)
        v += old * (lim((y - near[k]) * R.bulge, -0.3, 0.3) + ((gx * W[0] + gz * W[1]) / q) * R.wind + R.steep * ss(0.45, 0.9, st));
      if (old < 1 && sun)
        v += (1 - old) * (sun(i, j) * (line ? 0.85 + 0.15 * ss(S.line.near * 0.5, S.line.near * 2, line(k)) : 1) - 0.88) * R.sun; // less right by the way down
      if (v <= 0) continue;
      v *= (1 - ss(1.4, 2, st)) * (1 - ss(0.2, 0.45, rk)) * (1 - 0.6 * broken(x, z));
      if (line) v *= S.line.keep + (1 - S.line.keep) * ss(S.line.near * 0.5, S.line.near * 1.5, line(k));
      const hang = ss(0.4, 0.85, st),
        t = 0.86 - 0.56 * Math.min(1, v),
        low = t - 0.07 - 0.06 * hang,
        a = x * W[0] + z * W[1],
        b = z * W[0] - x * W[1],
        drift = (vn(a / 330 + 3, b / 240 + 40) - 0.5) * 0.3;
      let p = 0;
      if (1 + drift < low) continue;
      if (hang < 1) {
        const g = vn(a / 74 + 5, b / 36 + 60) * 0.62;
        if (hang > 0 || g + 0.38 + drift > low) p = (1 - hang) * (g + vn(a / 24 + 17, b / 15) * 0.38);
      }
      if (hang > 0) {
        const m = (gx * gx) / (s2 + 1e-6),
          run = u => vn(u / 34 + 7, y / 190) * 0.6 + vn(u / 13, y / 75 + 9) * 0.4,
          f = (m > 0.03 ? m * run(z) : m * 0.5) + (m < 0.97 ? (1 - m) * run(x) : (1 - m) * 0.5);
        p += hang * (0.5 + (f - 0.5) * (1 + 1.2 * m * (1 - m)));
      } // on steep ground it hangs in streaks down the slope
      d[k] = ss(low, t + 0.1 + 0.08 * hang, p + drift);
    }
  return d;
}
