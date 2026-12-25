// pulling back: how much each amount slows him, that he still turns, and which way he goes in a side-slip

import { start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    o = [],
    W = a => Math.atan2(Math.sin(a), Math.cos(a)),
    dn = () => Math.atan2(s.n.x, -s.n.z),
    spots = [];
  for (let d = 60; d < 10500 && spots.length < 40; d += 130) {
    const a = g.along(d);
    s.place(a[0], a[1], 0);
    for (let i = 0; i < 4; i++) s.step(0.011, g.inp);
    if (s.slope > 18 && s.slope < 34 && s.rock < 0.2 && !s.lost) spots.push(a);
  }
  const put = (a, v, off) => {
      s.place(a[0], a[1], 0);
      for (let i = 0; i < 4; i++) s.step(0.011, g.inp);
      s.yaw = dn() + off;
      s.held = false;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.speed = v;
    },
    use = spots.filter((_, i) => i % Math.ceil(spots.length / 10) === 0),
    med = l => l.sort((a, b) => a - b)[l.length >> 1];
  o.push('spots ' + use.length);
  for (const b of [0, 0.25, 0.5, 0.75, 1]) {
    const v1 = [],
      v2 = [],
      tr = [],
      ang = [];
    let bad = 0;
    for (const a of use) {
      put(a, 12, 0);
      for (let t = 0; t < 3 && !s.fall && !s.lost; t += 0.011) {
        s.step(0.011, { steer: 0, go: false, stop: false, back: b });
        if (t < 1) v1[use.indexOf(a)] = s.speed;
      }
      if (s.fall || s.lost) bad++;
      v2.push(s.speed);
      put(a, 12, -0.5);
      const h = Math.atan2(s.v.x, -s.v.z);
      for (let t = 0; t < 0.7 && !s.fall && !s.lost; t += 0.011) s.step(0.011, { steer: 1, go: false, stop: false, back: b });
      tr.push(W(Math.atan2(s.v.x, -s.v.z) - h) * 57.3);
      ang.push(Math.abs(s.yo) * 57.3);
    }
    o.push(
      'back ' +
        b +
        ': 43 km/h becomes ' +
        Math.round(med(v1) * 3.6) +
        ' after 1 s, ' +
        Math.round(med(v2) * 3.6) +
        ' after 3 s | right turn in .7 s ' +
        Math.round(med(tr)) +
        ' deg, skis twisted ' +
        Math.round(med(ang)) +
        ' | fell ' +
        bad,
    );
  }
  for (const face of [-1.4, 1.4])
    for (const st of [-1, 0, 1]) {
      const r = [],
        d = [];
      let slip = 0;
      for (const a of use) {
        put(a, 1, face);
        for (let t = 0; t < 1.5; t += 0.011) s.step(0.011, { steer: 0, go: false, stop: false, back: 1 });
        const p = s.p.clone(),
          q = dn();
        for (let t = 0; t < 3 && !s.lost; t += 0.011) s.step(0.011, { steer: st, go: false, stop: false, back: 1 });
        slip += s.slipping ? 1 : 0;
        const x = s.p.x - p.x,
          z = s.p.z - p.z;
        r.push(x * Math.cos(q) + z * Math.sin(q));
        d.push(x * Math.sin(q) - z * Math.cos(q));
      }
      o.push(
        'side-slip facing ' +
          (face < 0 ? 'left' : 'right') +
          ', push ' +
          ['left', 'none', 'right'][st + 1] +
          ': right ' +
          med(r).toFixed(1) +
          ' m, down ' +
          med(d).toFixed(1) +
          ' m, slipping ' +
          slip,
      );
    }
  let jump = 0;
  for (const a of use) {
    put(a, 10, 0.4);
    let y = s.yaw + s.yo;
    for (let t = 0; t < 5 && !s.fall && !s.lost; t += 0.011) {
      s.step(0.011, { steer: 0.5, go: false, stop: false, back: Math.min(1, t / 2) });
      jump = Math.max(jump, Math.abs(W(s.yaw + s.yo - y)));
      y = s.yaw + s.yo;
    }
  }
  o.push('biggest jump of the skis in one step ' + (jump * 57.3).toFixed(1) + ' deg');
  s.lost = null;
  return o;
}
