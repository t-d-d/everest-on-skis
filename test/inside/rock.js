// over bare rock at a crawl and at speed: does he get across, how often do the skis knock, and when is he thrown

import { start } from './helpers.js';

export default async function (g) {
  const c = await import(new URL('game/core.js', document.baseURI).href);
  await g.begin(start('balcony'));
  const s = g.skier,
    o = [],
    spots = [];
  for (let x = -6000; x < 4000 && spots.length < 400; x += 53)
    for (let z = -1000; z < 6000; z += 71) {
      if (c.rockAt(x, z) < 0.65) continue;
      s.place(x, z, 0);
      for (let i = 0; i < 4; i++) s.step(0.011, g.inp);
      if (s.lost || s.slope < 4 || s.slope > 32) continue;
      let ok = 1;
      for (let q = 2; q < 14; q += 3)
        if (c.rockAt(x + (s.n.x / Math.hypot(s.n.x, s.n.z)) * q, z + (s.n.z / Math.hypot(s.n.x, s.n.z)) * q) < 0.6) ok = 0;
      if (ok) spots.push([x, z, s.slope]);
    }
  const pick = spots.filter((_, i) => i % Math.ceil(spots.length / 24) === 0);
  o.push('rocky spots ' + spots.length + ' tried ' + pick.length);
  for (const v of [1, 3, 5, 8, 12]) {
    let thrown = 0,
      big = 0,
      far = 0,
      kn = 0,
      T = 0,
      stuck = 0,
      first = [];
    for (const [x, z] of pick) {
      s.place(x, z, 0);
      for (let i = 0; i < 4; i++) s.step(0.011, g.inp);
      s.yaw = Math.atan2(s.n.x, -s.n.z);
      s.held = false;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.speed = v;
      const p = s.p.clone();
      s.fx.length = 0;
      let t = 0;
      for (; t < 8 && !s.fall && !s.lost; t += 0.011) {
        const slow = s.speed > v + 0.5;
        s.step(0.011, { ...g.inp, go: !slow, stop: false, back: slow ? 1 : 0, steer: 0 });
        if (s.stony < 0.2) break;
      }
      T += t;
      kn += s.fx.filter(f => f[0] === 'stone').length;
      if (s.fall) {
        thrown++;
        if (s.rag) big++;
        first.push(+t.toFixed(1));
      }
      const d = p.distanceTo(s.p);
      far += d;
      if (d < 1.5 && !s.fall) stuck++;
    }
    o.push(
      (v * 3.6).toFixed(0) +
        ' km/h: thrown ' +
        thrown +
        ' (fatal ' +
        big +
        ') knocks/s ' +
        (kn / T).toFixed(1) +
        ' mean m ' +
        (far / pick.length).toFixed(0) +
        ' secs ' +
        (T / pick.length).toFixed(1) +
        ' stuck ' +
        stuck,
    );
  }
  s.lost = null;
  return o;
}
