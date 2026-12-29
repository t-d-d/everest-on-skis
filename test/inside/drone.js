// the drone on the real mountain, put in different places while he makes linked turns down it: he stays in the picture and in sight, it stays off the snow, and it flies smoothly
import { go } from './helpers.js';

export default async function (g) {
  const V = g.skier.p.constructor,
    s = g.skier,
    L = [];
  let bad = 0;
  g.tilt.step = () => {};
  g.tilt.x = g.tilt.y = 0;
  const RIDES = [];
  if (!location.hash.includes('morrison')) for (const at of [600, 3300, 5400, 8200]) RIDES.push([at, 'circles', 0.45, 0.24, 18]);
  for (const at of location.hash.includes('morrison') ? [600, 1900, 2600, 3300] : [600, 1900, 3300, 5000, 9500])
    for (const w of [
      ['usual', 0.45, 0.24, 18],
      ['front, low', 3.14, 0.05, 9],
      ['side, near', 1.57, 0.12, 5],
      ['far and high', -0.6, 0.5, 80],
      ['overhead', 0, 1, 40],
    ])
      RIDES.push([at, ...w]);
  // from further off than the 40 m for which a shot is kept (shotAt), or he would begin with the one the last ride left
  for (const q of g.SHOTS.slice(1)) RIDES.push([q.d - 45, 'planned, into ' + q.at]);
  const end = g.PLACES[g.PLACES.length - 1].d - 300; // a shorter descent has no more to try
  RIDES.splice(0, RIDES.length, ...RIDES.filter(r => r[0] < end));
  let again = 0;
  for (const ride of RIDES) {
    const [at, name, side, high, far] = ride;
    go(at, false, 2, 0);
    g.scale = 0.1;
    g.resize();
    g.drone.plan(0, null, 0, true);
    if (far) {
      g.drone.turn(0, 0);
      Object.assign(g.drone, { side, high, far });
    } else {
      for (let i = 0; i < 2; i++) g.camera(0.001);
      g.drone.plan(0, g.SHOTS.filter(q => q.d <= at).pop(), 0, true);
    }
    g.setCam(2);
    let A = 0,
      wide = [0, 0],
      n = 0,
      out = 0,
      hid = 0,
      low = 99,
      turn = 0,
      pd = null,
      pv = null,
      jerk = 0,
      when = '',
      T = [];
    const dt = 1 / 40;
    for (let i = 0; i < (far ? 12 : 22) * 40; i++) {
      const t = i * dt;
      g.busy = false;
      for (const q in g.K) g.K[q] = 0;
      g.K.arrowup = +(t < 4 && s.speed < 5);
      if (s.fall || s.lost || g.home) break;
      const w = Math.sin(t * 1.7);
      if (name === 'circles') {
        g.K.arrowright = 1;
        g.K.arrowup = +(s.speed < 8);
      } else {
        if (w > 0.35) g.K.arrowright = 1;
        if (w < -0.35) g.K.arrowleft = 1;
      }
      if (s.speed > (s.slope > 30 ? 8 : 12)) g.K.arrowdown = 1; // he keeps his speed in check
      g.sim(dt);
      if (g.home) break;
      const c = g.cam3;
      c.updateMatrixWorld();
      if (t < 1) continue;
      n++;
      const h = s.p.clone();
      h.y += 1;
      const q = h.clone().project(c);
      if (Math.abs(q.x) > 0.8 || Math.abs(q.y) > 0.8 || q.z > 1) out++;
      let clear = 1;
      for (let k = 1; k < 30; k++) {
        const m = c.position.clone().lerp(h, k / 30);
        if (m.y < g.height(m.x, m.z, 1) - 0.1) clear = 0;
      }
      if (!clear) hid++;
      low = Math.min(low, c.position.y - g.height(c.position.x, c.position.z, 1));
      const d = new V();
      c.getWorldDirection(d);
      const rel = c.position.clone().sub(h);
      if (pd) {
        turn = Math.max(turn, (d.angleTo(pd) * 57.3) / dt);
        const v = rel.clone().sub(pv.r);
        const cv = c.position.clone().sub(pv.c),
          sv = s.v.clone();
        if (pv.v) {
          const j = cv.distanceTo(pv.cv) / dt / dt,
            his = sv.distanceTo(pv.sv) / dt;
          if (j - his > jerk) {
            jerk = j - his;
            when = t.toFixed(1) + ' s';
          }
        }
        T.push((d.angleTo(pd) * 57.3) / dt);
        A += Math.atan2(d.x * pd.z - d.z * pd.x, d.x * pd.x + d.z * pd.z) * -57.3;
        wide = [Math.min(wide[0], A), Math.max(wide[1], A)];
        pv = { r: rel, v, c: c.position.clone(), cv, sv };
      } else pv = { r: rel, c: c.position.clone() };
      pd = d;
    }
    // thrown by a loose stone before there was anything to see, it says nothing about the drone: once more, with other luck
    if (n <= 60 && s.fall && again < 3) {
      again++;
      RIDES.splice(RIDES.lastIndexOf(ride) + 1, 0, ride);
      continue;
    }
    again = 0;
    T.sort((a, b) => a - b);
    const mid = T[T.length >> 1] || 0;
    const good =
      n > 60 &&
      out / n < 0.02 &&
      hid / n < 0.06 &&
      low > 0.35 &&
      (high === 1 || turn < (far < 6 ? 36 : 34)) && // from very near, the same jolt of a landing is a wider angle
      (!far || high === 1 || wide[1] - wide[0] < 15);
    bad += !good;
    L.push(
      `${good ? 'ok  ' : 'FAIL'} ${at.toFixed(0)} m, ${name}: ${(n / 40).toFixed(0)} s, out of the picture ${((out / n) * 100).toFixed(0)}%, behind the snow ${((hid / n) * 100).toFixed(0)}%, lowest ${low.toFixed(1)} m, turns ${mid.toFixed(0)}, at most ${turn.toFixed(0)} deg/s and ${(wide[1] - wide[0]).toFixed(0)} deg in all, shoved at most ${jerk.toFixed(0)} m/s2 more than he is (${when})${s.fall || s.lost ? ', ends in a fall' : ''}`,
    );
  }
  return '\n' + L.join('\n') + (bad ? '\nFAILED ' + bad : '\nall good');
}
