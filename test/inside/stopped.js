// Where he looks once he has turned into the hill and stopped: where his skis point, never further up the hill than that, and after a while down it. Also on gentle snow, where his skis swing across the hill after he has stopped. In degrees from straight down
import { go } from './helpers.js';
import { base } from '/game/core.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    deg = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) * 57.3),
    way = q => {
      const d = new V(0, 0, -1).transformDirection(q.matrixWorld);
      return Math.atan2(d.x, -d.z);
    },
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t);
  g.radio.on = false;
  g.tilt.step = () => {};
  g.scale = 0.1;
  g.resize();
  const spots = [];
  for (let d = 100; d < g.T.line.len - 300 && spots.length < 10; d += g.T.line.len / 80) {
    go(d, false, 1, 0);
    if (s.slope > 9 && s.slope < 32 && s.stony < 0.05 && s.slick < 0.2) spots.push(d);
  }
  for (const [cam, view] of [
    [0, 'head cam'],
    [1, 'follow'],
  ]) {
    let n = 0,
      up = 0,
      gentle = 0,
      end = 0,
      ends = 0,
      twist = 0;
    for (const d of spots)
      for (const side of [1, -1])
        for (const how of ['held', 'back', 'stop']) {
          go(d, false, cam, 0);
          s.fresh = s.held = false;
          s.yaw = Math.atan2(s.n.x, -s.n.z);
          s.v.set(Math.sin(s.yaw) * 6, 0, -Math.cos(s.yaw) * 6);
          s.speed = 6;
          let still = -1;
          for (let i = 0; i < 60 * 16 && still < 8 * 60; i++) {
            for (const q in g.K) g.K[q] = 0;
            if (still < 0) {
              if (how !== 'stop' || i < 70) g.K[side > 0 ? 'arrowright' : 'arrowleft'] = 1;
              else g.K[' '] = 1;
              if (how === 'back') g.K.arrowdown = 1;
            }
            g.busy = false;
            g.sim(1 / 60);
            if (s.fall || s.lost) break;
            if (still >= 0 && !s.held) break; // he slid off again
            if (s.held) still++;
            if (still !== 120 && still !== 8 * 60) continue;
            s.pose(false);
            s.g.updateMatrixWorld(true);
            const x = base(s.p.x - 15, s.p.z) - base(s.p.x + 15, s.p.z),
              z = base(s.p.x, s.p.z - 15) - base(s.p.x, s.p.z + 15),
              here = Math.atan2(s.n.x, -s.n.z),
              head = way(s.head);
            if (still === 120) {
              n++;
              gentle += s.slope < 13;
              twist = Math.max(twist, deg(s.yo));
              up = Math.max(up, deg(head - here) - deg(way(s.skis[0]) - here));
            } else if (s.slope > 13 && Math.hypot(x, z) / 30 > 0.1 && deg(here - Math.atan2(x, -z)) < 60) {
              // on snow so gentle that he can stand any way he likes he stays as he stopped, and looks where his skis point, up the hill too. In a dip the snow under him falls one way and the hill another, and neither is down
              ends++;
              end = Math.max(end, Math.min(deg(head - here), deg(head - Math.atan2(x, -z)))); // down the snow he stands on, or down the hill around it
            }
          }
        }
    say(
      n > 8 && up < 18,
      `${view}: two seconds after ${n} stops, ${gentle} of them on gentle snow, he looks at most ${up.toFixed(0)}° further up the hill than his skis point (they swung by up to ${twist.toFixed(0)}°)`,
    );
    say(ends > 4 && end < 60, `${view}: after eight seconds, ${ends} times, he looks down the hill, ${end.toFixed(0)}° off it at most`);
  }
  return o;
}
