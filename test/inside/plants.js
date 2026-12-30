// Pole plants and how he stands in a turn: one plant for each change of direction, with the pole on the inside of the new turn, its point in the snow and still while he passes it. Down before it and up after it, his chest down the hill. None where there is no time or no turn. And he goes just where he went without it
import { go } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    say = (good, text) => o.push((good ? 'ok   ' : 'FAILED ') + text),
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
    { height } = await import('/game/core.js');
  g.tilt.step = () => {};
  g.manual = true;
  g.scale = 0.1;
  g.resize();
  const end = g.T.line.len - 300;
  // the first place from there on that is steep enough, and not too steep
  const find = (d, a, b) => {
    for (let i = 0; i < 400; i++, d += 15) {
      const D = d % end;
      go(D, false, 1, 0);
      if (s.slope > a && s.slope < b && s.stony < 0.05 && s.slick < 0.2) return D;
    }
    return null;
  };
  let turns = 0, // those due a plant
    due = null, // since when, until it is in
    flew = false;
  // ski for so many seconds, steering by the clock, and note what his poles do
  const ski = (d, secs, steer, keys = {}, v = 6) => {
    go(d, false, 1, 0);
    s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
    s.speed = v;
    const plants = [],
      high = [],
      square = [];
    let now = null;
    const swing = [[], []]; // for each pole, picture by picture: how far its point is ahead of his boots and of his hand, the way his chest faces, and where it is against his chest
    for (let i = 0; i < secs * 60; i++) {
      const t = i / 60,
        k = steer(t);
      for (const q in g.K) g.K[q] = 0;
      Object.assign(g.K, { arrowup: 1, ...keys });
      if (k) g.K[k > 0 ? 'arrowright' : 'arrowleft'] = 1;
      g.busy = false;
      g.sim(1 / 60);
      if (s.fall || s.lost) break;
      s.pose(false);
      s.g.updateMatrixWorld(true);
      if (due !== null) {
        flew ||= s.air > 0.02;
        if (flew && !s.turns.down && t - due > 0.6) turns--; // he left the snow before it could go in
        if (s.turns.down || t - due > 0.6) due = null;
      }
      const T = s.turns,
        up = new V(0, 1, 0).transformDirection(s.g.matrixWorld);
      high.push([t, s.hip.getWorldPosition(new V()).sub(s.p).dot(up), s.fold > 0.12 || !!s.air]);
      const face = (q, x = new V(0, 0, -1).transformDirection(q.matrixWorld)) => Math.atan2(x.x, -x.z),
        down = Math.atan2(s.n.x, -s.n.z);
      if (Math.abs(wrap(s.yaw - down)) > 0.5 && Math.abs(wrap(s.yaw - down)) < 1.6 && s.slope > 12)
        // on gentler ground he turns it less
        square.push([Math.abs(wrap(face(s.torso) - down)), Math.abs(wrap(face(s.skis[0]) - down))]);
      {
        const fw = new V(0, 0, -1).transformDirection(s.torso.matrixWorld).projectOnPlane(s.n).normalize(), // along the snow
          q = s.torso.getWorldPosition(new V());
        s.poles.forEach((po, i) => {
          const h = po.getWorldPosition(new V()),
            tip = new V(0, -1.07, 0).applyMatrix4(po.matrixWorld);
          swing[i].push({
            boots: tip.clone().sub(s.p).dot(fw),
            hand: tip.clone().sub(h).dot(fw),
            past: T.down ? s.speed / 60 : 0,
            at: s.fold > 0.1 || i < 6 ? null : tip.sub(q),
          }); // folded double by a landing, all of him moves at once
        });
      }
      if (T.down) {
        const po = s.poles[T.side > 0 ? 1 : 0],
          tip = new V(0, -1.07, 0).applyMatrix4(po.matrixWorld);
        if (!now) plants.push((now = { t, i, side: T.side, tips: [], hands: [], gap: [], k, sw: swing[T.side > 0 ? 1 : 0] }));
        now.tips.push(tip);
        now.hands.push(po.getWorldPosition(new V()));
        now.gap.push(tip.y - height(tip.x, tip.z, 1));
      } else now = null;
    }
    return { plants, high, square, fall: s.fall || s.lost };
  };
  // how far from a pole the hole is that it went in by: it may go deeper there, but not elsewhere
  const off = (hole, hand, tip) => {
    const l = tip.clone().sub(hand),
      u = Math.min(1, Math.max(0, hole.clone().sub(hand).dot(l) / l.lengthSq()));
    return hand.clone().addScaledVector(l, u).distanceTo(hole);
  };
  const most = a => Math.max(...a),
    mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  // from side to side across the fall line, as people ski
  let to = 1,
    all = 0;
  const linked = t => {
    const a = wrap(s.yaw - Math.atan2(s.n.x, -s.n.z));
    if (!t) turns = +(a < 0.35); // no plant is due where he sets off by turning away from the fall line,
    if (!t) {
      to = all = 1;
      due = null;
    }
    if (a * to > 1) {
      to = -to;
      all++;
      if (t < 6.2 && s.turns.t > 0.55 && s.slope > 6 && !s.air) {
        turns++;
        due = t;
        flew = false;
      } // nor where the time runs out on it, right after another, on the flat or off the snow
    }
    return to;
  };
  for (const [a, b, name] of [
    [14, 26, 'open slope'],
    [27, 36, 'steeper'],
    [40, 50, 'steep'],
  ]) {
    let d = find(1200, a, b);
    if (d === null) {
      o.push(`     no ${name} here`);
      continue;
    }
    // where he falls, or takes off, before he has turned a few times it says nothing about his poles, so he tries elsewhere: he goes by the longest
    let r, slope;
    for (let i = 0, most = -1; i < 4 && d !== null; i++, d = find(d + 90, a, b)) {
      const at = s.slope,
        q = ski(d, 7, linked, { arrowup: a > 26 ? 0 : 1 }, a > 38 ? 3.5 : 6);
      if (turns > most) [r, slope, most] = [Object.assign(q, { turns, all }), at, turns];
      if (!q.fall && turns > 1) break;
    }
    const n = r.plants;
    say(
      (r.turns > 1 || r.fall) &&
        n.length > 0 &&
        n.length >= r.turns - (a > 38 ? 2 : 1) && // on the steep a bump under him just then costs him one
        n.length <= r.all,
      `${name}, ${slope.toFixed(0)}°: ${n.length} plants in ${r.turns} turns${r.fall ? ', until he fell' : ''}`,
    );
    if (!n.length) continue;
    say(
      n.every(q => q.side === q.k),
      'each with the pole on the inside of the new turn',
    );
    const gaps = n.flatMap(q => q.gap.slice(1)),
      move = n.map(q => most(q.tips.slice(1).map((p, i) => off(q.tips[1], q.hands[i + 1], p))));
    say(
      gaps.every(x => x < 0.12 && x > (a > 38 ? -0.28 : -0.22)),
      `its point in the snow: never more than ${(most(gaps) * 100).toFixed(0)} cm above, nor ${(-Math.min(...gaps) * 100).toFixed(0)} cm deep`,
    );
    say(most(move) < 0.12, `and still while it is in: it moves ${(most(move) * 100).toFixed(0)} cm`);
    // the swing: well forward when it goes in, brought there beforehand, and nothing in it jumps
    const ahead = n.map(q => q.sw[q.i].boots),
      lead = n.slice(1).map(q => {
        let i = q.i;
        while (i > 0 && q.sw[i].hand > 0) i--;
        return (q.i - i) / 60;
      }),
      jump = most(
        n.flatMap(q =>
          q.sw
            .slice(Math.max(1, q.i - 40), q.i + 40)
            .map((w, j) =>
              w.at && q.sw[Math.max(1, q.i - 40) + j - 1].at ? w.at.distanceTo(q.sw[Math.max(1, q.i - 40) + j - 1].at) - w.past : 0,
            ),
        ),
      ),
      stay = n.map(q => q.tips.length / 60);
    say(
      mean(ahead) > (a > 26 ? 0.45 : 0.6) && Math.min(...ahead) > 0.38,
      `it goes in ${mean(ahead).toFixed(2)} m ahead of his boots, at least ${Math.min(...ahead).toFixed(2)}`,
    );
    if (lead.length) say(mean(lead) > 0.25, `the point is ahead of his hand for ${mean(lead).toFixed(2)} s before`);
    // he skis past a point that is in the snow, so his speed does not count then
    say(jump < 0.26, `it swings, and never jumps: ${(jump * 100).toFixed(0)} cm at most between two pictures`);
    say(mean(stay) > 0.07, `in the snow for ${mean(stay).toFixed(2)} s`);
    const last = r.high.at(-1)[0] - 0.6,
      bob = n
        .filter(q => q.t < last && !r.high.some(w => w[2] && Math.abs(w[0] - q.t) < 0.5)) // a landing folds him, whatever he was doing
        .map(q => {
          const h = (x, y) => r.high.filter(w => w[0] > q.t + x && w[0] < q.t + y).map(w => w[1]);
          return most(h(0.05, 0.45).concat(0)) - Math.min(...h(-0.35, 0.08)); // he is low in the turn, and highest as he goes over from one to the next;
        });
    if (bob.length > 1 || (bob.length && !r.fall))
      // one plant just before a fall says little
      say(
        mean(bob) > (a > 38 ? 0.01 : 0.05) && mean(bob) < (a > 26 ? 0.5 : 0.35), // on the steep his skis leave the snow too, and where it is rough he rides low already, so there is less of it
        `down before it and up after it, ${(mean(bob) * 100).toFixed(0)} cm`,
      );
    const Q = r.square;
    if (Q.length > 20)
      say(
        mean(Q.map(q => q[0])) < mean(Q.map(q => q[1])) * 0.75,
        `chest ${(mean(Q.map(q => q[0])) * 57.3).toFixed(0)}° off the fall line, skis ${(mean(Q.map(q => q[1])) * 57.3).toFixed(0)}°`,
      );
  }
  const d = find(1200, 14, 30);
  if (d !== null) {
    const none = (r, w) => say(!r.plants.length, `${w}: ${r.plants.length ? 'planted' : 'none'}`);
    none(
      ski(d, 3, () => 0),
      'straight on',
    );
    let first = 1; // towards the fall line
    const one = ski(d, 3, t => (t ? first : (first = wrap(s.yaw - Math.atan2(s.n.x, -s.n.z)) > 0 ? -1 : 1)));
    say(one.plants.length === 1, `one long turn: ${one.plants.length}`);
    none(
      ski(d, 2, t => (t < 0.06 ? 1 : 0)),
      'a touch of the thumb',
    );
    const quick = ski(d, 3, t => (Math.floor(t / 0.15) % 2 ? 1 : -1));
    say(quick.plants.length <= 5, `left and right as fast as he can, 20 times: ${quick.plants.length}`);
    none(ski(d, 2, linked, { ' ': 1 }), 'stopping');
    // where he goes
    const way = still => {
      if (still) s.turns.step = () => null;
      s.trick.reset();
      const real = Math.random;
      let n = 7;
      Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      ski(d, 5, linked);
      Math.random = real;
      if (still) delete s.turns.step;
      return s.p.clone();
    };
    way(true);
    const a = way(true),
      same = a.distanceTo(way(true)),
      off = a.distanceTo(way(false));
    say(
      off <= Math.max(0.03, same * 2), // the stones knock him by luck, so not to the millimetre
      `he goes just where he went without it: ${off.toFixed(4)} m apart, and two runs without it ${same.toFixed(4)} m`,
    );
  }
  return o.join('\n');
}
