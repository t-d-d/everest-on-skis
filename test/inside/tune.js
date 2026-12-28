// resolution follows the speed of the device: a pretend device takes `full` ms for a frame at full size and `base` ms whatever the size

import { start } from './helpers.js';

export default async function (g) {
  await g.begin(start('camp2'));
  g.state = 'play';
  const o = [],
    sizes = [];
  const ride = (full, base, secs, q = () => 0) => {
    let t = 0,
      ch = [],
      slow = 0,
      s0 = g.scale;
    while (t < secs) {
      const raw = Math.max(16.7, base + full * g.scale ** 2 + q(t));
      g.clock(raw);
      g.tune(Math.min(0.05, raw / 1000));
      t += raw / 1000;
      if (raw > 30) slow += raw / 1000;
      if (g.scale !== s0) {
        ch.push(t.toFixed(0) + 's ' + g.scale.toFixed(2));
        s0 = g.scale;
      }
    }
    return { end: +g.scale.toFixed(2), slowSecs: +slow.toFixed(1), changes: ch.join(', ') };
  };
  o.push(['fast', ride(8, 2, 60)]);
  o.push(['one busy moment of 5 s', ride(8, 2, 90, t => (t < 5 ? 40 : 0))]);
  o.push(['slow phone', ride(50, 4, 180)]);
  o.push(['very slow', ride(150, 6, 120)]);
  o.push(['on the edge', ride(33, 1, 300)]);
  // a phone that is a little slow gives up a little size, and is smooth for it. If size is not what holds it up, it does not go on giving up more
  const want = (what, r, lo, hi) => o.push([(r.end >= lo && r.end <= hi ? '' : 'FAILED ') + what, r]);
  want('a little slow: a little smaller', ride(16, 6, 120), 0.74, 0.92);
  want('a little slow whatever the size: never under three quarters', ride(4, 18, 120), 0.74, 0.8);
  g.stats = { ...g.stats }; // a new run: the long waits after a slow one are forgotten
  want('smooth: full size', ride(9, 6, 120), 1, 2);
  return o;
}
