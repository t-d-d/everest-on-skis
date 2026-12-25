// straight down at a held speed: how much of the time he is in the air, and how long he lasts; then how far he needs to stop

import { start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    o = [];
  const spots = [];
  for (let d = 100; d < 9000 && spots.length < 12; d += 61) {
    const a = g.along(d);
    s.place(a[0], a[1], 0);
    for (let i = 0; i < 6; i++) s.step(0.011, g.inp);
    if (s.slope > 24 && s.slope < 40 && !s.lost) spots.push(a);
  }
  const start = (a, v) => {
    s.place(a[0], a[1], 0);
    for (let i = 0; i < 6; i++) s.step(0.011, g.inp);
    s.yaw = Math.atan2(s.n.x, -s.n.z);
    s.held = false;
    s.v.set(Math.sin(s.yaw) * v, -Math.tan(s.slope / 57.3) * v, -Math.cos(s.yaw) * v).setLength(v);
    s.speed = v;
  };
  for (const k of [30, 45, 55, 65, 75, 90, 110]) {
    const v = k / 3.6;
    let air = 0,
      T = 0,
      falls = [],
      big = 0;
    for (const a of spots) {
      start(a, v);
      let t = 0;
      for (; t < 20 && !s.fall && !s.lost; t += 0.011) {
        const dn = Math.atan2(s.n.x, -s.n.z),
          e = Math.atan2(Math.sin(dn - s.yaw), Math.cos(dn - s.yaw));
        s.step(0.011, { ...g.inp, go: true, stop: false, back: 0, steer: Math.max(-1, Math.min(1, e * 2)) });
        if (!s.fall && !s.air) s.v.setLength(v);
        T += 0.011;
        if (s.air) air += 0.011;
      }
      if (s.fall && s.why === 'You lost control') {
        falls.push(+t.toFixed(0));
      }
    }
    let far = [];
    for (const a of spots) {
      start(a, v);
      const p = s.p.clone();
      let t = 0;
      for (; t < 25 && !s.held && !s.fall && !s.lost; t += 0.011) s.step(0.011, { ...g.inp, go: false, stop: true, back: 0, steer: 0 });
      far.push(s.held ? Math.round(p.distanceTo(s.p)) : 'x');
    }
    o.push(
      k +
        ' km/h | air ' +
        ((air / T) * 100).toFixed(0) +
        '% | lost control after s ' +
        falls.sort((a, b) => a - b).join(',') +
        ' (' +
        falls.length +
        '/' +
        spots.length +
        ') | stops in m ' +
        far.join(','),
    );
  }
  s.lost = null;
  return o;
}
