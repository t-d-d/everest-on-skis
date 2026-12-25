// flat out down hundreds of slopes: a loop that never ends shows up as this never finishing

import { start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    key = (k, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  key('ArrowUp', 1);
  const t0 = performance.now();
  let t = 0,
    runs = 0,
    hops = 0,
    was = 0,
    worst = 0;
  while (performance.now() - t0 < 30000) {
    const d = 60 + ((runs * 97) % 10500),
      a = g.along(d);
    g.busy = false;
    s.place(a[0], a[1], 0);
    for (let i = 0; i < 5; i++) s.step(0.011, g.inp);
    s.yaw = Math.atan2(s.n.x, -s.n.z);
    runs++;
    for (let i = 0; i < 700 && !s.lost; i++) {
      const q = performance.now();
      g.sim(0.033);
      worst = Math.max(worst, performance.now() - q);
      t += 0.033;
      if (s.air && !was) hops++;
      was = s.air;
    }
    s.lost = null;
    if (runs % 5 === 0) await new Promise(r => setTimeout(r, 0));
  }
  return { runs, skiedMins: Math.round(t / 60), hops, worstStepMs: Math.round(worst) };
}
