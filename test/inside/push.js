// On the flat he pushes himself along as a skier does: with both skis in a V to get going, then with both poles together. The poles are in the snow while he pushes and out of it while he swings them forward, and he goes faster with each push
import { go } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text);
  let at = 0;
  for (let d = 400; d < g.T.line.len - 200 && !at; d += 20) {
    const [a, b] = [g.along(d), g.along(d + 30)];
    if (Math.abs(g.height(a[0], a[1], 1) - g.height(b[0], b[1], 1)) > 1.2) continue;
    s.place(a[0], a[1], 0);
    if (s.slope < 4 && s.rock < 0.1) at = d;
  }
  if (!at) return 'FAILED found nowhere flat';
  go(at, false, 1, 0);
  g.scale = 0.1;
  g.resize();
  const all = [];
  for (let i = 0; i < 60 * 9 && s.slope < 7; i++) {
    g.busy = false;
    for (const q in g.K) g.K[q] = 0;
    g.K.arrowup = 1;
    g.sim(1 / 60);
    s.pose(false);
    s.g.updateMatrixWorld(true);
    const wide = s.skis.map(k => new V(0, 0, -1).transformDirection(k.matrixWorld)),
      spread =
        wide[1]
          .clone()
          .sub(wide[0])
          .dot(new V(Math.cos(s.yaw), 0, Math.sin(s.yaw))) * 28.6, // each ski turned out by this many degrees
      deep = s.poles.map(p => {
        const e = new V(0, -1.07, 0).applyMatrix4(p.matrixWorld);
        return e.y - g.height(e.x, e.z, 1);
      });
    all.push({ t: i / 60, v: s.speed, u: s.oar.u, k: s.oar.k, a: s.oar.a, spread, deep: Math.max(...deep) });
  }
  const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1],
    skate = all.filter(q => q.k < 0.1 && q.a > 0.95),
    pole = all.filter(q => q.k > 0.95 && q.a > 0.95);
  say(
    skate.length > 25,
    `skates for ${(skate.length / 60).toFixed(1)} s first, each ski turned out ${mid(skate.map(q => q.spread)).toFixed(0)} degrees`,
  );
  say(mid(skate.map(q => q.spread)) > 8, 'the tips are apart and the tails together');
  say(
    pole.length > 120,
    `then poles for ${(pole.length / 60).toFixed(1)} s, with the skis side by side (${mid(pole.map(q => q.spread)).toFixed(0)} degrees)`,
  );
  say(Math.abs(mid(pole.map(q => q.spread))) < 3, 'the skis are straight while he poles');
  const down = pole.filter(q => q.u > 0.15 && q.u < 0.75).map(q => q.deep),
    out = pole.filter(q => q.u > 1.2 && q.u < 1.8).map(q => q.deep);
  say(Math.abs(mid(down)) < 0.12, `poles in the snow during a push: ${mid(down).toFixed(2)} m above it`);
  say(mid(out) > 0.12, `poles out of it on the way forward: ${mid(out).toFixed(2)} m above it`);
  const late = pole.slice(-240),
    up = late.filter((q, i) => i && late[i - 1].v < q.v - 1e-4),
    share = up.filter(q => q.u < 1.05).length / up.length;
  say(share > 0.8, `${(share * 100).toFixed(0)}% of the time that he gains speed is during a push`);
  const top = Math.max(...all.map(q => q.v)),
    three = all.find(q => q.v > 3)?.t;
  say(top > 3.5 && top < 6, `gets to ${top.toFixed(1)} m/s, and past 3 after ${three?.toFixed(1)} s`);
  return o.join('\n');
}
