// skiing in to Base Camp: from the end of the line at different speeds, with and without help, he must pull up among the crowd, stay unhurt, and only then see the figures
import { face, crewFrom } from './helpers.js';

export default async function (g) {
  return await (async () => {
    const o = [],
      s = g.skier,
      T = g.T,
      b = g.PLACES.at(-1),
      st = g.PLACES.filter(p => p.grade).at(-1).k,
      K = (k, t) => dispatchEvent(new KeyboardEvent(t, { key: k }));
    for (const [v, go, back] of [
      [4, 1, 150],
      [9, 1, 150],
      [15, 1, 150],
      [22, 1, 150],
      [6, 0, -20],
    ]) {
      await g.begin(st);
      crewFrom(true, 1e9);
      const a = g.along(T.line.len - back),
        c = g.along(T.line.len - back + 12);
      face(a[0], a[1], Math.atan2(c[0] - a[0], -(c[1] - a[1])));
      s.held = false;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.speed = v;
      let t = 0,
        at = 0,
        min = 99,
        claps = 0,
        falls = 0,
        vin = 0;
      if (go) K('ArrowUp', 'keydown');
      while (g.state === 'play' && t < 90) {
        const dx = t < 1e9 ? b.tx - s.p.x : 0,
          w = Math.atan2(dx, -(b.tz - s.p.z)) - s.yaw,
          e = Math.atan2(Math.sin(w), Math.cos(w));
        K('ArrowLeft', e < -0.08 && !g.home ? 'keydown' : 'keyup');
        K('ArrowRight', e > 0.08 && !g.home ? 'keydown' : 'keyup');
        g.sim(0.033);
        g.crew.step(0.033, s, s.p, { x: 0.5, y: 0.5, z: 0.5 }, true);
        claps += g.crew.claps.splice(0).length;
        t += 0.033;
        if (s.fall || s.lost) falls++;
        if (g.home && !at) {
          at = t;
          vin = s.speed;
        }
        if (g.home > 8.5) for (const p of g.crew.list) if (p.crowd) min = Math.min(min, Math.hypot(p.x - s.p.x, p.z - s.p.z));
        if (g.home > 9 || g.busy) await new Promise(r => setTimeout(r, 30));
      }
      for (const k of ['ArrowUp', 'ArrowLeft', 'ArrowRight']) K(k, 'keyup');
      o.push(
        'in at ' +
          v +
          ' m/s: crowd reached after ' +
          at.toFixed(0) +
          ' s at ' +
          vin.toFixed(1) +
          ' m/s, stopped ' +
          Math.hypot(s.p.x - b.tx, s.p.z - b.tz).toFixed(1) +
          ' m from the spot, nearest person ' +
          min.toFixed(1) +
          ' m, claps ' +
          claps +
          ', fell ' +
          falls +
          ', then ' +
          g.state +
          ' cam ' +
          g.cam,
      );
    }
    return o;
  })();
}
