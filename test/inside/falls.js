// throw him down at several speeds and places: how long it lasts, what breaks, and that the body stays whole
import { face, start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    res = [];
  for (const [d, sp] of [
    [600, 6],
    [600, 12],
    [2050, 8],
    [2050, 14],
    [2050, 22],
    [3300, 16],
    [5000, 9],
    [5000, 18],
  ]) {
    const r = { d, sp, snaps: [], secs: [], up: 0, far: 0, stretch: 0, under: 0, ends: {}, fx: {} };
    for (let k = 0; k < 6; k++) {
      g.busy = false;
      const a = g.along(d + k * 7),
        b = g.along(d + k * 7 + 14);
      face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
      g.skier.rocks.update(s.p);
      for (let i = 0; i < 10; i++) s.step(0.011, g.inp);
      s.held = false;
      s.v.set(Math.sin(s.yaw) * sp, 0, -Math.cos(s.yaw) * sp);
      s.speed = sp;
      s.crash('You fell', true);
      const p0 = s.p.clone();
      let t = 0,
        hurt = 0,
        rag = s.rag;
      s.pose();
      if (s.snowed.lies.value) r.snowy = 'FAILED he is painted as snow while he falls';
      while (t < 14 && s.rag && !s.lost) {
        s.step(0.011, g.inp);
        t += 0.011;
        for (const [q] of s.fx) r.fx[q] = (r.fx[q] || 0) + 1;
        s.fx.length = 0;
        if (s.rag) {
          hurt = s.rag.snapped;
          for (const c of rag.C) if (!c.min) r.stretch = Math.max(r.stretch, Math.abs(rag.P[c.a].p.distanceTo(rag.P[c.b].p) - c.L));
          for (const q of rag.P) r.under = Math.max(r.under, g.height(q.p.x, q.p.z, 1) - q.p.y);
        }
      }
      r.far = Math.max(r.far, Math.round(p0.distanceTo(s.p)));
      r.snaps.push(hurt);
      r.secs.push(+t.toFixed(1));
      if (!s.lost) r.up++;
      const w = s.lost || 'up';
      r.ends[w] = (r.ends[w] || 0) + 1;
    }
    r.stretch = +r.stretch.toFixed(2);
    r.under = +r.under.toFixed(2);
    res.push(r);
  }
  s.lost = null;
  return res;
}
