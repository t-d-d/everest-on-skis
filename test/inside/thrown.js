// A bad fall: he slides and tumbles down the snow, and nothing throws him. The ground only takes speed from him, he never rises far above both the slope he left and the way he was going (where the ground drops away he does fly on, and falls), and he does not slide like a plank either
import { face } from './helpers.js';
import { floor } from '/game/core.js';
import { MOUNTAIN } from '/game/day.js';

export default async function (g) {
  await g.begin(g.PLACES[0].k);
  g.radio.on = false;
  const s = g.skier,
    G = MOUNTAIN.world.gravity,
    len = g.T.line.len,
    H = 0.011,
    N = 4,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text),
    pct = v => `${(100 * v).toFixed(0)}%`;
  // places along the way down, by how steep they are
  const at = { 'gentle ground': [], 'a slope': [], 'steep ground': [] };
  for (let d = 60; d < len - 200; d += 20) {
    const a = g.along(d),
      b = g.along(d + 60),
      fall = (g.height(a[0], a[1]) - g.height(b[0], b[1])) / Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (fall > 0.2 && fall < 0.4) at['gentle ground'].push(d);
    if (fall > 0.45 && fall < 0.7) at['a slope'].push(d);
    if (fall > 0.75 && fall < 1.2) at['steep ground'].push(d);
  }
  const energy = P => {
    let e = 0,
      m = 0;
    for (const a of P) {
      e += (a.v.lengthSq() / 2 + G * a.p.y) / a.w;
      m += 1 / a.w;
    }
    return e / m;
  };
  let tried = 0;
  for (const [where, list] of Object.entries(at)) {
    if (!list.length) continue;
    for (const sp of [8, 15, 24]) {
      const r = { t: 0, air: 0, rise: 0, gain: 0, turn: 0, far: 0, hurt: 0 };
      for (let k = 0; k < N; k++) {
        const d = list[Math.floor(((k + 0.5) / N) * list.length)],
          a = g.along(d),
          b = g.along(d + 14);
        g.busy = false;
        s.lost = null;
        if (s.rag) s.endFall();
        face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
        s.rocks.update(s.p);
        for (let i = 0; i < 10; i++) s.step(H, g.inp);
        s.held = false;
        s.v.set(Math.sin(s.yaw), 0, -Math.cos(s.yaw));
        s.v.addScaledVector(s.n, -s.v.dot(s.n)).setLength(sp);
        s.speed = sp;
        s.crash('You fell', true);
        const rag = s.rag,
          P = rag.P,
          from = s.p.clone();
        let e = energy(P),
          up = null,
          left = null, // where he last touched the snow, and which way he had been going a moment before
          way = [];
        for (let t = 0; t < 9 && s.rag && !s.lost; t += H) {
          s.step(H, g.inp);
          s.fx.length = 0;
          const e1 = energy(P),
            back = P[2].p.clone().add(P[3].p).sub(P[0].p).sub(P[1].p).normalize();
          r.t += H;
          r.gain += Math.max(0, e1 - e);
          e = e1;
          if (up) r.turn += up.angleTo(back) / (2 * Math.PI) / N;
          up = back;
          if (!left || !P.every(q => (q.p.y - floor(q.p.x, q.p.z, q.p.y)) * s.n.y - q.r > 0.15))
            left = { p: s.p.clone(), v: way[0] ?? s.v.clone(), n: s.n.clone() };
          else {
            r.air += H;
            const q = s.p.clone().sub(left.p),
              v = left.v,
              flat = Math.hypot(v.x, v.z);
            r.rise = Math.max(r.rise, Math.min(q.dot(left.n), (q.y * flat - Math.hypot(q.x, q.z) * v.y) / v.length())); // over a lip he is soon above the slope he left, and out of a hollow above the way he came: thrown, he is above both
          }
          way.push(s.v.clone());
          if (way.length > 25) way.shift();
        }
        r.far += from.distanceTo(s.p) / N;
        r.hurt += rag.hurt.size / N;
        tried++;
      }
      const air = r.air / r.t,
        text = `${where} at ${sp} m/s: off the snow ${pct(air)} of the time, ${r.rise.toFixed(1)} m above slope and way at most, over ${r.turn.toFixed(1)} times in ${r.far.toFixed(0)} m, ${r.hurt.toFixed(1)} hurt`;
      say(
        r.gain / r.t < 0.5 && r.rise < 2.5 && (sp < 15 || r.turn > 0.4),
        text + (r.gain / r.t < 0.5 ? '' : `, and pushed on by ${(r.gain / r.t).toFixed(1)} J/kg every second`),
      );
    }
  }
  say(tried > 0, `${tried} falls`);
  s.lost = null;
  if (s.rag) s.endFall();
  return o.join('\n');
}
