// A quick throw of the thumb from one side to the other shifts his weight all at once: he goes light and his skis swing round. It is the same everywhere. Slowly, on a steep slope, that takes him from one traverse to the other within a metre or two; at speed his skis end up across the way he goes, and he falls
import { go } from './helpers.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    H = 1 / 90,
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
    med = l => [...l].sort((a, b) => a - b)[l.length >> 1] ?? NaN,
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    down = () => Math.atan2(s.n.x, -s.n.z),
    put = (d, v, off) => {
      go(d, false, 1, 0);
      s.step(H, { steer: 0, back: 0, go: false, stop: false });
      s.yaw = down() + off;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.v.addScaledVector(s.n, -s.v.dot(s.n));
      s.speed = v;
      s.held = false;
    },
    find = (a, b, n) => {
      const l = [];
      for (let d = 60; d < g.T.line.len - 250; d += g.T.line.len / 400) {
        put(d, 0, 0);
        if (s.slope > a && s.slope < b && s.stony < 0.05 && s.slick < 0.1 && s.crust < 0.1) l.push(d);
      }
      return l.filter((_, i) => i % Math.ceil(l.length / n) === 0);
    };
  const steep = find(34, 47, 16),
    easy = find(8, 22, 12);
  // from one traverse, over to the other
  const across = (v, thrown) => {
    const T = [],
      drop = [],
      out = [];
    for (const [i, d] of steep.entries()) {
      const way = i % 2 ? 1 : -1;
      put(d, v, -way * 1.4);
      const y = s.p.y,
        inp = { steer: way, back: 0, go: false, stop: false, throw: thrown ? way : 0 };
      let k = 0;
      for (; k < 300 && !s.fall && !s.lost && wrap(s.yaw - down()) * way < 1.25; k++) s.step(H, inp);
      if (s.fall || s.lost || k === 300) continue;
      T.push(k * H);
      drop.push(y - s.p.y);
      out.push(s.speed - v);
    }
    return { n: T.length, t: med(T), drop: med(drop), out: med(out) };
  };
  if (steep.length > 3)
    for (const v of [2.5, 4]) {
      const a = across(v, false),
        b = across(v, true),
        km = (v * 3.6).toFixed(0);
      say(
        b.n >= steep.length * 0.9 && b.t < 0.85 && b.drop < 2.2 && b.out < 2,
        `steep, at ${km} km/h: thrown he is round in ${b.t.toFixed(2)} s and ${b.drop.toFixed(1)} m of height, ${(b.out * 3.6).toFixed(0)} km/h faster, ${b.n} of ${steep.length}`,
      );
      say(!(a.t < b.t * 1.6), `  and eased over in ${a.t.toFixed(2)} s and ${a.drop.toFixed(1)} m`);
    }
  // on easy ground, faster and faster
  const fell = v => {
    let f = 0,
      n = 0;
    for (const [i, d] of easy.entries()) {
      put(d, v, 0);
      const way = i % 2 ? 1 : -1,
        inp = { steer: way, back: 0, go: true, stop: false, throw: way };
      for (let k = 0; k < 90 && !s.fall && !s.lost; k++) s.step(H, inp);
      n++;
      if (s.fall || s.lost) f++;
    }
    return f / Math.max(1, n);
  };
  const F = [4, 7, 10, 14, 18].map(fell);
  say(
    F[0] <= 0.1 && F[1] <= 0.2,
    `thrown at 14 and 25 km/h he stays on his feet: falls ${F.slice(0, 2)
      .map(q => Math.round(q * 100))
      .join(', ')}%`,
  );
  say(
    F[3] >= 0.8 && F[4] >= 0.7,
    `at 36, 50 and 65 km/h he falls: ${F.slice(2)
      .map(q => Math.round(q * 100))
      .join(', ')}%`,
  );
  return o;
}
