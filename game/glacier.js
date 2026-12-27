// Glacier ice: rolls, blocks and crevasses. Where there is glacier, and whether it is broken or smooth, comes from the satellite; which way it moves comes from the mountain's file.
import { T, NEAR, HALF } from './map.js';
import { ss, vn, hsh } from './math.js';
import { MOUNTAIN } from './day.js';
import { routeDist } from './lines.js';

const { flow, broken, ribs: RIB, schrunds } = MOUNTAIN.glacier;
const [BX, BZ] = flow.broken,
  [SX, SZ] = flow.smooth;
// 0 where the glacier can be broken, 1 above that
export const smooth = y => ss(broken[0], broken[1], y);

// slots across the flow: s metres along it, t metres across. soft: metres their edges are spread by
const slots = (s, t, D, seed, wide, soft) => {
  const c = Math.floor(s / D);
  let best = 0;
  for (let k = c - 1; k <= c + 1; k++) {
    const h = hsh(k, seed),
      pos = (k + 0.2 + 0.6 * h) * D,
      w0 = 1 + wide * hsh(k, seed + 7);
    const on = ss(0.42, 0.62, vn(t / (D * 1.5) + h * 91, k * 7.3));
    if (on <= 0) continue;
    const w = w0 * on,
      d = Math.abs(s - pos);
    if (d < w + 0.8 + soft) best = Math.max(best, on * (1 - ss(w * 0.55 - soft, w + 0.8 + soft, d)));
  }
  return best;
};

// real icefall shapes, measured from film and joined into a sheet that repeats every 768 m
const iceTile = (s, t) => {
  const u = t / 0.75,
    v = s / 0.75,
    i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j,
    j0 = (j & 1023) << 10,
    j1 = ((j + 1) & 1023) << 10,
    i0 = i & 1023,
    i1 = (i + 1) & 1023,
    q = T.ice;
  return (q[j0 + i0] * (1 - a) + q[j0 + i1] * a) * (1 - b) + (q[j1 + i0] * (1 - a) + q[j1 + i1] * a) * b;
};

// Real crevasses that the satellite saw, but blurred: bring them back to the depth and sharp edges they have on film, softer along the ski lines
export function ribs(iceAt, cwmAt) {
  if (!RIB) return;
  const i0 = Math.round((RIB.x + HALF) / NEAR.res),
    j0 = Math.round((RIB.z + HALF) / NEAR.res),
    { w: RW, h: RH } = RIB,
    n = T.near,
    A = new Float32Array(RW * RH);
  let a = A;
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) A[j * RW + i] = n[(j + j0) * NEAR.n + i + i0];
  for (let k = 0; k < 2; k++)
    for (const [st, len, m, os] of [
      [1, RW, RH, RW],
      [RW, RH, RW, 1],
    ]) {
      const b = new Float32Array(a.length);
      for (let j = 0; j < m; j++)
        for (let i = 0; i < len; i++) {
          let s = 0;
          for (let q = -3; q < 4; q++) s += a[j * os + Math.max(0, Math.min(len - 1, i + q)) * st];
          b[j * os + i * st] = s / 7;
        }
      a = b;
    }
  T.rib = new Float32Array(RW * RH);
  for (let j = 0; j < RH; j++)
    for (let i = 0; i < RW; i++) {
      const k = j * RW + i,
        x = (i + i0 + 0.5) * NEAR.res - HALF,
        z = (j + j0 + 0.5) * NEAR.res - HALF,
        w =
          Math.min(1, iceAt(x, z) + cwmAt(x, z)) *
          smooth(a[k]) *
          ss(0, 5, Math.min(i, j, RW - 1 - i, RH - 1 - j)) *
          (i > 1 && j > 1 && i < RW - 2 && j < RH - 2
            ? 1 - ss(0.22, 0.36, Math.hypot(a[k + 2] - a[k - 2], a[k + 2 * RW] - a[k - 2 * RW]) / 32)
            : 0);
      if (w <= 0) continue;
      const d = A[k] - a[k],
        up = A[k + RW + 1],
        dn = A[k - RW - 1],
        low = A[k] <= Math.min(up, dn, A[k + RW], A[k - RW]) + 0.15;
      T.rib[k] = low ? w * Math.max(0, -d) : 0;
      n[(j + j0) * NEAR.n + i + i0] += w * (0.35 + 0.65 * ss(10, 38, routeDist(x, z))) * (2.7 * Math.tanh(d / 0.7) + 0.2 * d);
    }
}

