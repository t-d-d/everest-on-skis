// The railway: its bed is clear and its bridges leave room to ski under. Trains keep to the track and to their speed, whistle and wait for him, and he falls if he skis into one
import { face, go } from './helpers.js';
const g = window.__g;
export default async () => {
  const { T, height, progress, along } = await import('/game/core.js'),
    { railway: W, railwayStep } = await import('/game/railway.js'),
    { snd } = await import('/game/voice.js'),
    bad = [];
  if (!T.built?.rails) return { bad: ['no railway here'] };
  const { spot, R, line } = W,
    s = g.skier,
    say = (what, p) => bad.push(`${what} at ${Math.round(p[0])}, ${Math.round(p[2])}`),
    onBridge = m => R.over.some(([a, b]) => m > a - 5 && m < b + 5),
    walls = new Set(),
    hangs = new Set();
  // the bed, and the ground under the bridges. The rails are 0.4 m from the middle; a little snow may lie outside them
  let worst = 0;
  for (let m = 2; m < R.long; m += 3) {
    const p = spot(m),
      q = spot(m + 1),
      d = [q[0] - p[0], q[2] - p[2]];
    for (const r of [-1.1, 0, 1.1]) {
      const up = height(p[0] - d[1] * r, p[2] + d[0] * r, 1) - p[1];
      if (up > (r ? 0.25 : 0.1)) walls.add(Math.round(m / 20));
      if (!onBridge(m) && up < -0.5) hangs.add(Math.round(m / 20));
      if (!onBridge(m)) worst = Math.max(worst, Math.abs(up + 0.1));
    }
  }
  if (walls.size) bad.push(`snow on the track at ${[...walls].map(k => k * 20).join(', ')} m`);
  if (hangs.size) bad.push(`the track hangs in the air at ${[...hangs].map(k => k * 20).join(', ')} m`);
  // where his way crosses it, there is room for him
  const rooms = [];
  let last = -99;
  for (let d = 0; d < T.line.len; d += 1) {
    const a = along(d);
    for (let m = 0; m < R.long; m += 2) {
      const p = spot(m);
      if (Math.abs(p[0] - a[0]) > 2 || Math.abs(p[2] - a[1]) > 2 || d - last < 40) continue;
      last = d;
      const room = p[1] - 0.35 - height(a[0], a[1], 1);
      rooms.push({ d, m, room: +room.toFixed(1) });
      if (room < 2.1) say(`only ${room.toFixed(1)} m of room`, p);
    }
  }
  // through under each of them, as he would ski it
  const ski = secs => {
    let why = '';
    for (let i = 0; i < secs * 60 && !why; i++) {
      g.busy = false;
      const pr = progress(s.p.x, s.p.z).d,
        a = along(pr + 14),
        t = Math.atan2(a[0] - s.p.x, -(a[1] - s.p.z)) - s.yaw,
        e = Math.atan2(Math.sin(t), Math.cos(t));
      Object.assign(g.K, { arrowup: +(s.speed < 7), arrowdown: +(s.speed > 9), arrowleft: +(e < -0.06), arrowright: +(e > 0.06) });
      g.sim(1 / 60);
      why = s.why || s.lost || '';
    }
    for (const k in g.K) g.K[k] = 0;
    return why;
  };
  for (const q of rooms) {
    go(q.d - 35, false, 1, 0);
    s.why = '';
    W.hold(line.stroke * 3.52);
    const why = ski(14),
      d = progress(s.p.x, s.p.z).d;
    q.through = Math.round(d - q.d);
    if (why || d < q.d + 12) bad.push(`under the bridge ${q.d} m down: ${why || 'he did not get through'}`);
  }
  // how fast they go, and how near each other they pass
  let fast = 0,
    near = 1e9;
  const step = dt => {
    g.state = 'menu'; // nobody is in the way
    railwayStep(dt, 0, 900);
    g.state = 'play';
  };
  W.hold(0);
  step(0.001);
  for (let i = 0; i < line.stroke * 2.2; i++) {
    const was = W.trains.map(q => q.p.clone());
    step(1);
    W.trains.forEach((q, k) => {
      fast = Math.max(fast, q.p.distanceTo(was[k]) * 3.6);
      for (let j = 0; j < k; j++) {
        // the shortest way between any part of the one and any part of the other
        const o = W.trains[j];
        if (Math.abs(q.s - o.s) > 21) continue;
        for (let e = -9; e <= 9; e += 3)
          for (let f = -9; f <= 9; f += 3) {
            const a = spot(q.s + e, q.side(q.s + e)),
              b = spot(o.s + f, o.side(o.s + f));
            near = Math.min(near, Math.hypot(a[0] - b[0], a[2] - b[2]));
          }
      }
    });
  }
  if (fast > 9.3 || fast < 7.4) bad.push(`they go ${fast.toFixed(1)} km/h`);
  if (near < 2.5) bad.push(`two trains pass ${near.toFixed(1)} m apart`);
  // he skis into the side of one
  const heard = [],
    odd = snd.odd;
  snd.odd = k => heard.push(k);
  W.hold(line.stroke * 3.6);
  go(1400, false, 1, 0);
  g.frame(0.016);
  const t = W.trains.find(q => q.v > 1 && q.up && !onBridge(q.s)),
    beside = (e, r) => {
      const a = spot(t.s + e),
        b = spot(t.s + e + 1);
      return [a[0] - (b[2] - a[2]) * r, a[2] + (b[0] - a[0]) * r, Math.atan2(b[0] - a[0], -(b[2] - a[2]))];
    };
  const hits = {};
  for (const [name, r, v] of [
    ['quickly', 9, 12],
    ['slowly', 4, 3],
  ]) {
    const [x, z, yaw] = beside(2, r);
    face(x, z, yaw - Math.PI / 2);
    s.held = false;
    s.why = s.lost = '';
    s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
    for (let i = 0; i < 180 && !s.why; i++) {
      g.busy = false;
      g.K.arrowup = +(v < 5);
      g.frame(1 / 60);
    }
    g.K.arrowup = 0;
    hits[name] = s.why;
    if (!s.why.includes('train')) bad.push(`${name} into a train: ${s.why || 'nothing happened'}`);
    g.frame(1 / 60);
  }
  // he stands on the track in front of it: it whistles, and stops short of him. Then he goes, and so does the train
  go(1400, false, 1, 0);
  heard.length = 0;
  const [x, z, yaw] = beside(32, 0);
  face(x, z, yaw + Math.PI / 2);
  s.held = true;
  s.why = s.lost = '';
  for (let i = 0; i < 25 * 30; i++) {
    g.busy = false;
    g.frame(1 / 30);
  }
  const left = Math.hypot(t.p.x - s.p.x, t.p.z - s.p.z) - 9.3;
  if (!heard.includes('whistle')) bad.push('no whistle');
  if (s.why || left < 4 || left > 20 || W.going > 0)
    bad.push(`the train stopped ${left.toFixed(1)} m from him, ${s.why || 'going ' + W.going.toFixed(2)}`);
  const [x2, z2] = beside(34, 14),
    from = t.s;
  face(x2, z2, yaw);
  s.held = true;
  for (let i = 0; i < 8 * 30; i++) {
    g.busy = false;
    g.frame(1 / 30);
  }
  if (t.s - from < 6) bad.push(`the train did not go on: ${(t.s - from).toFixed(1)} m`);
  snd.odd = odd;
  return {
    result: bad.length ? 'FAILED' : 'all good',
    'track, m': R.long,
    'the bed is out by at most, m': +worst.toFixed(2),
    rooms,
    'fastest, km/h': +fast.toFixed(1),
    'they pass, m': +near.toFixed(1),
    hits,
    'it stopped, m': +left.toFixed(1),
    bad,
  };
};
