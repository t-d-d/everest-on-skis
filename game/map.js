// The maps a mountain is made of, and how a number is read out of one.
// World units are metres. x = east, z = south, y = altitude; 0,0 is the middle of the map, which each mountain chooses for itself (tools/mountains).
// near: 8 m squares, 16 km across, for the mountain itself. far: 64 m squares, 98 km across, for everything one can see from it. These sizes are the same for every mountain.
export const NEAR = { n: 2048, size: 16384, res: 8 },
  FAR = { n: 1536, size: 98304, res: 64 },
  COARSE = { n: 512, res: 32 }; // glacier, wind and crust
export const HALF = NEAR.size / 2,
  FAR_HALF = FAR.size / 2;
export const EDGE = 8100; // nearer the edge of the near map than this nothing but height is known
export const inside = (x, z, to = EDGE) => Math.max(Math.abs(x), Math.abs(z)) <= to;
// everything loaded or worked out about the ground. Filled by load.js
export const T = {};

// a smooth height out of a grid of heights. spline: rounded off, else it goes through every point
export function cubic(g, n, fx, fz, spline) {
  let i = Math.floor(fx),
    j = Math.floor(fz);
  const u = fx - i,
    v = fz - j;
  i = i < 1 ? 1 : i > n - 3 ? n - 3 : i;
  j = j < 1 ? 1 : j > n - 3 ? n - 3 : j;
  let a0, a1, a2, a3, b0, b1, b2, b3;
  if (spline) {
    const w = 1 - u,
      q = 1 - v;
    a0 = (w * w * w) / 6;
    a1 = (4 - 6 * u * u + 3 * u * u * u) / 6;
    a3 = (u * u * u) / 6;
    a2 = 1 - a0 - a1 - a3;
    b0 = (q * q * q) / 6;
    b1 = (4 - 6 * v * v + 3 * v * v * v) / 6;
    b3 = (v * v * v) / 6;
    b2 = 1 - b0 - b1 - b3;
  } else {
    a0 = u * (-0.5 + u * (1 - 0.5 * u));
    a1 = 1 + u * u * (-2.5 + 1.5 * u);
    a2 = u * (0.5 + u * (2 - 1.5 * u));
    a3 = u * u * (-0.5 + 0.5 * u);
    b0 = v * (-0.5 + v * (1 - 0.5 * v));
    b1 = 1 + v * v * (-2.5 + 1.5 * v);
    b2 = v * (0.5 + v * (2 - 1.5 * v));
    b3 = v * v * (-0.5 + 0.5 * v);
  }
  const k = (j - 1) * n + i - 1,
    l = k + n,
    m = l + n,
    o = m + n;
  return (
    b0 * (a0 * g[k] + a1 * g[k + 1] + a2 * g[k + 2] + a3 * g[k + 3]) +
    b1 * (a0 * g[l] + a1 * g[l + 1] + a2 * g[l + 2] + a3 * g[l + 3]) +
    b2 * (a0 * g[m] + a1 * g[m + 1] + a2 * g[m + 2] + a3 * g[m + 3]) +
    b3 * (a0 * g[o] + a1 * g[o + 1] + a2 * g[o + 2] + a3 * g[o + 3])
  );
}
// a value from 0 to 1 out of one colour of a map picture
export function bil(d, n, res, ch, x, z) {
  let fx = (x + HALF) / res - 0.5,
    fz = (z + HALF) / res - 0.5;
  fx = fx < 0 ? 0 : fx > n - 1.01 ? n - 1.01 : fx;
  fz = fz < 0 ? 0 : fz > n - 1.01 ? n - 1.01 : fz;
  const i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = (j * n + i) * 4 + ch,
    l = k + n * 4;
  return ((d[k] * (1 - u) + d[k + 4] * u) * (1 - v) + (d[l] * (1 - u) + d[l + 4] * u) * v) / 255;
}
// 1 well inside the finely measured ground, 0 outside it
export const measured = (x, z) => {
  let k = 0;
  for (const p of T.low ?? []) k = Math.max(k, Math.min(x - p.x, z - p.z, p.x + p.w * p.step - x, p.z + p.h * p.step - z));
  return Math.min(1, k / 40);
};
