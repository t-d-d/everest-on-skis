// The buildings of a mountain that has any: where they really stand, with roofs of the shape the laser found (ground/built.json, made by the mountain's own tools).
// A building: look (below), roof: the corners of its roof, walls: of its walls, both [x, z]; and the shape of the roof, u: which way its ridge runs, at: its profile across that, [place, height], and how much it tilts along it, from mid
import * as THREE from 'three';
import { height } from './core.js';
import { BOARDS, CONCRETE, GLASS, METAL, PLANKS, SNOW, STONE, Solid } from './solid.js';

const DARK = [0.085, 0.05, 0.03],
  WHITE = [0.55, 0.55, 0.53],
  GREY = [0.25, 0.25, 0.245];
// wall: colour and what it is made of; gable: the same for the part above the eaves; trim: the edge of the roof; roof: what is on it, if not snow; out: how far it stands over; bay: metres from window to window; rows: how many rows of windows, if not all the way down; open: raised on columns, with walls only this far down
const LOOKS = {
  chalet: { wall: [[0.3, 0.27, 0.23], STONE], gable: [[0.2, 0.105, 0.055], PLANKS], trim: DARK, out: 0.9, bay: 2.9 },
  timber: { wall: [[0.27, 0.145, 0.07], PLANKS], trim: DARK, out: 0.4, bay: 3.4 },
  garage: { wall: [[0.25, 0.115, 0.045], BOARDS], trim: DARK, out: 0.15, bay: 0 }, // where the chairs spend the night
  hut: { wall: [[0.21, 0.125, 0.075], BOARDS], trim: DARK, out: 0.4, bay: 3, rows: 1 },
  concrete: { wall: [[0.33, 0.32, 0.295], CONCRETE], trim: GREY, out: 0.15, bay: 4.6, rows: 1 },
  stone: { wall: [[0.33, 0.3, 0.27], STONE], trim: GREY, out: 0.15, bay: 3 },
  white: { wall: [[0.62, 0.61, 0.57], CONCRETE], trim: [0.09, 0.09, 0.095], out: 0.25, bay: 2.7 }, // whitewashed
  granite: { wall: [[0.25, 0.25, 0.24], STONE], trim: [0.2, 0.2, 0.195], out: 0.15, bay: 2.4, rows: 1 },
  station: { wall: [[0.46, 0.42, 0.33], CONCRETE], gable: [[0.3, 0.035, 0.03], PLANKS], trim: [0.3, 0.035, 0.03], out: 0.4, bay: 3 },
  metal: { wall: [[0.33, 0.37, 0.41], METAL], trim: GREY, out: 0.15, bay: 0 },
  barrel: {
    wall: [[0.1, 0.1, 0.1], GLASS],
    base: [[0.4, 0.39, 0.36], CONCRETE],
    trim: WHITE,
    roof: [[0.2, 0.245, 0.29], METAL],
    out: 0.8,
    bay: 0,
  },
  cover: { wall: [[0.46, 0.165, 0.045], BOARDS], trim: WHITE, out: 0.15, bay: 0, open: 2.5 },
};
const SLID = [[0.17, 0.155, 0.14], METAL]; // too steep for snow to stay on
const DEEP = 14; // no wall is higher than this: at the edge of a cliff the rest is rock
export const roofAt = (h, x, z) => {
  const [a, b] = h.u,
    c = z * a - x * b,
    p = h.at;
  let i = 1;
  while (i < p.length - 1 && c > p[i][0]) i++;
  const [c0, y0] = p[i - 1],
    [c1, y1] = p[i];
  return y0 + ((y1 - y0) * (c - c0)) / (c1 - c0) + h.tilt * (x * a + z * b - h.mid);
};
// the part of a flat shape on one side of a line across
const cut = (p, side) =>
  p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length],
      s = side(a),
      t = side(b),
      out = s >= 0 ? [a] : [];
    if (s * t < 0) out.push([a[0] + ((b[0] - a[0]) * s) / (s - t), a[1] + ((b[1] - a[1]) * s) / (s - t)]);
    return out;
  });
