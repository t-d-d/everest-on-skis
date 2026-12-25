// past full size: a pretend phone takes `base` ms a frame whatever the size and `full` ms at full size, and a screen shows a frame only every 16.7 ms

import { start } from './helpers.js';

export default async function (g) {
  Object.defineProperty(window, 'devicePixelRatio', { value: 2.55, configurable: true });
  await g.begin(start('camp2'));
  g.state = 'play';
  const o = [];
  const ride = (full, base, secs, q = () => 0) => {
    g.scale = 1;
    g.resize();
    Object.assign(g.pace, { n: 0, late: 0, calm: 0, more: 3, t: 0, good: 0, wait: 10, up: 99 });
    let t = 0,
      ch = [],
      late = 0,
      n = 0,
      s0 = 1,
      s = 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    while (t < secs) {
      const w = (base + full * g.scale ** 2) * (0.94 + 0.12 * R()) + q(t),
        raw = Math.ceil(w / 16.7) * 16.7;
      g.clock(raw);
      g.tune(raw / 1000);
      t += raw / 1000;
      n++;
      late += raw > 21;
      if (Math.abs(g.scale - s0) > 1e-6) {
        ch.push(t.toFixed(0) + 's ' + g.scale.toFixed(2));
        s0 = g.scale;
      }
    }
    return { end: +g.scale.toFixed(2), late: ((late / n) * 100).toFixed(1) + '%', changes: ch.join(', ') };
  };
  o.push(['most', +g.most.toFixed(2)]);
  o.push(['fast phone', ride(3, 2, 120)]);
  o.push(['pixel 8, balcony', ride(6.4, 3.5, 300)]);
  o.push(['pixel 8, south summit', ride(9, 3.4, 600)]);
  o.push(['fast, then hot', ride(3.5, 2, 300, t => (t > 100 ? 9 : 0))]);
  o.push(['slow phone', ride(24, 4, 120)]);
  return o;
}
