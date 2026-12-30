// A turn that is held on to the end: past straight across the hill he runs up it as far as his speed takes him, over the top if it is enough, and then slides away backwards. He does not spin on with no speed.
// Hands off, he goes on as he is, so he keeps sliding: nothing is done for him. Stop is what brings him across the hill, to stand. On gentle ground he can ski in circles
import { go } from './helpers.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    H = 1 / 90,
    D = 57.3,
    wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
    down = () => Math.atan2(s.n.x, -s.n.z),
    along = () => s.v.x * Math.sin(s.yaw) - s.v.z * Math.cos(s.yaw),
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    step = (n, q) => {
      for (let i = 0; i < n && !s.fall && !s.lost; i++) s.step(H, { steer: 0, back: 0, go: false, stop: false, ...q });
    },
    put = (d, v) => {
      go(d, false, 1, 0);
      step(1);
      s.yaw = down();
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.v.addScaledVector(s.n, -s.v.dot(s.n));
      s.speed = v;
      s.held = false;
    },
    steep = [],
    flat = [];
  for (let d = 60; d < g.T.line.len - 200; d += g.T.line.len / 260) {
    go(d, false, 1, 0);
    step(1);
    if (s.slick > 0.2 || s.stony > 0.05 || s.soft > 0.6) continue;
    if (s.slope > 17 && s.slope < 36) steep.push(d);
    else if (s.slope < 4) flat.push(d);
  }
  const some = (l, n) => l.filter((_, i) => i % Math.ceil(l.length / n) === 0),
    S = some(steep, 14),
    med = l => l.sort((a, b) => a - b)[l.length >> 1],
    up = () => Math.abs(wrap(s.yaw - down())) * D - 90; // how far his tips are up the hill from across it
  for (const [n, q] of Object.entries({ 'hard over': {}, 'and a little back': { back: 0.2 }, 'half over': { half: 0.5 } })) {
    const top = [],
      gone = [];
    let ran = 0,
      back = 0,
      spun = 0,
      stands = 0,
      slides = 0;
    for (const [i, d] of S.entries()) {
      const steer = (i % 2 ? 1 : -1) * (q.half ?? 1),
        hold = { steer, back: q.back ?? 0 };
      // once he slides: hands off, and then once more with Stop
      for (const off of [true, false]) {
        put(d, 8);
        let most = 0,
          turned = 0,
          k = 0;
        for (; k < 900 && !s.fall && !s.lost && !(up() > 5 && along() < -1.5); k++) {
          const y = s.yaw,
            v = along();
          step(1, hold);
          if (s.slope > 12) most = Math.max(most, up());
          if (Math.abs(v) < 0.5 && s.speed < 1.5 && !s.air && up() > 5) turned += (Math.abs(wrap(s.yaw - y)) * D) / H > 45;
        }
        if (s.fall || s.lost || s.slope > 42) continue;
        if (off) {
          ran++;
          top.push(most);
          if (k < 900) back++;
          if (turned > 8) spun++; // more than the knock of a bump
        }
        const x = s.p.x,
          z = s.p.z;
        step(off ? 60 : 270, off ? {} : { stop: true });
        if (off) slides += !s.held && along() < -1.5;
        else {
          stands += s.held && Math.abs(up()) < 15;
          gone.push(Math.hypot(s.p.x - x, s.p.z - z));
        }
      }
    }
    say(
      ran > 5 &&
        (q.back ? back <= ran * 0.5 : back >= ran * 0.75) &&
        !spun &&
        med(top) > 15 &&
        stands >= ran * 0.9 &&
        (q.back || slides >= back * 0.9),
      `${n}: up to ${med(top).toFixed(0)} degrees up the hill (at most ${Math.max(...top).toFixed(0)}), then backwards ${back} of ${ran}, spins with no speed ${spun}. Hands off he slides on ${slides}, and Stop stands him across the hill ${stands}, in ${med(gone).toFixed(1)} m`,
    );
  }
  // he can still climb out of a turn with up held, and turn as he likes as he slides back, with a fresh press
  let free = 0,
    n = 0;
  for (const [i, d] of S.entries()) {
    const w = i % 2 ? 1 : -1;
    put(d, 8);
    for (let k = 0; k < 900 && !s.fall && !(up() > 5 && along() < -1.5); k++) step(1, { steer: w });
    if (s.fall || s.lost || s.slope > 42) continue;
    n++;
    let least = 90;
    for (let k = 0; k < 450; k++) {
      // in soft snow on a gentle slope it takes him a while
      step(1, { steer: -w });
      least = Math.min(least, up());
    }
    if (least < -20) free++;
  }
  say(n > 5 && free >= n * 0.8, `the other way swings him down the hill again as he slides: ${free} of ${n}`);
  // with up held he climbs once his speed is gone, no faster than people do: his poles do not carry him up a steep hill
  const pace = [];
  for (const [i, d] of S.entries()) {
    put(d, 8);
    for (let k = 0; k < 900 && !s.fall && !s.lost; k++) {
      step(1, { steer: (i % 2 ? 1 : -1) * (k < 200), go: k >= 200 }); // turned up it first: with up held he would carve, and still have his speed
      if (k > 500 && s.slope > 20 && s.slope < 40 && up() > 40) pace.push(s.speed);
    }
  }
  const quick = pace.length ? pace.sort((a, b) => a - b)[(pace.length * 0.9) | 0] : 9;
  say(quick < 2.4, `up a steep hill with up held: ${(quick * 3.6).toFixed(1)} km/h, over ${pace.length} steps`);
  // skis turn as they run: the slower, the less, along a curve he could really ski, and tighter as he pulls back. On the spot he steps round
  const bend = (d, v, q) => {
    put(d, v);
    let least = 99;
    for (let i = 0; i < 40; i++) {
      const y = s.yaw;
      step(1, { steer: 1, ...q });
      const w = Math.abs(wrap(s.yaw - y)) / H;
      if (w > 0.05 && s.speed > 0.3 && s.slips < 0.1) least = Math.min(least, s.speed / w); // any slower and he steps, and in a side-slip his skis turn under him with no curve at all
    }
    return [least, s.speed];
  };
  for (const [n, l] of [
    ['steep', some(steep, 6)],
    ['gentle', some(flat, 6)],
  ])
    for (const v of [0.5, 1.5, 4, 9]) {
      const M = l.map(d => bend(d, v, {})),
        B = l.map(d => bend(d, v, { back: 0.5 })),
        mid = Math.min(...M.map(q => q[0])),
        like = med(M.map(q => q[0])), // the same places with the thumb in the middle
        deep = med(l.map(d => (put(d, 0), s.soft))) > 0.25, // there he can not twist them, and pulling back only slows him
        back = med(B.map(q => q[0])),
        slower = med(B.map(q => q[1])) < med(M.map(q => q[1]));
      say(
        mid > 2.4 && (((back === 99 || (back > 1.2 && (deep || back < like * (v > 6 ? 1.1 : 1)))) && (v < 6 || slower)) || v < 1), // fast, the snow holds only so much, and what brakes him cannot turn him as well: there pulling back takes his speed off
        `${n}, from ${v} m/s, his tightest curve is ${mid.toFixed(1)} m, and ${back === 99 ? 'a side-slip' : back.toFixed(1)} pulling back${slower ? ', slower' : ''}`,
      );
    }
  for (const d of some(flat, 3)) {
    put(d, 0);
    s.held = true;
    const y = s.yaw,
      x = s.p.x;
    step(90, { steer: 1 });
    const w = Math.abs(wrap(s.yaw - y)) * D;
    say(w > 15 && w < 45 && Math.abs(s.p.x - x) < 0.001 && s.steps, `standing, a second of hard right steps him round ${w.toFixed(0)} degrees`);
  }
  // the same when he has only just run out, on the snow or on bare rock: he is never stuck with a turn down the hill held. Up it he does not get far, as his skis run back
  let stuck = 0,
    tried = 0;
  for (let d = 60; d < g.T.line.len - 200; d += g.T.line.len / 90) {
    put(d, 0);
    s.yaw += Math.PI / 2;
    step(200);
    if (s.speed > 0.05 || s.fall || s.lost) continue;
    tried++;
    s.held = false;
    const y = s.yaw,
      x = s.p.x,
      z = s.p.z;
    step(200, { steer: -Math.sign(wrap(s.yaw - Math.atan2(s.n.x, -s.n.z))) });
    if (Math.abs(wrap(s.yaw - y)) < 0.3 && Math.hypot(s.p.x - x, s.p.z - z) < 1) stuck++;
  }
  say(tried > 3 && !stuck, `run out with a turn held, he steps on round: stuck ${stuck} of ${tried}`);
  // right down, one way and then the other: he drifts across the hill and back, tails first
  let leaf = 0;
  let could = 0; // any flatter he can not slide down sideways
  for (const d of S) {
    put(d, 7);
    step(230, { steer: 1, back: 1 });
    let m = 0;
    for (let i = 0; i < 50; i++) {
      step(10, { steer: -1, back: 1 });
      m = Math.min(m, along());
    }
    if (s.slope < 15) continue;
    could++;
    if (m < -1.2) leaf++;
  }
  say(could > 3 && leaf >= could * 0.9, `a side-slip still goes both ways: ${leaf} of ${could}`);
  for (const d of some(flat, 3)) {
    put(d, 5);
    let a = 0,
      l = s.yaw;
    for (let i = 0; i < 140; i++) {
      step(6, { steer: 1, go: true });
      a += wrap(s.yaw - l);
      l = s.yaw;
    }
    say(a > 5 || s.fall || s.slope > 6, `on ${s.slope.toFixed(0)} degrees he can ski in a circle: ${(a * D).toFixed(0)} degrees round`);
  }
  return o;
}
