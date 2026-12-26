// Lifts and buildings: they stand in the snow and not on the way down, cables clear the ground, and he cannot ski through any of it
import { face, go } from './helpers.js';
const g = window.__g;
export default async () => {
  const { T, height, progress } = await import('/game/core.js'),
    { built } = await import('/game/lifts.js'),
    { roofAt } = await import('/game/houses.js'),
    bad = [];
  if (!T.built) return { bad: ['nothing is built here'] };
  const { lifts, houses } = T.built,
    off = (x, z) => progress(x, z).off,
    say = (what, x, z) => bad.push(`${what} at ${Math.round(x)}, ${Math.round(z)}`);
  let least = 1e9,
    low = 1e9;
  for (const h of houses) {
    const p = h.roof;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      for (let t = 0; t < 1; t += 0.1) least = Math.min(least, off(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
    });
    const up = p.map(([x, z]) => roofAt(h, x, z) - height(x, z, 1));
    if (Math.max(...up) < 1.2) say(`${h.look} buried`, ...p[0]);
  }
  for (const L of lifts)
    L.at.forEach(([x, z, y, lean], i) => {
      const q = L.at[i + 1],
        n = height(x, z, 1);
      if (i && q) least = Math.min(least, off(x, z));
      if (Math.abs(lean) > 8 || y - n < 2.4 || y - n > 45) say(`${L.kind} ${(y - n).toFixed(1)} m up`, x, z);
      if (!q) return;
      const l = Math.hypot(q[0] - x, q[1] - z);
      for (let t = 0.05; t < 1; t += 0.05) {
        const X = x + (q[0] - x) * t,
          Z = z + (q[1] - z) * t,
          up = y + (q[2] - y) * t - 4 * L.sag * l * l * t * (1 - t) - height(X, Z, 1);
        if (off(X, Z) < 12 && L.kind !== 'tram') low = Math.min(low, up);
        if (up < 1.5) say(`${L.kind} cable ${up.toFixed(1)} m up`, X, Z);
      }
    });
  if (least < 8) bad.push(`something stands ${least.toFixed(1)} m from the line`);
  // straight at a wall, and straight at a pylon
  const hits = {};
  const at = (name, word, x, z, dx, dz) => {
    go(1400, false, 1, 0);
    const s = g.skier;
    face(x - dx * 6, z - dz * 6, Math.atan2(dx, -dz));
    s.v.set(dx * 13, 0, dz * 13);
    s.held = false;
    s.why = '';
    let why = '',
      through = false;
    for (let i = 0; i < 150 && !why; i++) {
      g.busy = false;
      g.sim(1 / 60);
      why = s.why || s.lost || '';
      if ((s.p.x - x) * dx + (s.p.z - z) * dz > 2.5) through = true;
    }
    hits[name] = why;
    if (!why.includes(word)) bad.push(`straight at a ${name}: ${why || 'nothing happened'}${through ? ', and he went through it' : ''}`);
  };
  // where there are no lifts, only the walls are left to try
  const L = lifts.find(l => l.kind === 'chair6' && l.at.some(p => off(p[0], p[1]) < 400)),
    end = T.line.pts.at(-1),
    clear = q => Math.hypot(q[0] - end[0], q[1] - end[1]) > 200, // not by the finish, where he stops by himself
    feet = (L?.at ?? []).slice(1, -1).map(([x, z, , lean], i) => {
      const a = L.at[i],
        b = L.at[i + 2],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [x + ((b[0] - a[0]) / l) * lean, z + ((b[1] - a[1]) / l) * lean]; // it leans, so its foot is not under the cables
    }),
    p = feet.filter(clear).sort((a, b) => off(...a) - off(...b))[0];
  // from above and from close by, as deep snow would stop him
  const drop = (x, z, dx, dz) =>
      Math.min(...[6, 4, 2].map((r, i) => height(x - dx * r, z - dz * r, 1) - height(x - dx * [4, 2, 1][i], z - dz * [4, 2, 1][i], 1))),
    from =
      p &&
      Array.from({ length: 16 }, (_, i) => [Math.sin((i * Math.PI) / 8), Math.cos((i * Math.PI) / 8)]).sort(
        (a, b) => drop(p[0], p[1], ...b) - drop(p[0], p[1], ...a),
      )[0];
  if (p) at('pylon', 'pylon', p[0], p[1], ...from);
  // the nearest wall to the line that is below the snow in front of it
  let best = [1e9];
  for (const h of houses.filter(h => h.look !== 'cover')) {
    const m = h.walls.reduce((s, q) => [s[0] + q[0] / h.walls.length, s[1] + q[1] / h.walls.length], [0, 0]);
    h.walls.forEach((a, i) => {
      const b = h.walls[(i + 1) % h.walls.length],
        c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (n[0] * (m[0] - c[0]) + n[1] * (m[1] - c[1]) < 0) n = n.map(v => -v);
      if (l > 4 && clear(c) && off(...c) < best[0] && drop(...c, ...n) > 0.1) best = [off(...c), ...c, ...n];
    });
  }
  at('wall', 'building', ...best.slice(1));
  return {
    result: bad.length ? 'FAILED' : 'all good',
    buildings: houses.length,
    pylons: lifts.reduce((n, l) => n + l.at.length - 2, 0),
    'nearest to the line, m': +least.toFixed(1),
    'lowest cable over the line, m': low > 1e8 ? null : +low.toFixed(1),
    hits,
    near: p ? built.near({ x: p[0], y: height(p[0], p[1], 1), z: p[1] }, 1).length : 0,
    bad,
  };
};
