// Turns on good snow. With his weight forward he tips his skis and they run along the curve: the further the thumb, the tighter, to the tightest his edges will hold, all without a skid. With no push forward a hard turn skids. He leans as much as his speed and the curve ask for, and small moves of the thumb count
import { go } from './helpers.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    H = 1 / 90,
    D = 57.3,
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
    med = l => [...l].sort((a, b) => a - b)[l.length >> 1],
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    way = () => Math.atan2(s.v.x, -s.v.z),
    put = (d, v) => {
      go(d, false, 1, 0);
      s.step(H, { steer: 0, back: 0, go: false, stop: false });
      s.yaw = Math.atan2(s.n.x, -s.n.z);
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.v.addScaledVector(s.n, -s.v.dot(s.n));
      s.speed = v;
      s.held = false;
    };
  let spots = [];
  for (let d = 60; d < g.T.line.len - 250; d += g.T.line.len / 260) {
    put(d, 0);
    if (s.slope > 7 && s.slope < 24 && s.soft < 0.4 && s.slick < 0.1 && s.crust < 0.1 && s.stony < 0.05) spots.push(d);
  }
  spots = spots.filter((_, i) => i % Math.ceil(spots.length / 26) === 0);
  // how he goes with the thumb held there for most of a second, once it has settled
  const turn = (v, q) => {
    const R = [],
      at = {}, // where, and how tight there
      skid = [],
      gain = [],
      lean = [];
    for (const [i, d] of spots.entries()) {
      put(d, v);
      let round = 0,
        len = 0,
        off = 0,
        was = way(),
        x = s.p.x,
        z = s.p.z,
        n = 0;
      const steer = q.steer * (i % 2 ? 1 : -1);
      for (let k = 0; k < 72 && !s.fall && !s.lost && !s.air; k++) {
        s.step(H, { back: 0, stop: false, ...q, steer });
        const w = way();
        if (k > 24) {
          round += wrap(w - was);
          len += Math.hypot(s.p.x - x, s.p.z - z);
          off += Math.abs(wrap(s.yaw - w)) * D;
          n++;
        }
        was = w;
        x = s.p.x;
        z = s.p.z;
      }
      if (n < 30) continue;
      const r = len / Math.max(1e-3, Math.abs(round));
      R.push((at[d] = r));
      skid.push(off / n);
      gain.push((s.speed - v) * 3.6);
      lean.push(Math.abs(s.lean) * D - Math.atan((s.speed * s.speed) / r / 9.81) * D);
    }
    return { at, r: med(R), skid: med(skid), gain: med(gain), lean: med(lean), n: R.length };
  };
  for (const v of [8, 13, 18]) {
    const F = [0.1, 0.25, 0.5, 0.75, 1].map(steer => turn(v, { steer, go: true })),
      M = turn(v, { steer: 1, go: false }),
      B = turn(v, { steer: 1, go: false, back: 0.7 }),
      t = F.map(q => q.r.toFixed(0)).join(', ');
    // a bump throws him into the air here and there: only the places where he stayed on the snow each time can be compared
    const all = spots.filter(d => F.every(q => q.at[d]));
    for (const q of F) q.r = med(all.map(d => q.at[d]));
    say(
      all.length > 1 && F.every((q, i) => !i || q.r < F[i - 1].r * 0.9),
      `${(v * 3.6).toFixed(0)} km/h, forward, the thumb a little to all the way over: curves of ${t} m`,
    );
    say(
      F.every(q => q.skid < 3),
      `  with no skid: ${F.map(q => q.skid.toFixed(1)).join(', ')} degrees`,
    );
    say(F[4].gain > -2.5, `  and keeps his speed: ${F[4].gain.toFixed(1)} km/h all the way over, ${F[2].gain.toFixed(1)} half way`);
    say(
      Math.abs(F[4].lean) < 10 && Math.abs(F[2].lean) < 10,
      `  leaning as he must, within ${F[4].lean.toFixed(0)} and ${F[2].lean.toFixed(0)} degrees`,
    );
    if (v > 10)
      say(
        M.skid > F[4].skid * 3,
        `  with no push forward, all the way over skids: ${M.skid.toFixed(0)} degrees, ${M.gain.toFixed(1)} km/h`,
      );
    say(B.gain < M.gain - 3, `  pulling back costs him most: ${B.gain.toFixed(1)} km/h`);
  }
  // one turn after the other, down the hill
  let kept = 0,
    ran = 0;
  const swing = [];
  for (const d of spots) {
    put(d, 12);
    let l = 0,
      n = 0;
    for (let k = 0; k < 6 * 90 && !s.fall && !s.lost && s.slope < 33 && !(s.air > 0.3); k++) {
      s.step(H, { steer: 0.7 * Math.sin((k * H * 2 * Math.PI) / 3.6), back: 0, go: true, stop: false });
      l = Math.max(l, Math.abs(s.lean) * D);
      n = k;
    }
    if (n < 150) continue; // a steep bit or a drop came first
    ran++;
    if (!s.fall && s.speed > 9) kept++;
    swing.push(l);
  }
  say(
    ran > 2 && kept >= ran * 0.7 && med(swing) > 20,
    `linked turns: still running ${kept} of ${ran}, leaning up to ${med(swing).toFixed(0)} degrees`,
  );
  return o;
}
