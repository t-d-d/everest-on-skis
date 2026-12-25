// falls of every speed on every slope: which he gets up from, how long it takes, and that he can ski on
import { face, start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    o = [];
  for (const lo of [8, 18, 26, 31, 36, 44])
    for (const sp of [4, 8, 11, 16]) {
      let r = { slope: 0, sp, up: 0, dead: 0, secs: 0, slid: 0, skisOn: true, goes: 0 },
        n = 0;
      for (let d = 60; d < 11000 && n < 5; d += 37) {
        const a = g.along(d),
          b = g.along(d + 14);
        face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
        for (let i = 0; i < 8; i++) s.step(0.011, g.inp);
        if (s.slope < lo || s.slope > lo + 4 || s.lost) continue;
        n++;
        r.slope += s.slope / 5;
        s.held = false;
        s.v.set(Math.sin(s.yaw) * sp, 0, -Math.cos(s.yaw) * sp);
        s.speed = sp;
        s.crash();
        const p = s.p.clone();
        let t = 0;
        while (s.fall && !s.lost && t < 14) {
          s.step(0.011, g.inp);
          t += 0.011;
        }
        r.secs = Math.max(r.secs, +t.toFixed(1));
        r.slid = Math.max(r.slid, Math.round(p.distanceTo(s.p)));
        if (s.lost) r.dead++;
        else {
          r.up++;
          r.skisOn = r.skisOn && s.skis.every((k, i) => s.boots[i].parent === k);
          s.held = false;
          for (let i = 0; i < 200 && !s.lost; i++) s.step(0.011, { ...g.inp, go: true });
          if (s.speed > 1 && !s.fall) r.goes++;
        }
      }
      r.slope = Math.round(r.slope);
      o.push(Object.values(r).join(' '));
    }
  s.lost = null;
  return ['slope speed up dead secs slid skisOn goes', ...o];
}
