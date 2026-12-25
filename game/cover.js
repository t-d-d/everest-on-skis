// What the satellite saw on the ground, each 0 to 1: rock, broken glacier, smooth glacier; and how the wind has carved the snow.
import { T, NEAR, COARSE, bil, inside } from './map.js';
import { ridgeRock, patchAt, patch } from './measured.js';

const { n, res } = COARSE;
export const satRock = (x, z) => (inside(x, z) ? bil(T.nm, NEAR.n, NEAR.res, 0, x, z) : 0);
export const iceAt = (x, z) => (inside(x, z) ? bil(T.nc, n, res, 0, x, z) : 0);
export const cwmAt = (x, z) => (inside(x, z) ? bil(T.nc, n, res, 1, x, z) : 0);
export const carvedAt = (x, z) => (inside(x, z) ? bil(T.nc, n, res, 2, x, z) : 0);
// rock as skied: what was measured counts before what the satellite saw
export const rockAt = (x, z) => {
  const r = ridgeRock(x, z);
  if (r >= 0) return r;
  const s = satRock(x, z),
    l = patchAt(x, z);
  if (!l) return s;
  const o = patch(l, l.own, x, z) / 255;
  return s * (1 - o) + (patch(l, l.rk, x, z) / 255) * o;
};
