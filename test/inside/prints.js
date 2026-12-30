// What he leaves in the snow, by how he moves: a print for each boot on foot, a ski print for each step up sideways and round on the spot, and ski tracks when he slides one ski past the other. Each lies on the snow, where he was. And every boulder has its shadow
import { go } from './helpers.js';
import { floor, normal, rockAt } from '/game/core.js';
import { KINDS } from '/game/stamps.js';

export default async function (g) {
  const s = g.skier,
    o = [],
    P = g.prints,
    T = g.track,
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    step = (n, keys = {}) => {
      for (let i = 0; i < n; i++) {
        for (const k in g.K) g.K[k] = 0;
        Object.assign(g.K, keys);
        g.busy = false;
        g.sim(1 / 60);
        s.pose(false);
      }
    };
  g.radio.on = false;
  g.scale = 0.1;
  g.resize();
  const kindOf = i => {
      const k = P.mesh.geometry.attributes.kind.getX(i % P.mesh.instanceMatrix.count);
      return Object.keys(KINDS).find(q => k >= KINDS[q].first && k < KINDS[q].first + KINDS[q].some);
    },
    at = i => [
      ...P.mesh.instanceMatrix.array.slice((i % P.mesh.instanceMatrix.count) * 16 + 12, (i % P.mesh.instanceMatrix.count) * 16 + 15),
    ],
    // those made since, of these kinds: how many, how far apart at most, and how far off the snow at most
    since = (n, ...kinds) => {
      const l = [];
      for (let i = n; i < P.all; i++) if (kinds.includes(kindOf(i))) l.push(at(i));
      return {
        n: l.length,
        gap: Math.max(0, ...l.slice(1).map((q, i) => Math.hypot(q[0] - l[i][0], q[2] - l[i][2]))),
        off: Math.max(0, ...l.map(q => Math.abs(q[1] - floor(q[0], q[2], q[1] + 0.3) - 0.035))),
      };
    },
    // there is snow of about that slope so far up the hill from him: on a crest he would step over the top and slide down the far side
    room = (m, lo, hi) => {
      const l = Math.hypot(s.n.x, s.n.z),
        x = s.p.x - (s.n.x / l) * m,
        z = s.p.z - (s.n.z / l) * m,
        n = normal(x, z, 1),
        a = (Math.acos(n.y) * 180) / Math.PI;
      return rockAt(x, z) < 0.05 && a > lo - 3 && a < hi + 5 && (n.x * s.n.x + n.z * s.n.z) / l > 0.7 * Math.hypot(n.x, n.z);
    },
    // he stands still on a slope like that, facing up it
    stand = (lo, hi, a = 0, b = 1) => {
      for (let d = 40; d < g.T.line.len - 200; d += g.T.line.len / 700) {
        go(d, false, 1, 0);
        s.step(0.01, { steer: 0, back: 0 });
        if (s.slope < lo || s.slope > hi || s.soft < a || s.soft > b || s.stony > 0.05 || s.slick > 0.1 || s.lost) continue;
        if (![1.5, 3, 4.5, 6, 8].every(m => room(m, lo, hi))) continue;
        s.held = true;
        s.v.set(0, 0, 0);
        step(20, { ' ': 1 });
        s.yaw = Math.atan2(s.n.x, -s.n.z) + Math.PI;
        return true;
      }
      return false;
    };
  for (const [what, a, b] of [
    ['firm', 0, 0.2],
    ['deep', 0.45, 1],
  ]) {
    if (stand(4, 20, a, b)) {
      s.swap();
      step(110);
      const n = P.all,
        t = T.all;
      step(300, { arrowup: 1 });
      const r = since(n, 'boot', 'hole');
      say(
        r.n > 6 && r.gap < 1.3 && r.off < 0.06 && T.all === t,
        `${what} snow, on foot: ${r.n} boot prints, at most ${r.gap.toFixed(2)} m apart and ${(r.off * 100).toFixed(0)} cm off the snow`,
      );
    }
    if (stand(17, 30, a, b)) {
      const n = P.all;
      step(420, { arrowup: 1 });
      const r = since(n, 'ski', 'shelf');
      say(
        r.n > 6 && r.gap < 1.4 && r.off < 0.06,
        `${what} snow, stepping up sideways: ${r.n} ski prints, at most ${r.gap.toFixed(2)} m apart and ${(r.off * 100).toFixed(0)} cm off the snow`,
      );
    }
    if (stand(4, 9.5, a, b)) {
      const t = T.all,
        x = s.p.clone();
      let far = 0;
      for (let i = 0; i < 300; i++) {
        x.copy(s.p);
        step(1, { arrowup: 1 });
        if (s.climb !== 'side') far += s.p.distanceTo(x); // where it gets steeper he steps up sideways
      }
      say(
        far < 1.5 || T.all - t > far * 0.8 - 1,
        `${what} snow, sliding up on his skis: ${T.all - t} pieces of track in ${far.toFixed(1)} m`,
      );
    }
  }
  stand(0, 3); // flat enough that his skis do not run, whichever way they point
  let n = P.all;
  step(150);
  say(since(n, 'ski', 'shelf', 'boot', 'hole').n === 0, 'standing still he makes none');
  step(150, { arrowright: 1 });
  say(since(n, 'ski', 'shelf').n > 1, `stepping round on the spot: ${since(n, 'ski', 'shelf').n} ski prints`);

  // boulders
  let most = 0,
    seen = 0;
  for (let d = 60; d < g.T.line.len - 200 && seen < 600; d += g.T.line.len / 40) {
    go(d, false, 1, 0);
    s.rocks.at.x = 1e9;
    s.rocks.update(s.p);
    const l = s.rocks.list,
      { position: p, at: A } = s.rocks.shade.g.attributes,
      V = p.count / s.rocks.n;
    if (s.rocks.shade.g.drawRange.count / (s.rocks.shade.g.index.count / s.rocks.n) !== l.length)
      say(false, `${l.length} boulders and not as many shadows`);
    l.forEach((b, i) => {
      seen++;
      if (A.getX(i * V) !== Math.fround(b.x)) say(false, 'a shadow by no boulder');
      if (rockAt(b.x, b.z) > 0.2) return;
      let far = 0;
      for (let k = 0; k < V; k++) far = Math.max(far, Math.hypot(p.getX(i * V + k) - b.x, p.getZ(i * V + k) - b.z));
      most = Math.max(most, far / b.r);
    });
  }
  say(seen === 0 || most < 14, `${seen} boulders, each with its shadow, none longer than ${most.toFixed(1)} times its size`);
  return o;
}
