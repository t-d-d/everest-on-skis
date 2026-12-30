// Straight down a steep slope he goes faster and faster, whatever the thumb does, until the air holds him or something throws him: nothing brakes him but the snow, the air and himself
import { go } from './helpers.js';

// If this one fails because he stays on his feet, the skiing has become too easy: do not loosen it
export default async function (g) {
  const o = [],
    s = g.skier,
    H = 1 / 90,
    med = l => [...l].sort((a, b) => a - b)[l.length >> 1] ?? NaN,
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    put = (d, v) => {
      go(d, false, 1, 0);
      s.step(H, { steer: 0, back: 0, go: false, stop: false });
      s.yaw = Math.atan2(s.n.x, -s.n.z);
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.v.addScaledVector(s.n, -s.v.dot(s.n)).setLength(v || 1e-6);
      s.speed = v;
      s.held = false;
    },
    spots = [];
  const look = () => {
    for (let d = 60; d < g.T.line.len - 300; d += g.T.line.len / 400) {
      put(d, 0);
      if (s.slope > 26 && s.slope < 42 && s.stony < 0.05 && s.soft < 0.4) spots.push(d);
    }
  };
  look();
  for (const p of g.STARTS) {
    if (spots.length) break;
    await g.begin(p.k); // a piste may be nowhere so steep and firm: then down another way
    look();
  }
  const S = spots.filter((_, i) => i % Math.ceil(spots.length / 20) === 0);
  // what he gains in a quarter of a second at that speed, m/s2, against what the hill gives him
  const gain = (v, q) =>
    med(
      S.map(d => {
        put(d, v);
        let k = 0,
          hill = 0;
        for (; k < 22 && !s.fall && !s.lost && !s.air; k++) {
          s.step(H, { steer: 0, back: 0, stop: false, ...q });
          hill += Math.sin(s.slope / 57.3) * 9.81;
        }
        return k < 12 ? NaN : (s.speed - v) / (k * H) / (hill / k);
      }).filter(q => !isNaN(q)),
    );
  for (const v of [10, 14, 18, 22]) {
    const M = gain(v, {}),
      F = gain(v, { go: true });
    say(
      M > 0.3 && F > M,
      `at ${(v * 3.6).toFixed(0)} km/h he keeps ${(M * 100).toFixed(0)}% of the pull of the hill, thumb in the middle, and ${(F * 100).toFixed(0)}% forward`,
    );
  }
  // let go and left to it: how fast he gets, and how it ends
  const top = [];
  let fell = 0;
  for (const d of S) {
    put(d, 8);
    let m = 0;
    for (let k = 0; k < 90 * 25 && !s.fall && !s.lost; k++) {
      const a = Math.atan2(s.n.x, -s.n.z) - s.yaw;
      s.step(H, { steer: Math.max(-0.3, Math.min(0.3, Math.atan2(Math.sin(a), Math.cos(a)) * 2)), back: 0, go: false, stop: false });
      m = Math.max(m, s.speed);
    }
    if (s.fall || s.lost) fell++;
    top.push(m * 3.6);
  }
  say(
    fell >= S.length * 0.6 && Math.max(...top) > (fell === S.length ? 75 : 90), // on rolling ground it throws him sooner
    `straight down from 29 km/h, thumb in the middle: he gets to ${med(top).toFixed(0)} km/h, at most ${Math.max(...top).toFixed(0)}, and ends in a fall ${fell} of ${S.length} times`,
  );
  return o;
}
