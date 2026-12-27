// Lakes and streams: the water shows and lies in its bed, the way down stays dry, a stream slows him and a lake ends the run
import { face, go } from './helpers.js';
export default async g => {
  const { T, height, along } = await import('/game/core.js'),
    { water, wet } = await import('/game/water.js'),
    s = g.skier,
    bad = [];
  if (!water.lakes.length || !water.streams.length) return { result: 'FAILED', bad: ['no water here'] };
  g.radio.on = false;
  const r = {};
  // the lake
  for (const l of water.lakes) {
    let n = 0,
      dry = 0,
      deep = 0;
    for (let x = l.box[0]; x < l.box[2]; x += 25)
      for (let z = l.box[1]; z < l.box[3]; z += 25) {
        if (!wet(x, l.y, z)) {
          continue;
        }
        n++;
        if (height(x, z, 1) > l.y - 0.2) dry++;
        deep = Math.max(deep, l.y - height(x, z, 1));
      }
    r.lake = { places: n, deep: +deep.toFixed(1) };
    const want =
      (Math.abs(l.p.reduce((a, q, i) => a + q[0] * l.p[(i + 1) % l.p.length][1] - q[1] * l.p[(i + 1) % l.p.length][0], 0)) / 2 / 625) * 0.9;
    if (n < want || dry > n * 0.01) bad.push(`${Math.round(want)} places in the lake should be water, and ${n - dry} are`);
  }
  // the streams, where they are open and there is finer ground
  let open = 0,
    under = 0,
    high = 0;
  const own = (x, z) => T.low.some(p => x > p.x + 40 && z > p.z + 40 && x < p.x + p.w * p.step - 40 && z < p.z + p.h * p.step - 40);
  for (const a of water.streams)
    for (let i = 8; i < a.length - 8; i += 4) {
      const [x, z, y, w] = a.slice(i, i + 4);
      if (w < 0.5 || a[i - 1] < 0.5 || a[i + 7] < 0.5 || !own(x, z)) continue;
      open++;
      const h = height(x, z, 1);
      if (h > y - 0.02) under++;
      if (h < y - 1.5) high++;
    }
  r.streams = { open, 'under snow': under, 'in the air': high };
  if (under > open * 0.04) bad.push(`${under} of ${open} places in the streams are under snow`);
  if (high > open * 0.04) bad.push(`${high} of ${open} hang in the air`);
  for (let d = 0; d < T.line.len; d += 1) {
    const [x, z] = along(d);
    if (wet(x, height(x, z, 1), z)) bad.push(`the way down is wet at ${d} m`);
  }
  const run = (n, each) => {
    for (let i = 0; i < n; i++) {
      for (const k in g.K) g.K[k] = 0;
      g.K.arrowup = 1;
      g.busy = false;
      g.sim(1 / 60);
      if (each() || s.lost) break;
    }
    for (const k in g.K) g.K[k] = 0;
  };
  // it is heard close by, on the right side, and not from far away
  {
    const { hear } = await import('/game/water.js'),
      a = water.streams.find(a => a.length > 80 && [40, 44].every(i => a[i + 3] > 0.6 && own(a[i], a[i + 1]))),
      d = [a[44] - a[40], a[45] - a[41]],
      l = Math.hypot(...d),
      n = [-d[1] / l, d[0] / l],
      from = r => hear(a[40] + n[0] * r, a[42] + 1.7, a[41] + n[1] * r, n[0], n[1]),
      [close, by, left] = [from(1), from(12), from(-12)];
    r.heard = [close, by, left].map(v => v.map(k => +k.toFixed(2)));
    if (close[0] < 0.4 || by[0] > close[0] * 0.8 || by[0] < 0.05 || hear(a[40], a[42] + 300, a[41], 1, 0)[0])
      bad.push('it is not louder close by');
    if (by[1] > -0.2 || left[1] < 0.2) bad.push('it is heard on the wrong side');
  }
  // into the lake
  const l = water.lakes[0],
    [cx, cz] = l.p.reduce((m, q) => [m[0] + q[0] / l.p.length, m[1] + q[1] / l.p.length], [0, 0]),
    end = along(T.line.len - 1),
    a = Math.atan2(cx - end[0], -(cz - end[1]));
  go(300, false, 1, 0);
  let [x, z] = end;
  while (wet(x, l.y, z) !== 'lake') [x, z] = [x + Math.sin(a), z - Math.cos(a)];
  face(x - Math.sin(a) * 8, z + Math.cos(a) * 8, a);
  s.held = false;
  s.v.set(Math.sin(a) * 6, 0, -Math.cos(a) * 6);
  s.why = s.lost = '';
  run(300, () => s.why);
  r['into the lake'] = s.lost || s.why || 'nothing';
  if (!/lake/.test(s.lost)) bad.push(`into the lake: ${r['into the lake']}`);
  // down in a stream: he is told, and gets out of it again
  let q = null;
  for (const a of water.streams)
    for (let i = 24; i < a.length - 24 && !q; i += 4) if ([0, 1, 2, 3].every(k => a[i + k * 4 + 3] > 1) && own(a[i], a[i + 1]) && height(a[i], a[i + 1], 1) < a[i + 2] - 0.05) q = a.slice(i, i + 12); // prettier-ignore
  if (!q) return { result: 'FAILED', bad: [...bad, 'no stream wide enough to try'] };
  const dx = q[4] - q[0],
    dz = q[5] - q[1];
  go(300, false, 1, 0);
  face(q[0], q[1], Math.atan2(dx, -dz));
  s.held = false;
  s.nag = 0;
  s.said = s.why = s.lost = '';
  s.v.set(dx, 0, dz).normalize().multiplyScalar(3);
  let said = '';
  run(60, () => ((said ||= s.nag > 5.5 ? 'told' : ''), s.why));
  r['in a stream'] = [said, +s.speed.toFixed(1), s.lost];
  if (!said || s.lost) bad.push(`in a stream: ${said || 'nothing said'} ${s.lost}`);
  return { result: bad.length ? 'FAILED' : 'all good', ...r, bad: bad.slice(0, 12) };
};
