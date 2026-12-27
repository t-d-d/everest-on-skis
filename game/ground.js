// The one height() that both physics and drawing use, and what follows from it: what holds something up, and which way the ground faces.
import { T, NEAR, FAR, HALF, FAR_HALF, cubic, inside } from './map.js';
import { ss, vn } from './math.js';
import { ridgeLift, ridgeRock, patchAt, patch } from './measured.js';
import { smooth, iceShape } from './glacier.js';
import { satRock, iceAt, cwmAt } from './cover.js';
import { MOUNTAIN } from './day.js';

const EXACT = MOUNTAIN.measured.exact;
// the ground without its small shapes
export const base = (x, z) => ground(x, z, patchAt(x, z));
function ground(x, z, l) {
  const e = HALF - Math.max(Math.abs(x), Math.abs(z)),
    w = ss(40, 700, e);
  let f = 0;
  if (w < 1) f = cubic(T.far, FAR.n, (x + FAR_HALF) / FAR.res - 0.5, (z + FAR_HALF) / FAR.res - 0.5, false);
  if (w > 0) f = f * (1 - w) + w * cubic(T.near, NEAR.n, (x + HALF) / NEAR.res - 0.5, (z + HALF) / NEAR.res - 0.5, true);
  f += ridgeLift(x, z);
  if (l) f += patch(l, l.dl, x, z);
  return f;
}

export const out = { carve: 0, raw: 0 }; // carve: how far a crevasse is open where height() was last asked, 0 to 1; raw: how far it would be without the snow that bridges it
// q: the size of the squares of the picture asking, so that far ground skips fine detail
export function height(x, z, q = 0) {
  const l = patchAt(x, z);
  let h = ground(x, z, l);
  out.carve = out.raw = 0;
  if (q > 20 || !inside(x, z, 8000)) return h;
  const own = l ? patch(l, l.own, x, z) / 255 : 0;
  let r = ridgeRock(x, z);
  if (r < 0) {
    r = satRock(x, z);
    if (l) r = r * (1 - own) + (patch(l, l.rk, x, z) / 255) * own;
  }
  const up = smooth(h),
    ic0 = iceAt(x, z) * (1 - own),
    ic = ic0 * (1 - 0.9 * up),
    cw = Math.max(cwmAt(x, z), ic0 * up) * (1 - own);
  if (r > 0.02)
    h +=
      r *
      (1 - 0.75 * own) *
      ((1 - Math.abs(vn(x / 13, z / 13) * 2 - 1)) * 3.4 +
        (vn(x / 4.7, z / 4.7) - 0.5) * 2 +
        (q < 3 ? (vn(x / 1.7, z / 1.7) - 0.5) * 0.9 : 0) -
        1.2);
  h += ((vn(x / 37, z / 37) - 0.5) * 1.1 + (vn(x / 11, z / 11) - 0.5) * 0.28) * (EXACT ? 1 - own : 1);
  if (q < 3) h += (vn((x * 0.8 + z * 0.6) / 5.5, (x * -0.6 + z * 0.8) / 1.6) - 0.5) * 0.09;
  if (ic + cw > 0.02 && q < 9) {
    const s = iceShape(x, z, ic, cw, q);
    h += s.add;
    out.raw = s.open;
    if (s.bridged > 0) {
      out.carve = s.bridged;
      h -= s.bridged * 16;
    }
  }
  return h;
}
// what holds something up that is at height y: the ground, or the overhanging snow if it is above that. out.over: how far out over the drop, 0 to 1; out.row: which stretch
export function floor(x, z, y = 1e9) {
  const h = height(x, z, 1),
    c = T.corn ? T.corn.at(x, z) : null;
  out.over = out.row = out.deck = 0;
  out.roof = 1e9;
  if (!c || c.top <= h) return h;
  if (y > c.top - 0.6) {
    out.carve = 0;
    out.deck = 1;
    if (c.a > 0.1) {
      out.over = c.a / c.reach;
      out.row = c.i;
    }
    return c.top;
  }
  if (c.under > h) out.roof = c.under;
  return h;
}
// the slope there. Close to the edge of the overhang it is the slope of the snow he stands on, not of the drop beside it
export function floorNormal(x, z, e, y) {
  if (!T.corn || !T.corn.near(x, z)) return normal(x, z, e);
  const c = floor(x, z, y),
    on = out.deck,
    f = (a, b) => floor(a, b, on ? c + e : c);
  let l = f(x - e, z),
    r = f(x + e, z),
    u = f(x, z - e),
    d = f(x, z + e);
  if (on) {
    const cut = c - e * 1.3;
    if (l < cut) l = r < cut ? c : 2 * c - r;
    if (r < cut) r = l < cut ? c : 2 * c - l;
    if (u < cut) u = d < cut ? c : 2 * c - d;
    if (d < cut) d = u < cut ? c : 2 * c - u;
  }
  const a = r - l,
    b = d - u,
    k = Math.hypot(a, 2 * e, b);
  return { x: -a / k, y: (2 * e) / k, z: -b / k };
}
export function normal(x, z, e = 1.2, o = {}) {
  const a = height(x + e, z, 1) - height(x - e, z, 1),
    b = height(x, z + e, 1) - height(x, z - e, 1),
    l = Math.hypot(a, 2 * e, b);
  o.x = -a / l;
  o.y = (2 * e) / l;
  o.z = -b / l;
  return o;
}

// The height shown to the player: the satellite model is off by some metres, so it is tied to the surveyed heights
let K;
export function hudAlt(y) {
  const { surveyed, top } = MOUNTAIN;
  K ??= [...surveyed, [T.top || top.alt, top.alt], [19999, 19999]];
  let i = 1;
  while (i < K.length - 1 && y > K[i][0]) i++;
  const a = K[i - 1],
    b = K[i];
  return a[1] + ((y - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}
