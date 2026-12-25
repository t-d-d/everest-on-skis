// Small sums that everything uses.
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
// 0 below a, 1 above b, and a smooth step between
export const ss = (a, b, x) => {
  x = (x - a) / (b - a);
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
};
// an angle brought back to between -180 and 180 degrees
export const wrap = a => (a > Math.PI || a < -Math.PI ? a - 2 * Math.PI * Math.round(a / (2 * Math.PI)) : a);

const P = new Float32Array(65536);
{
  let s = 1234567;
  for (let i = 0; i < 65536; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    P[i] = ((s >> 8) & 0xffff) / 65535;
  }
}
// a number from 0 to 1 that belongs to a pair of whole numbers
export const hsh = (i, j) => P[((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 7) & 65535];
// smooth noise, 0 to 1, that is the same every time
export function vn(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hsh(i, j),
    b = hsh(i + 1, j),
    c = hsh(i, j + 1),
    d = hsh(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
