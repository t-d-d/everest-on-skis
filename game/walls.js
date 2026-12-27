// Dry stone walls, each where it really stands and as high as it really is (`walls` in ground/built.json, made by the mountain's own tools). at: one list for each wall, [x, z, height of its top] every few metres. on: the way down they are there for.
// The snow lies as deep round them as it does anywhere, and has drifted against them, so what shows is what stands out of it. On skis a wall is a wall, unless he hops over it or there is a drift up to the top. On foot he climbs over.
import { height } from './core.js';
import { DAY } from './day.js';
import { T, measured } from './map.js';
import { built } from './lifts.js';
import { ss } from './math.js';
import { DRY, SNOW, Solid } from './solid.js';

const FOOT = 0.42, // metres: half as thick as it is at the bottom, and at the top
  TOP = 0.25,
  CAP = 0.13, // snow on top
  SHOWS = 0.16, // less than this out of the snow does not stop anybody
  CELL = 8,
  FIELD = 160; // what is this near each other is drawn in one go
const STONES = [
  [0.215, 0.215, 0.205],
  [0.18, 0.185, 0.175],
  [0.235, 0.225, 0.2],
];
const rough = (x, z) => (Math.sin(x * 12.9 + z * 78.2) * 43758.5) % 1; // no two stones the same
const cells = new Map(),
  key = (x, z) => Math.floor(x / CELL) + '/' + Math.floor(z / CELL);
export const walls = { n: 0, at: [] }; // for the tests

export function wallsInit() {
  const w = T.built?.walls;
  if (!w || (w.on && w.on !== DAY.k)) return;
  const fields = new Map();
  for (const at of w.at) {
    // past the finely measured ground the snow is not where it really lies, to a metre or two. There they stand out of it as much as most do
    const a = at.slice();
    for (let i = 0; i < a.length; i += 3) {
      const k = measured(a[i], a[i + 1]);
      if (k < 1) a[i + 2] = a[i + 2] * k + (height(a[i], a[i + 1], 1) + 0.38 + 0.2 * Math.sin(i * 0.31 + a[0])) * (1 - k);
    }
    walls.at.push(a);
    const n = a.length / 3,
      // each place on it: where, which way is across, and its uneven top
      P = Array.from({ length: n }, (_, i) => {
        const k = i * 3,
          b = Math.max(0, i - 1) * 3,
          e = Math.min(n - 1, i + 1) * 3,
          l = Math.hypot(a[e] - a[b], a[e + 1] - a[b + 1]) || 1;
        return {
          x: a[k],
          z: a[k + 1],
          y: a[k + 2] + 0.07 * rough(a[k], a[k + 1]),
          sx: -(a[e + 1] - a[b + 1]) / l,
          sz: (a[e] - a[b]) / l,
          g: height(a[k], a[k + 1], 1),
        };
      });
    let far = 0;
    for (let i = 0; i < n - 1; i++) {
      const p = P[i],
        q = P[i + 1],
        long = Math.hypot(q.x - p.x, q.z - p.z),
        out = Math.max(p.y - p.g, q.y - q.g);
      if (out > SHOWS) {
        walls.n++;
        const s = { p, q, long };
        for (let t = 0; t <= 1; t += 0.5) {
          const k = key(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t);
          if (!cells.has(k)) cells.set(k, new Set());
          cells.get(k).add(s);
        }
      }
      if (out > -CAP) {
        const k = Math.round(p.x / FIELD) + '/' + Math.round(p.z / FIELD);
        if (!fields.has(k)) fields.set(k, new Solid([p.x, p.g, p.z]));
        stones(fields.get(k), p, q, far, long, i === 0 || i === n - 2, i);
      }
      far += long;
    }
  }
  for (const s of fields.values()) s.stand();
  const was = built.near;
  built.near = (p, d) => {
    const out = was(p, d);
    for (const s of around(p.x, p.z)) {
      const { x, z, y, g } = nearest(s, p.x, p.z);
      if (Math.abs(x - p.x) > d + 1 || Math.abs(z - p.z) > d + 1 || y - g < SHOWS || y < p.y) continue;
      out.push({ x, y: Math.min(y - 0.35, p.y + 0.4), z, r: 0.35, name: 'You hit a wall', wall: true });
    }
    return out;
  };
}
function* around(x, z) {
  const seen = new Set();
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const s of cells.get(key(x + i * 3, z + j * 3)) ?? [])
        if (!seen.has(s)) {
          seen.add(s);
          yield s;
        }
}
function nearest({ p, q, long }, x, z) {
  const t = Math.max(0, Math.min(1, ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / (long * long))),
    at = k => p[k] + (q[k] - p[k]) * t;
  return { x: at('x'), y: at('y'), z: at('z'), g: at('g') };
}
// how high he stands who climbs over one there, or `y` where there is none: up a step or two, over the top, and down
export function overWall(x, z, y) {
  let best = y;
  for (const s of around(x, z)) {
    const w = nearest(s, x, z);
    best = Math.max(best, y + (w.y - y) * (1 - ss(TOP + 0.05, TOP + 0.75, Math.hypot(w.x - x, w.z - z))));
  }
  return best;
}

// one length of it: two leaning faces, and the snow that lies along the top
function stones(s, p, q, far, long, end, i) {
  const at = (e, side, half, y) => [e.x + e.sx * side * half, y, e.z + e.sz * side * half],
    tone = STONES[i % 3].map((v, k) => (v + STONES[(i + 1) % 3][k]) / 2),
    low = e => e.g - 0.7;
  for (const side of [-1, 1]) {
    s.piece([at(p, side, FOOT, low(p)), at(q, side, FOOT, low(q)), at(q, side, TOP, q.y), at(p, side, TOP, p.y)], tone, {
      kind: DRY,
      uv: [
        [far, low(p) - p.y],
        [far + long, low(q) - q.y],
        [far + long, 0],
        [far, 0],
      ],
    });
    s.piece(
      [
        at(p, side, TOP + 0.02, p.y - 0.02),
        at(q, side, TOP + 0.02, q.y - 0.02),
        at(q, side, TOP * 0.55, q.y + CAP),
        at(p, side, TOP * 0.55, p.y + CAP),
      ],
      [1, 1, 1],
      { kind: SNOW },
    );
  }
  s.piece(
    [at(p, -1, TOP * 0.55, p.y + CAP), at(q, -1, TOP * 0.55, q.y + CAP), at(q, 1, TOP * 0.55, q.y + CAP), at(p, 1, TOP * 0.55, p.y + CAP)],
    [1, 1, 1],
    { kind: SNOW, n: [0, 1, 0] },
  );
  if (!end) return;
  const e = i === 0 ? p : q;
  s.piece([at(e, -1, FOOT, low(e)), at(e, 1, FOOT, low(e)), at(e, 1, TOP, e.y), at(e, -1, TOP, e.y)], tone, {
    kind: DRY,
    uv: [
      [0, low(e) - e.y],
      [FOOT * 2, low(e) - e.y],
      [FOOT * 2, 0],
      [0, 0],
    ],
  });
}
