// The same luck and the same steering give the same run, to the last digit, in the whole game: with the walkers, the rocks and the real ground, by any camera and at any speed of the screen. Films of a run made afterwards need that.
// Each part by itself is checked in seconds by test/again.mjs, so look there first. This is only whether they are put together rightly
import { go } from './helpers.js';
const TICK = 1 / 120;
export default async function (g, { secs = 10, from = 0.12 }) {
  const s = g.skier,
    out = [];
  const ok = (what, good, more = '') => out.push(`${good ? 'ok  ' : 'FAILED '} ${what} ${more}`);
  g.tilt.step = () => {};
  g.scale = 0.1;
  g.resize();
  g.shots = false;
  await g.begin(g.PLACES[0].k);
  // every number he goes on from
  // every number of his, whatever it is for. Not whether he is seen through his goggles, nor how he holds his poles in a turn: where a point goes in is set as he is drawn, and his skis know nothing of it
  const plain = o =>
    Object.entries(o).filter(([k, v]) => k !== 'eyes' && k !== 'puts' && (typeof v === 'number' || typeof v === 'boolean'));
  const him = () => {
    const l = plain(s);
    for (const [k, o] of Object.entries({ oar: s.oar, moved: s.moved, balance: s.balance, trick: s.trick }))
      l.push(...plain(o).map(([n, v]) => [`${k}.${n}`, v]));
    for (const [k, o] of Object.entries({ p: s.p, v: s.v, n: s.n, at: s.balance.at })) [...o].forEach((v, i) => l.push([`${k}[${i}]`, v]));
    s.rag?.P.forEach(({ p }, i) => [...p].forEach((v, j) => l.push([`limb ${i}[${j}]`, v])));
    g.crew.list.forEach((p, i) => p.on && p.v && l.push([`walker ${i}`, p.d], [`walker ${i} stops`, p.stops]));
    return Object.fromEntries(l);
  };
  // what he does at each step, and that he hits a rock on the way
  const steer = i => {
    const t = i * TICK;
    for (const k in g.K) g.K[k] = 0;
    if (t % 2.4 < 0.6) g.K.arrowleft = 1;
    else if (t % 2.4 > 1.2 && t % 2.4 < 1.8) g.K.arrowright = 1;
    else g.K.arrowup = 1;
    if (t > 5 && t < 5.4) g.K[' '] = 1;
    if (i === 480) s.hop();
    if (i === 900) s.crash('You hit a rock', true);
  };
  const run = ({ frames, draw = false, cam = 1, smooth = false, seed = 5, last = Math.round(secs / TICK) }) => {
    const d = g.PLACES.at(-1).d * from;
    s.afresh();
    go(d, false, cam, 0);
    g.scale = 0.1;
    g.resize();
    g.crew.reset(false, s.p);
    g.radio.on = false;
    g.setCam(cam);
    g.smooth = smooth;
    g.setOff(seed);
    // the steering belongs to the step and not to the picture, so it is given as each step reads it
    let i = 0;
    const own = s.rocks.update,
      seen = [];
    const K = g.K;
    s.rocks.update = function (p) {
      steer(i);
      if (i % 60 === 0) seen.push(him());
      i++;
      return own.call(this, p);
    };
    steer(0);
    let most = 0;
    for (let n = 0; i < last && n < 1e5 && !s.lost; n++) {
      const dt = frames(n),
        a = i;
      if (draw) g.frame(dt);
      else g.sim(dt);
      most = Math.max(most, i - a);
      if (i === a && s.lost) break;
    }
    s.rocks.update = own;
    for (const k in K) K[k] = 0;
    g.smooth = null;
    return { seen, most, i };
  };
  // when and where two runs part, or nothing
  const apart = (a, b) => {
    const n = Math.min(a.seen.length, b.seen.length);
    for (let i = 0; i < n; i++) {
      const x = a.seen[i],
        y = b.seen[i],
        off = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== y[k]);
      if (off.length)
        return `${Math.hypot(...[0, 1, 2].map(j => x[`p[${j}]`] - y[`p[${j}]`])).toFixed(3)} m apart after ${i / 2} s: ${off
          .slice(0, 9)
          .map(k => `${k} ${x[k]} ${y[k]}`)
          .join(', ')}`;
    }
    return '';
  };
  const every = f => () => 1 / f,
    uneven = n => [0.004, 0.0333, 0.0167, 0.05, 0.0083, 0.021][n % 6];
  const base = run({ frames: every(60) }),
    fell = base.seen.some(l => l.fall > 0);
  ok(
    'a run to compare with',
    base.seen.length > 12 && fell && base.seen.every(l => Object.values(l).every(v => typeof v === 'boolean' || Number.isFinite(v))),
    `${base.seen.length / 2} s, up to ${(Math.max(...base.seen.map(l => l.speed)) * 3.6).toFixed(0)} km/h, ${fell ? 'with' : 'without'} a fall`,
  );
  for (const [what, o] of [
    ['30 pictures a second, drawn, through his goggles', { frames: every(30), draw: true, cam: 3, smooth: true }],
    ['144, only worked out, by the drone', { frames: every(144), cam: 2, smooth: true }],
    ['pictures that come unevenly, on his helmet', { frames: uneven, cam: 0, smooth: true }],
  ]) {
    const r = run(o),
      d = apart(base, r);
    ok(what, !d && Math.abs(r.seen.length - base.seen.length) < 2, d || `the same for ${r.seen.length / 2} s`);
  }
  const other = apart(base, run({ frames: every(60), seed: 6 }));
  ok('and with other luck it goes another way', !!other, other);

  // Drawn between two steps he moves evenly. At 100 pictures a second most take one step and some take two, and without it he would jerk along
  const evenly = smooth => {
    run({ frames: every(60), last: 420 });
    g.smooth = smooth;
    const l = [];
    let was = null;
    for (let i = 0; i < 40; i++) {
      g.frame(0.01);
      if (was) l.push(s.g.position.distanceTo(was));
      was = s.g.position.clone();
    }
    g.smooth = null;
    return Math.max(...l) / Math.min(...l);
  };
  const a = evenly(true),
    b = evenly(false);
  ok(
    'he moves evenly from picture to picture',
    a < 1.35 && b > 1.7,
    `the longest is ${a.toFixed(2)} times the shortest, by the steps alone ${b.toFixed(2)}`,
  );
  return out.join('\n');
}
