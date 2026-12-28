// a simple skier: follows the line from one place on, and reports falls, top speed and how far he strayed. from: a place; to: metres down the line
import { go } from './helpers.js';

export default async function (g, { from = 'camp2', morning = true, to = 11340 }) {
  const W = a => Math.atan2(Math.sin(a), Math.cos(a));
  const bot = (d0, am, d1, wall) => {
    go(d0, am, 1, 0);
    g.skier.held = true;
    g.radio.on = true;
    g.radio.reset();
    g.radio.log = [];
    const s = g.skier,
      t0 = performance.now();
    let t = 0,
      falls = [],
      mx = 0,
      maxoff = 0,
      prof = [],
      lastd = d0,
      stall = 0,
      px = 1e9,
      pz = 0;
    while (performance.now() - t0 < wall) {
      const pr = g.progress(s.p.x, s.p.z);
      if (pr.d >= d1) break;
      maxoff = Math.max(maxoff, pr.off);
      const a = g.along(pr.d + 14 + s.speed * 1.3),
        b = Math.atan2(a[0] - s.p.x, -(a[1] - s.p.z)),
        e = W(b - s.yaw);
      for (const q in g.K) g.K[q] = 0;
      const lim = s.slope > 38 ? 8 : s.slope > 25 ? 10 : 13;
      const facing = Math.abs(e) < 1.0;
      if (s.held) {
        if (facing) g.K.arrowup = 1;
      } else if (s.speed > lim && facing) g.K.arrowdown = 1;
      else if (s.speed < (s.slope > 28 ? 1.5 : 5) && facing) g.K.arrowup = 1;
      if (e > 0.07) g.K.arrowright = 1;
      else if (e < -0.07) g.K.arrowleft = 1;
      g.busy = false;
      const l = s.lost;
      g.sim(0.033);
      t += 0.033;
      mx = Math.max(mx, s.speed);
      if (s.lost) {
        falls.push([Math.round(pr.d), s.lost, 'off ' + pr.off.toFixed(0) + ' v ' + s.speed.toFixed(0)]);
        if (falls.length > 12) break;
        const z = g.along(pr.d + 30),
          z2 = g.along(pr.d + 45);
        s.place(z[0], z[1], Math.atan2(z2[0] - z[0], -(z2[1] - z[1])));
        g.busy = false;
      }
      if (pr.d > lastd + 0.5 || Math.hypot(s.p.x - px, s.p.z - pz) > 3) {
        /* the line is marked every 20 m, so a slow climb must count as moving */ lastd = Math.max(lastd, pr.d);
        px = s.p.x;
        pz = s.p.z;
        stall = 0;
      } else if ((stall += 0.033) > 25) {
        falls.push([Math.round(pr.d), 'STALL slope ' + Math.round(s.slope) + ' off ' + Math.round(pr.off)]);
        const z = g.along(pr.d + 30),
          z2 = g.along(pr.d + 45);
        s.place(z[0], z[1], Math.atan2(z2[0] - z[0], -(z2[1] - z[1])));
        stall = 0;
        lastd = pr.d;
      }
    }
    return {
      to: Math.round(g.progress(s.p.x, s.p.z).d),
      mins: +(t / 60).toFixed(1),
      wall: Math.round((performance.now() - t0) / 1000),
      mx: +mx.toFixed(1),
      maxoff: Math.round(maxoff),
      falls,
      radio: g.radio.log.join(' '),
    };
  };
  return bot(from ? g.PLACES.find(p => p.k === from).d : 0, morning, to, 50000);
}
