// Dry stone walls: they stand out of the snow where they should, leave the way down open, stop him on skis, and let him climb over on foot
import { face, go } from './helpers.js';
export default async g => {
  const { T, height, along } = await import('/game/core.js'),
    { walls, overWall } = await import('/game/walls.js'),
    { built } = await import('/game/lifts.js'),
    s = g.skier,
    bad = [],
    run = (n, keys, each) => {
      for (let i = 0; i < n; i++) {
        for (const k in g.K) g.K[k] = 0;
        Object.assign(g.K, keys);
        g.busy = false;
        g.sim(1 / 60);
        if (each?.() || s.lost) break;
      }
      for (const k in g.K) g.K[k] = 0;
    };
  if (!walls.n) return { result: 'FAILED', bad: ['no walls here'] };
  g.radio.on = false;
  // how much of them shows
  const out = [];
  for (const a of walls.at) for (let i = 0; i < a.length; i += 3) out.push(a[i + 2] - height(a[i], a[i + 1], 1));
  out.sort((a, b) => a - b);
  const share = q => +out[Math.floor(q * (out.length - 1))].toFixed(2);
  if (share(0.5) < 0.2 || share(0.5) > 1.3) bad.push(`half of them stand ${share(0.5)} m out of the snow`);
  if (share(0.99) > 2) bad.push(`some stand ${share(0.99)} m out of it`);
  // nothing in his way
  for (let d = 0; d < T.line.len; d += 1) {
    const [x, z] = along(d),
      y = height(x, z, 1);
    if (built.near({ x, y, z }, 1).some(b => Math.hypot(b.x - x, b.z - z) < b.r + 1)) bad.push(`something stands in the way ${d} m down`);
  }
  // three walls that stand well out of gentle snow, each with a side to come from
  const spots = [];
  for (const a of walls.at)
    for (let i = 9; i < a.length - 12 && spots.length < 3; i += 3) {
      const [x, z, top, X, Z] = a.slice(i, i + 5),
        l = Math.hypot(X - x, Z - z),
        n = [-(Z - z) / l, (X - x) / l],
        h = r => height(x + n[0] * r, z + n[1] * r, 1),
        o = top - h(0);
      if (o < 0.6 || o > 1 || [-9, -5, 5, 9].some(r => Math.abs(h(r) - h(0)) > Math.abs(r) * 0.2)) continue;
      if (
        spots.some(q => Math.hypot(q.x - x, q.z - z) < 60) ||
        [-6, 6].some(r => built.near({ x: x + n[0] * r, y: h(r), z: z + n[1] * r }, 3).length)
      )
        continue;
      const k = h(7) > h(-7) ? 1 : -1; // from above
      spots.push({ x, z, top, o, n: [n[0] * k, n[1] * k] });
    }
  if (spots.length < 3) bad.push(`only ${spots.length} places to try it`);
  const start = (q, r, v = 0) => {
      go(300, false, 1, 0);
      face(q.x + q.n[0] * r, q.z + q.n[1] * r, Math.atan2(-q.n[0], q.n[1]));
      s.held = !v;
      s.nag = 0;
      s.why = s.lost = s.said = '';
      s.v.set(-q.n[0] * v, 0, -q.n[1] * v);
    },
    side = q => (s.p.x - q.x) * q.n[0] + (s.p.z - q.z) * q.n[1],
    seen = [];
  for (const q of spots) {
    const r = { out: +q.o.toFixed(2) };
    start(q, 6, 11);
    run(120, {}, () => s.why);
    r.fast = s.why;
    if (!/wall/.test(s.why)) bad.push(`at 11 m/s: ${s.why || 'nothing happened'}`);
    start(q, 3, 2.5);
    run(90, {}, () => s.why);
    r.slow = +side(q).toFixed(1);
    if (s.why || side(q) < 0.3) bad.push(`at 2.5 m/s: ${s.why || 'he went through'}`);
    // skis off, and over it
    start(q, 3.5);
    if (!s.swap()) bad.push(`his skis stay on: ${s.said}`);
    run(150, {});
    let up = -9,
      on = null;
    const from = height(q.x, q.z, 1);
    let t = 0;
    run(60 * 14, { arrowup: 1 }, () => {
      t++;
      up = Math.max(up, s.p.y - from);
      if (on === null && Math.abs(side(q)) < 0.15) on = s.swap();
      return side(q) < -2.5 || s.why;
    });
    r.over = [+up.toFixed(2), +(t / 60).toFixed(1)];
    if (s.why || side(q) > -2.4) bad.push(`climbing over: ${s.why || `he got to ${side(q).toFixed(1)} m`}`);
    if (up < q.o * 0.7) bad.push(`he went through a wall of ${q.o.toFixed(1)} m, ${up.toFixed(1)} m up`);
    if (on) bad.push('he put his skis on standing on top of it');
    if (Math.abs(overWall(s.p.x, s.p.z, s.p.y) - s.p.y) > 0.01 || Math.abs(s.p.y - height(s.p.x, s.p.z, 1)) > 0.25)
      bad.push('he did not come down on the other side');
    if (!s.swap()) bad.push(`his skis do not go on again: ${s.said}`);
    seen.push(r);
  }
  return {
    result: bad.length ? 'FAILED' : 'all good',
    'out of the snow, m': [0.1, 0.25, 0.5, 0.75, 0.9].map(share),
    seen,
    bad: bad.slice(0, 12),
  };
};