// the same outline with more corners: where the roof bends, and every few metres
function fine(h, p, step) {
  const c = ([x, z]) => z * h.u[0] - x * h.u[1];
  return p.flatMap((a, i) => {
    const b = p[(i + 1) % p.length],
      n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step),
      t = Array.from({ length: n }, (_, k) => k / n);
    for (const [k] of h.at.slice(1, -1)) {
      const s = (k - c(a)) / (c(b) - c(a));
      if (s > 0.001 && s < 0.999) t.push(s);
    }
    return t.sort((x, y) => x - y).map(s => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, i]);
  });
}
// what shade.js needs to know of it
export const shadow = h => {
  const p = h.roof.map(([x, z]) => [x, height(x, z, 1), z]);
  return { p, top: h.roof.map(q => roofAt(h, ...q)), low: LOOKS[h.look].open ?? true };
};
export function house(h) {
  const L = LOOKS[h.look],
    [a, b] = h.u,
    x0 = h.roof[0][0],
    z0 = h.roof[0][1],
    s = new Solid([x0, h.at[0][1], z0]),
    c = ([x, z]) => z * a - x * b,
    top = ([x, z]) => roofAt(h, x, z),
    steep = i => (h.at[i + 1][1] - h.at[i][1]) / (h.at[i + 1][0] - h.at[i][0]),
    lies = L.roof ? 0 : 0.42, // how deep the snow lies
    edge = fine(h, h.roof, 6);
  // the roof, strip by strip between its bends, and its underside
  const slopes = h.at.slice(1).map((_, i) => steep(i)),
    lean = i => (h.at.length < 5 ? null : ((slopes[i - 1] ?? slopes[i]) + (slopes[i] ?? slopes[i - 1])) / 2);
  for (let i = 0; i < slopes.length; i++) {
    const lo = i ? h.at[i][0] : -1e9,
      hi = i < slopes.length - 1 ? h.at[i + 1][0] : 1e9,
      p = cut(
        cut(h.roof, q => c(q) - lo),
        q => hi - c(q),
      );
    if (p.length < 3) continue;
    const norm = m => {
        const n = [m * b - h.tilt * a, 1, -m * a - h.tilt * b],
          l = Math.hypot(...n);
        return n.map(v => v / l);
      },
      at = q => {
        if (lean(i) === null) return norm(slopes[i]);
        const t = (c(q) - h.at[i][0]) / (h.at[i + 1][0] - h.at[i][0]);
        return norm(lean(i) * (1 - t) + lean(i + 1) * t);
      },
      [tone, kind] = L.roof ?? (Math.abs(slopes[i]) > 0.85 ? SLID : [[1, 1, 1], SNOW]);
    for (const t of THREE.ShapeUtils.triangulateShape(
      p.map(q => new THREE.Vector2(...q)),
      [],
    )) {
      const q = t.map(k => p[k]);
      s.piece(
        q.map(k => [k[0], top(k) + lies, k[1]]),
        tone,
        { kind, n: q.map(at), uv: q.map(k => [k[0] * a + k[1] * b, c(k)]) },
      );
      s.piece(
        q.map(k => [k[0], top(k) - 0.3, k[1]]),
        L.open ? [0.3, 0.13, 0.05] : DARK,
        { n: [0, -1, 0] },
      );
    }
  }
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length],
      side = (u, v, tone, kind) =>
        s.piece(
          [
            [p[0], top(p) + u, p[1]],
            [q[0], top(q) + u, q[1]],
            [q[0], top(q) + v, q[1]],
            [p[0], top(p) + v, p[1]],
          ],
          tone,
          { kind },
        );
    side(-0.34, 0.03, L.trim);
    if (lies) side(0.03, lies, [1, 1, 1], SNOW);
  });
  // the walls
  const wall = fine(h, h.walls, 3),
    eaves = Math.min(...h.at.map(k => k[1]), ...wall.map(top)),
    ground = p => height(p[0], p[1], 1);
  for (let k = 0; k < h.walls.length; k++) {
    const p = [...wall.filter(q => q[2] === k), h.walls[(k + 1) % h.walls.length]],
      long = Math.hypot(p.at(-1)[0] - p[0][0], p.at(-1)[1] - p[0][1]),
      bays = L.bay && long > 2.6 ? Math.max(1, Math.round(long / L.bay)) : 0;
    const strip = (lo, hi, [tone, kind], win) => {
      for (let i = 0; i < p.length - 1; i++) {
        const q = [p[i], p[i + 1]],
          along = q.map(e => Math.hypot(e[0] - p[0][0], e[1] - p[0][1])),
          y = [lo(q[0]), lo(q[1]), hi(q[1]), hi(q[0])],
          e = [0, 1, 1, 0];
        if (y[2] - y[1] < 0.02 && y[3] - y[0] < 0.02) continue;
        s.piece(
          e.map((j, n) => [q[j][0], y[n], q[j][1]]),
          tone,
          {
            kind,
            uv: e.map((j, n) => [along[j], y[n] - eaves]),
            bays: win && bays ? e.map(j => (along[j] / long) * bays) : null,
            eave: e.map((j, n) => [top(q[j]) - y[n], L.out]),
          },
        );
      }
    };
    const foot = q => (L.open ? top(q) - L.open : Math.max(ground(q) - 1.5, top(q) - DEEP)),
      split = q => Math.min(top(q), Math.max(eaves, foot(q)));
    if (L.base) {
      const line = Math.max(...p.map(ground)) + 0.9, // level along each wall
        at = q => Math.min(top(q), Math.max(foot(q), line));
      strip(foot, at, L.base);
      strip(at, top, L.wall);
    } else {
      const low = q => (L.rows ? Math.max(foot(q), Math.min(split(q), eaves - 2.75 * L.rows)) : foot(q));
      strip(foot, low, L.wall);
      strip(low, split, L.wall, true);
      strip(split, top, L.gable ?? L.wall);
    }
  }
  if (L.open) under(h, s, top, L.open);
  s.stand();
  return s;
}
// a lift's station under its cover: a white edge, the dark slot the chairs run in, a boarded underside, and what it all stands on
function under(h, s, top, open) {
  const p = h.walls,
    mid = p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0]),
    [a, b] = h.u,
    long = p.map(q => (q[0] - mid[0]) * a + (q[1] - mid[1]) * b),
    y = Math.min(...p.map(top)) - open,
    ring = (k, y) => p.map(q => [mid[0] + (q[0] - mid[0]) * k, y, mid[1] + (q[1] - mid[1]) * k]),
    band = (k, y0, y1, tone) => {
      const lo = ring(k, y0),
        hi = ring(k, y1);
      lo.forEach((q, i) => s.piece([q, lo[(i + 1) % lo.length], hi[(i + 1) % lo.length], hi[i]], tone));
    };
  band(1.012, y - 0.05, y + 0.32, WHITE);
  band(0.8, y - 0.9, y + 0.2, [0.02, 0.02, 0.022]);
  band(0.84, y - 1.1, y - 0.5, WHITE);
  for (const t of THREE.ShapeUtils.triangulateShape(
    p.map(q => new THREE.Vector2(...q)),
    [],
  )) {
    const r = ring(0.84, y - 1.1);
    s.piece(
      t.map(k => r[k]),
      [0.32, 0.14, 0.05],
      { kind: BOARDS, n: [0, -1, 0], uv: t.map(k => [r[k][0], r[k][2]]) },
    );
  }
  for (const k of [0.45, -0.45]) {
    const e = (k > 0 ? Math.max(...long) : Math.min(...long)) * Math.abs(k) * 1.1,
      x = mid[0] + a * e,
      z = mid[1] + b * e;
    s.beam([x, height(x, z, 1) - 1.5, z], [x, y - 1, z], 1.7, 1, [0.3, 0.3, 0.27], [-b, 0, a], CONCRETE);
  }
}
