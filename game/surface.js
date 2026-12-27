// What the snow is like underfoot. The rules are in snow.js, the numbers in settings.js and in the files of the mountain and the descent. It is drawn and skied from the same maps and the same sums, so what looks like ice is ice.
import { T, NEAR, COARSE, HALF, bil, inside } from './map.js';
import { ss, vn } from './math.js';
import { snowMap, crustMap, softOf, iceOf, crustOf } from './snow.js';
import { SNOW, SET, DAY, WHERE, MOUNTAIN } from './day.js';
import { sunAt } from './sun.js';
import { ridgeRock, ownAt, hollowAt } from './measured.js';
import { rockAt, iceAt, cwmAt, carvedAt } from './cover.js';
import { base } from './ground.js';
import { along } from './lines.js';

export const WIND = SNOW.wind;
export const DEEP = SET.soft.depth;
// the sun on the day of the descent, by the local clock
export const sunDir = hours => sunAt(WHERE, DAY.date, hours);

// The snow map is kept beside the rock in the ground picture, and the crust beside the glacier
const kindAt = (x, z) => bil(T.nm, NEAR.n, NEAR.res, 3, x, z);
const FINE = 7480; // nearer the edge than this, where fine ground gives way to coarse, there is no ice or crust
export const softAt = (x, z) => {
  if (!inside(x, z)) return 0;
  const r = ridgeRock(x, z),
    t = T.trod; // trodden down where he was put (trodden.js)
  return softOf(kindAt(x, z)) * (r > 0 ? 1 - ss(0.15, 0.5, r) : 1) * (t ? ss(t.from, t.to, Math.hypot(x - t.x, z - t.z)) : 1);
};
// The same noise as in the drawing (TERR_F in shaders.js)
const noise = (u, v, c) => {
  const d = T.detail,
    x = u * 512 - 0.5,
    y = v * 512 - 0.5,
    i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j,
    q = (p, r) => d[((r & 511) * 512 + (p & 511)) * 4 + c];
  return ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b) / 255;
};
const ragged = (x, z, y, [a, b], du = 0, dv = 0) =>
  (noise(x / 90 + du, z / 90 + dv, 0) - 0.5) * a + (noise((x + z * 0.7) / 31, (y * 1.7 + z * 0.6) / 31, 0) - 0.5) * b;
const notOnRidgeRock = (x, z) => 1 - ss(0, 0.5, ridgeRock(x, z));
// bare ice, 0 to 1
export const slickAt = (x, z, y = base(x, z)) => {
  if (!inside(x, z, FINE)) return 0;
  const i = iceOf(kindAt(x, z)),
    { edge, ragged: r } = SET.ice;
  if (i < 0.02 || !T.detail) return 0;
  return ss(edge[0], edge[1], i + ragged(x, z, y, r) * ss(0.02, 0.2, i)) * notOnRidgeRock(x, z);
};
// breakable crust, 0 to 1
export const crustAt = (x, z, y = base(x, z)) => {
  if (!inside(x, z, FINE) || !T.detail) return 0;
  const l = bil(T.nc, COARSE.n, COARSE.res, 3, x, z),
    { edge, ragged: r } = SET.crust;
  if (l < 0.02) return 0;
  const c = crustOf(l, softAt(x, z), SET.crust);
  if (c < 0.02) return 0;
  return ss(edge[0], edge[1], c + ragged(x, z, y, r, 0.37, 0.61) * ss(0.02, 0.2, c)) * notOnRidgeRock(x, z);
};
// how rough the surface skis: 1 is ordinary wind-packed snow, 0 would be a groomed run, 2 is a rattling mess
const B = SET.bumps;
export const bumpAt = (x, z) =>
  1 + rockAt(x, z) * B.rock + iceAt(x, z) * B.glacier + (carvedAt(x, z) - 0.4) * B.carved + softAt(x, z) * B.soft + slickAt(x, z) * B.ice;

export function snowInit() {
  const { n, res } = NEAR,
    x0 = -HALF,
    far = new Uint8Array(n * n).fill(99); // metres from the line he skis, or from any piste, up to 40
  for (const r of T.pistes ?? [T.line])
    for (let q = 0; q < r.len; q += 4) {
      const [x, z] = along(q, r),
        at = v => v * res + x0 + res / 2,
        i = Math.round((x - at(0)) / res),
        j = Math.round((z - at(0)) / res);
      for (let b = -5; b < 6; b++)
        for (let a = -5; a < 6; a++) {
          const k = (j + b) * n + i + a,
            d = Math.hypot(at(i + a) - x, at(j + b) - z);
          if (d < far[k]) far[k] = d;
        }
    }
  const m = T.nm,
    R = T.ridge,
    ni = T.ni,
    ground = {
      n,
      res,
      x0,
      h: T.near,
      vn,
      rock: k => m[k * 4] / 255,
      broken: iceAt,
      flat: cwmAt,
      seen: (x, z) => bil(ni, 1024, 16, 0, x, z),
      line: k => far[k],
      sun: sunDir,
      fine: R && { x: R.x, z: R.z, w: R.w, h: R.h, weight: ownAt, height: base, hollow: hollowAt },
    },
    d = snowMap(ground, SNOW),
    c = crustMap(ground, SNOW, d, COARSE.res);
  for (let k = 0; k < n * n; k++) m[k * 4 + 3] = d[k];
  for (let k = 0; k < COARSE.n ** 2; k++) T.nc[k * 4 + 3] = c[k]; // how likely crust is
  T.ni = null; // no longer needed
}
// where the wind has carved the snow into ridges (1) or packed it smooth (0)
export function carveInit() {
  snowInit();
  const RIDGES = MOUNTAIN.ridges;
  const { n, res } = COARSE;
  for (let j = 0, k = 0; j < n; j++)
    for (let i = 0; i < n; i++, k += 4) {
      const x = (i + 0.5) * res - HALF,
        z = (j + 0.5) * res - HALF,
        a = x * WIND[0] + z * WIND[1],
        b = z * WIND[0] - x * WIND[1];
      T.nc[k + 2] =
        255 *
        (1 - 0.85 * softAt(x, z)) *
        ss(0.4 - RIDGES * 0.18, 0.62 - RIDGES * 0.04, vn(a / 260 + 9, b / 130) * 0.65 + vn(a / 95, b / 60 + 4) * 0.35) *
        (1 - (0.8 * T.nc[k]) / 255) *
        (1 - (0.55 * (1 - RIDGES * 0.8) * T.nc[k + 1]) / 255);
    }
}
