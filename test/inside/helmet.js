// The helmet cam sits on his helmet: however he leans, turns, stops and sits, his head stays in one place in the picture, and it is his body that swings under it
import { go } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t);
  g.radio.on = false;
  g.tilt.step = () => {};
  g.scale = 0.1;
  g.resize();
  const run = (d, secs, keys) => {
    go(d, false, 0, 0);
    s.fresh = s.held = false;
    s.yaw = Math.atan2(s.n.x, -s.n.z);
    s.v.set(Math.sin(s.yaw) * 8, 0, -Math.cos(s.yaw) * 8);
    s.speed = 8;
    const x = [],
      y = [],
      lean = [];
    let was = null,
      ran = s.v.clone(),
      jump = 0;
    for (let i = 0; i < secs * 60; i++) {
      for (const q in g.K) g.K[q] = 0;
      Object.assign(g.K, keys(i / 60));
      g.busy = false;
      g.sim(1 / 60);
      if (s.fall || s.lost || s.air || g.cam !== 0) break;
      s.pose(false);
      s.g.updateMatrixWorld(true);
      const h = new V().setFromMatrixPosition(s.head.matrixWorld).applyMatrix4(g.cam3.matrixWorldInverse); // from the camera, in m: across, up, and ahead is less than nothing
      const a = [Math.atan2(h.x, -h.z) * 57.3, Math.atan2(h.y, -h.z) * 57.3];
      if (i > 20) {
        x.push(a[0]);
        y.push(a[1]);
        lean.push(Math.abs(s.lean) * 57.3);
        if (was && ran.distanceTo(s.v) < 1) jump = Math.max(jump, Math.hypot(a[0] - was[0], a[1] - was[1]));
      }
      was = a;
      ran = s.v.clone();
    }
    return { n: x.length, x: Math.max(0, ...x.map(Math.abs)), y: Math.max(...y) - Math.min(...y), lean: Math.max(0, ...lean), jump };
  };
  let to = 1;
  const link = () => {
      const a = Math.atan2(Math.sin(s.yaw - Math.atan2(s.n.x, -s.n.z)), Math.cos(s.yaw - Math.atan2(s.n.x, -s.n.z)));
      if (a * to > 0.95) to = -to;
      return { [to > 0 ? 'arrowright' : 'arrowleft']: 1 };
    },
    all = [];
  for (let d = 200; d < g.T.line.len - 400 && all.length < 9; d += g.T.line.len / 40) {
    go(d, false, 0, 0);
    if (s.slope < 10 || s.slope > 32 || s.stony > 0.05 || s.slick > 0.2) continue;
    for (const [what, keys, secs] of [
      ['turning', link, 6],
      ['stopping and sitting', t => (t < 1 ? link() : t < 3 ? { ' ': 1 } : {}), 10],
    ]) {
      const r = run(d, secs, keys);
      if (r.n > 60) all.push({ what, ...r });
    }
  }
  const most = k => Math.max(...all.map(r => r[k]));
  say(all.length > 3 && most('lean') > 20, `${all.length} runs, leaning up to ${most('lean').toFixed(0)}°`);
  say(most('x') < 18, `his head is at most ${most('x').toFixed(0)}° to the side of the middle`);
  say(most('y') < 25, `and moves up and down by at most ${most('y').toFixed(0)}°`);
  // a boulder he runs into is another matter: that is meant to be felt
  say(most('jump') < 5, `never by more than ${most('jump').toFixed(1)}° from one picture to the next`);
  return o;
}
