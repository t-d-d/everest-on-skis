// How much room he needs to stop, and to slow down with the thumb pulled back. Skis across the way he goes scrape, and that holds only so much: on easy ground he stops in a few metres, the steeper it is the longer it takes, and past about 40 degrees he cannot stop at all once he is going fast. Slow, his edges cut a ledge, and hold on anything he can ski
import { go } from './helpers.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    H = 1 / 90,
    med = l => [...l].sort((a, b) => a - b)[l.length >> 1] ?? NaN,
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    put = (d, v, off = 0) => {
      go(d, false, 1, 0);
      s.step(H, { steer: 0, back: 0, go: false, stop: false });
      s.yaw = Math.atan2(s.n.x, -s.n.z) + off;
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.v.addScaledVector(s.n, -s.v.dot(s.n)).setLength(v || 1e-6);
      s.speed = v;
      s.held = false;
    },
    all = [],
    snow = { firm: [], ice: [], crust: [], deep: [] };
  for (let d = 60; d < g.T.line.len - 300; d += g.T.line.len / 700) {
    put(d, 0);
    if (s.stony < 0.05 && s.soft < 0.35 && s.slick < 0.1 && s.crust < 0.1) all.push([d, s.slope]);
    if (s.stony > 0.05 || s.slope > 38) continue;
    if (s.slick > 0.6) snow.ice.push(d);
    else if (s.slick > 0.1) continue;
    else if (s.crust > 0.6) snow.crust.push(d);
    else if (s.crust > 0.1) continue;
    else if (s.soft > 0.55) snow.deep.push(d);
    else if (s.soft < 0.2) snow.firm.push(d);
  }
  // metres until he has stopped, or has less than a third of his speed left. Only where the slope stays about the same
  const room = (a, b, v, q, to) => {
    const R = [];
    let no = 0;
    const l = all.filter(x => x[1] > a && x[1] < b);
    for (const [d] of l.filter((_, i) => i % Math.ceil(l.length / 24) === 0)) {
      put(d, v);
      let m = 0,
        k = 0,
        x = s.p.clone();
      for (; k < 90 * 8 && !s.fall && !s.lost && !s.held && s.speed > to && s.slope > a - 4 && s.slope < b + 4; k++) {
        s.step(H, { steer: 0, back: 0, go: false, stop: false, ...q });
        m += s.p.distanceTo(x);
        x = s.p.clone();
      }
      if (s.held || s.speed <= to) R.push(m);
      else if (k === 720 || s.speed > v) no++;
    }
    return { m: med(R), n: R.length, no };
  };
  const T = [];
  for (const [a, b] of [
    [5, 13],
    [16, 24],
    [26, 32],
    [33, 38],
    [41, 48],
  ])
    // prettier-ignore
    T.push([a, b, ...[4, 8, 12.5, 18].map(v => room(a, b, v, { stop: true }, 0.35)), room(a, b, 12.5, { back: 1 }, 4)]);
  for (const [a, b, ...r] of T)
    o.push(
      `${a}-${b} degrees, Stop from 14, 29, 45, 65 km/h: ${r.slice(0, 4).map(q => `${q.m.toFixed(0)} m (${q.n}, never ${q.no})`).join(', ')}. Pulled back from 45 to 14: ${r[4].m.toFixed(0)} m (${r[4].n}, never ${r[4].no})`, // prettier-ignore
    );
  const at = (i, j) => T[i][2 + j],
    more = [0, 1, 2].filter(i => at(i, 2).n > 2 && at(i + 1, 2).n > 2);
  say(
    more.every(i => at(i + 1, 2).m > at(i, 2).m),
    'the steeper it is, the more room he needs',
  );
  say(at(0, 2).n < 3 || (at(0, 2).m > 7 && at(0, 2).m < 16), 'on easy ground he stops from 45 km/h within a few lengths of his skis');
  say(at(2, 2).n < 3 || at(2, 2).m > at(0, 2).m * 1.6, 'on a steep piste he does not');
  say(at(4, 0).n + at(4, 0).no < 3 || at(4, 0).n > at(4, 0).no * 3, 'slow, he can stop on the steepest ground there is to ski');
  say(at(4, 3).n + at(4, 3).no < 3 || at(4, 3).no > at(4, 3).n, 'fast, he cannot stop there');
  // Each kind of snow holds him differently. The slopes they lie on differ too, so what counts is the work his skis do on each metre: the speed and the height he loses on the way
  const need = {};
  for (const k in snow) {
    const W = [],
      l = snow[k];
    for (const d of l.filter((_, i) => i % Math.ceil(l.length / 24) === 0)) {
      put(d, 8);
      const y = s.p.y;
      let m = 0,
        n = 0,
        x = s.p.clone();
      const same = () =>
        (k === 'ice' ? s.slick > 0.5 : s.slick < 0.15) && (k !== 'crust' || s.crust > 0.5) && (k !== 'deep' || s.soft > 0.45);
      for (; n < 360 && !s.fall && !s.lost && !s.held && s.speed > 0.35 && same(); n++) {
        s.step(H, { steer: 0, back: 0, go: false, stop: true });
        m += s.p.distanceTo(x);
        x = s.p.clone();
      }
      if (n > 12) W.push((32 - s.speed ** 2 / 2 + 9.81 * (y - s.p.y)) / m);
    }
    const w = med(W),
      left = w - 9.81 * Math.sin(20 / 57.3);
    need[k] = !W.length ? NaN : left > 0 ? 32 / left : Infinity;
    o.push(
      `${k} snow, from 29 km/h on 20 degrees: ${need[k] === Infinity ? 'he does not stop' : need[k].toFixed(1) + ' m'} (${W.length} places)`,
    );
  }
  say(!(need.ice <= need.firm * 2), 'on ice he needs far more room than on firm snow, or does not stop at all');
  say(!(need.deep >= need.firm), 'deep snow stops him sooner');
  return o;
}
