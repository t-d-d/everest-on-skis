import { face, go } from './helpers.js';

export default async function (g) {
  go(1300, true, 1, 0.05);
  g.radio.on = false;
  const s = g.skier,
    out = [];
  const step = o => {
    for (const k in g.K) g.K[k] = 0;
    Object.assign(g.K, o);
    g.busy = false;
    g.sim(0.033);
  };
  // find ground of each steepness near the line, face straight up it, push for 20 s

  for (const [lo, hi] of [
    [5, 8],
    [12, 18],
    [22, 28],
    [32, 37],
    [44, 49],
  ]) {
    let hit = null;
    for (let d = 1200; d < 9200 && !hit; d += 20)
      for (const o of [0, 40, -40, 90, -90]) {
        const a = g.along(d),
          x = a[0] + o,
          z = a[1] + o;
        face(x, z, 0);
        s.step(0.01, { steer: 0 });
        if (s.slope > lo && s.slope < hi && s.rock < 0.1) {
          hit = [x, z, s.slope];
          break;
        }
      }
    if (!hit) {
      out.push([lo, 'none']);
      continue;
    }
    const down = Math.atan2(s.n.x, -s.n.z);
    face(hit[0], hit[1], down + Math.PI);
    s.said = null;
    const y0 = s.p.y;
    let said = '',
      mode = '';
    for (let i = 0; i < 600 && !s.lost; i++) {
      step({ arrowup: 1 });
      mode = s.climb || mode;
    }
    said = document.getElementById('toast').textContent;
    const y1 = s.p.y;
    for (let i = 0; i < 60; i++) step({});
    out.push({
      slope: Math.round(hit[2]),
      mode,
      up: +(y1 - y0).toFixed(1),
      slidBack: +(y1 - s.p.y).toFixed(1),
      held: s.held,
      said,
      lost: s.lost,
      exert: +s.exert.toFixed(2),
    });
  }
  // the way a player does it: ski, stop, sit, turn uphill as he climbs, pause, climb again, then ski off
  {
    const a = g.along(2000),
      b = g.along(2014);
    face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    const r = {},
      go = (n, o) => {
        for (let i = 0; i < n; i++) step(o);
      };
    go(60, { arrowup: 1 });
    go(120, { ' ': 1 });
    r.sit = s.sit;
    let i = 0;
    const dn = () => Math.abs(Math.atan2(Math.sin(s.yaw - Math.atan2(s.n.x, -s.n.z)), Math.cos(s.yaw - Math.atan2(s.n.x, -s.n.z))));
    const dir = Math.sin(s.yaw - Math.atan2(s.n.x, -s.n.z)) > 0 ? 'arrowright' : 'arrowleft';
    while (dn() < 2.8 && i++ < 150) step({ [dir]: 1, arrowup: 1 }); // up as well: only turned up the hill, his skis run back
    r.turnSecs = +(i * 0.033).toFixed(1);
    let y = s.p.y;
    go(300, { arrowup: 1 });
    r.climb1 = +(s.p.y - y).toFixed(1);
    go(45, {});
    y = s.p.y;
    go(300, { arrowup: 1 });
    r.climb2 = +(s.p.y - y).toFixed(1);
    go(240, {});
    r.rest = [s.held, s.sit];
    y = s.p.y;
    go(240, { arrowup: 1 });
    r.skiOffDrop = +(y - s.p.y).toFixed(1);
    out.push(r);
  }
  return out;
}
