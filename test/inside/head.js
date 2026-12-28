// his head points where the player looks: skiing, stopping, turning to look down the hill, sitting down, looking left, right and up while seated, getting up and setting off. In degrees from straight down the hill
import { go } from './helpers.js';

export default async function (g) {
  const V = g.skier.p.constructor,
    s = g.skier,
    L = [],
    D = 57.3,
    Wr = a => Math.atan2(Math.sin(a), Math.cos(a)) * D;
  let bad = 0;
  g.tilt.step = () => {};
  const dirOf = o => {
    const d = new V(0, 0, -1).transformDirection(o.matrixWorld);
    return [Math.atan2(d.x, -d.z), Math.asin(d.y) * D];
  };
  for (const [at, side, cam, SPIN] of [
    [1900, 1.45, 1],
    [1900, -1.45, 0],
    [3300, 1.45, 1],
    [3300, -1.45, 0],
    [1900, 1.45, 1, 1],
  ]) {
    go(at, false, cam, 0);
    g.scale = 0.1;
    g.resize();
    s.yaw = Math.atan2(s.n.x, -s.n.z) + side;
    s.fresh = false;
    s.held = true;
    let p = null,
      pb = null,
      chest = 0,
      rate = 0,
      when = 0,
      off = 0,
      offAt = '',
      neck = 0,
      sat = 0,
      seat = [],
      row = [];
    for (let i = 0; i < 18 * 30; i++) {
      const t = i / 30;
      g.busy = false;
      for (const q in g.K) g.K[q] = 0;
      if (t < 2) g.K.arrowup = 1;
      else if (t < 3) g.K[' '] = 1;
      else if (t > 13 && t < 17) {
        g.K.arrowup = 1;
        const over = Wr(s.yaw - Math.atan2(s.n.x, -s.n.z)) * side < -(SPIN ? 900 : 60);
        if (!s.held && !over) g.K[side > 0 ? 'arrowleft' : 'arrowright'] = 1;
      }
      const e = (a, b) => Math.max(0, Math.min(1, (t - a) / 0.3, (b - t) / 0.3));
      g.tilt.x = e(8.5, 9.7) - e(10, 11.2);
      g.tilt.y = -0.6 * e(11.5, 12.5);
      const want = g.tilt.x;
      g.sim(1 / 30);
      if (s.fall) break; // too fast down a steep slope: how he falls is not what this looks at
      s.pose(false);
      const face = new V(0, 0, -1).transformDirection(s.head.matrixWorld),
        dn = Math.atan2(s.n.x, -s.n.z),
        h = dirOf(s.head),
        c = dirOf(s.torso),
        d = new V();
      g.cam3.getWorldDirection(d);
      const view = Math.atan2(d.x, -d.z),
        k = Math.abs(Wr(h[0] - c[0]));
      neck = Math.max(neck, k);
      sat = Math.max(sat, s.sit);
      if (p !== null) {
        const r = face.angleTo(p) * D * 30;
        if (t > 0.2 && (t < 8.4 || t > 12.6) && r > rate) {
          rate = r;
          when = t;
        }
      }
      p = face;
      {
        const b = new V(0, 0, -1).transformDirection(s.torso.matrixWorld);
        if (pb && t > 0.2) chest = Math.max(chest, b.angleTo(pb) * D * 30);
        pb = b;
      }
      if (cam < 2 && k < 76 && t > 1 && !want) {
        const o = Math.abs(Wr(h[0] - view));
        if ((t < 8.4 || t > 12.6) && o > off) {
          off = o;
          offAt = t.toFixed(1);
        }
      }
      for (const [q, n] of [
        [8.3, 'ahead'],
        [9.2, 'right'],
        [10.6, 'left'],
        [12, 'up'],
      ])
        if (Math.abs(t - q) < 0.016) seat.push([n, Math.round(Wr(h[0] - dn)), Math.round(h[1])]);
      if (typeof ROWS !== 'undefined' && i % 8 == 0)
        row.push(
          `${t.toFixed(1)} sit ${s.sit.toFixed(2)} skis ${Wr(s.yaw - dn).toFixed(0)} chest ${Wr(c[0] - dn).toFixed(0)} head ${Wr(h[0] - dn).toFixed(0)}/${h[1].toFixed(0)} view ${Wr(view - dn).toFixed(0)}`,
        );
    }
    const [a, r, l, u] = seat,
      good =
        sat === 1 && r[1] - a[1] > 40 && l[1] - a[1] < -40 && u[2] - a[2] > 20 && rate < (SPIN ? chest + 30 : 130) && (SPIN || off < 12);
    bad += !good;
    L.push(
      `${good ? 'ok  ' : 'FAIL'} at ${at} m, camera ${cam}${SPIN ? ', spinning right round at the end' : ''}, slope ${s.slope.toFixed(0)}: seated he looks ${seat.map(q => q[0] + ' ' + q[1] + '/' + q[2]).join(', ')}; sitting down, getting up and setting off his head turns at most ${rate.toFixed(0)} deg/s (${when.toFixed(1)} s; his shoulders ${chest.toFixed(0)}), at most ${off.toFixed(0)} from the view (${offAt} s), neck at most ${neck.toFixed(0)}`,
      ...row,
    );
  }
  return '\n' + L.join('\n') + (bad ? '\nFAILED ' + bad : '\nall good');
}
