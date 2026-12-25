// The lines down the mountain: the one he skis, and any others. How far along one a spot is, and how far off.
import { T } from './map.js';

const NEAR_LINE = 40; // metres. Nearer than this it is known exactly, further is just "far"
const H = new Map(); // pieces of line, by the 40 m square they are in

export function index() {
  H.clear();
  for (const r of T.routes)
    r.pts.forEach((p, i) => {
      if (!i) return;
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++) {
          const k = (Math.floor(p[0] / NEAR_LINE) + a) * 4096 + Math.floor(p[1] / NEAR_LINE) + b;
          H.has(k) || H.set(k, []);
          H.get(k).push(r.pts[i - 1], p);
        }
    });
}
// how far along each point is
export function measure(r) {
  r.d = [0];
  for (let i = 1; i < r.pts.length; i++) r.d.push(r.d[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
  r.len = r.d[r.d.length - 1];
}
// metres to the nearest line, 40 at most
export function routeDist(x, z) {
  const c = H.get(Math.floor(x / NEAR_LINE) * 4096 + Math.floor(z / NEAR_LINE));
  if (!c) return NEAR_LINE;
  let m = NEAR_LINE * NEAR_LINE;
  for (let i = 0; i < c.length; i += 2) {
    const a = c[i],
      b = c[i + 1],
      dx = b[0] - a[0],
      dz = b[1] - a[1];
    let u = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-6);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const p = x - a[0] - u * dx,
      q = z - a[1] - u * dz,
      d = p * p + q * q;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
// the nearest point on a line: d metres along, off metres away
export function progress(x, z, line = T.line) {
  let m = 1e18,
    k = 0;
  line.pts.forEach((p, i) => {
    const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
    if (d < m) {
      m = d;
      k = i;
    }
  });
  return { i: k, d: line.d[k], off: Math.sqrt(m) };
}
// the point d metres along
export function along(d, line = T.line) {
  d = Math.max(0, Math.min(line.len - 0.1, d));
  let i = Math.min(line.pts.length - 2, Math.floor(d / 20));
  while (i > 0 && line.d[i] > d) i--;
  while (i < line.pts.length - 2 && line.d[i + 1] < d) i++;
  const u = (d - line.d[i]) / (line.d[i + 1] - line.d[i] || 1),
    a = line.pts[i],
    b = line.pts[i + 1];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