// how deep the real trough is here
const ribAt = (x, z) => {
  const i = (x - RIB.x) / NEAR.res - 0.5,
    j = (z - RIB.z) / NEAR.res - 0.5,
    W = RIB.w;
  if (!(i > 0 && j > 0 && i < W - 2 && j < RIB.h - 2)) return -1;
  const a = Math.floor(i),
    b = Math.floor(j),
    u = i - a,
    v = j - b,
    k = b * W + a,
    q = T.rib;
  return (q[k] * (1 - u) + q[k + 1] * u) * (1 - v) + (q[k + W] * (1 - u) + q[k + W + 1] * u) * v;
};
// the box round each crack at the foot of a face, so that most places need not look
const CRACKS = schrunds.map(P => ({
  P,
  x: [Math.min(...P.map(p => p[0])) - 78, Math.max(...P.map(p => p[0])) + 72],
  z: [Math.min(...P.map(p => p[1])) - 42, Math.max(...P.map(p => p[1])) + 48],
}));

// one long roll after another, steeper on the far side: w counts them
const roll = w => {
  const fr = w - Math.floor(w);
  return ss(0, 0.72, fr) * (1 - ss(0.72, 1, fr));
};
// The shape of the ice at a spot: ic how broken it is, cw how much smooth glacier. Gives metres to add, and how far a crevasse is open there, 0 to 1. Along the ski lines everything is calmer, and the cracks are bridged with snow.
// q: the size of the squares it is for. An edge sharper than the squares comes out as a row of teeth, and a crack narrower than them as a row of dents, so far off both are spread out
const shape = { add: 0, open: 0, bridged: 0 };
export function iceShape(x, z, ic, cw, q = 1) {
  const soft = Math.max(0, q - 1) * 0.8;
  const rd = routeDist(x, z),
    far = ss(14, 40, rd),
    sA = x * BX + z * BZ,
    tA = x * -BZ + z * BX,
    sC = x * SX + z * SZ;
  let add = 0,
    c = 0;
  // long wind-smoothed rolls, across the way the broken ice moves and across the way the smooth ice does. Each has its own, and one fades into the other: rolls laid along a mix of the two come out squeezed into ripples wherever the mix changes
  const bend = vn(x / 90, z / 90) * 2.2;
  add += (ic * 0.9 * roll(sA / 58 + bend) + cw * 0.35 * roll(sC / 58 + bend)) * (0.8 + 3 * far) * (0.35 + vn(x / 130 + 5, z / 130));
  if (ic > 0.02)
    add +=
      ic *
      (0.18 + 0.95 * far) *
      (q < 2
        ? iceTile(sA, tA)
        : (iceTile(sA - q / 4, tA - q / 4) +
            iceTile(sA + q / 4, tA - q / 4) +
            iceTile(sA - q / 4, tA + q / 4) +
            iceTile(sA + q / 4, tA + q / 4)) /
          4); // the real thing, calmer along the line
  if (ic > 0.1) c = slots(sA + (vn(x / 70, z / 70) - 0.5) * 40, tA, 42, 11, 3.2, soft) * ss(0.1, 0.4, ic);
  if (RIB && cw > 0.2) {
    const r = ribAt(x, z);
    if (r >= 0) c = Math.max(c, ss(1.3 - soft * 0.25, 2.4 + soft * 0.25, r + (vn(x / 23, z / 23) - 0.5) * 1.6) * ss(0.2, 0.5, cw)); // open where the real troughs are deepest
  }
  for (const { P, x: X, z: Z } of CRACKS)
    if (z > Z[0] && z < Z[1] && x > X[0] && x < X[1])
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1],
          b = P[i],
          dx = b[0] - a[0],
          dz = b[1] - a[1];
        let u = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz);
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const d = Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz) + (vn(x / 16, z / 16) - 0.5) * 9;
        c = Math.max(c, 1 - ss(1.6 - soft, 4 + soft, Math.abs(d)));
      }
  shape.add = add;
  shape.open = c;
  shape.bridged = c * ss(15, 30, rd);
  return shape;
}
