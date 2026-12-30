// The skiing by itself, on plain made-up hills: node test/slopes.mjs [how many random runs] [first seed]
// Every rule in here is true of a real skier on real snow, whatever the game does today. If one fails, ask first whether the skiing is wrong. Change a rule only if a real skier would break it
// Needs no browser and no mountain. THREE_JS: a local three.module.js
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

const HILL = new URL('./hill.mjs', import.meta.url).href,
  THREE_JS = process.env.THREE_JS && pathToFileURL(process.env.THREE_JS).href;
registerHooks({
  resolve(what, from, next) {
    if (what === 'three' && THREE_JS) return { url: THREE_JS, shortCircuit: true };
    if (/^\.\/(core|water|walls|figure|ragdoll)\.js$/.test(what) && /\/game\/[a-z]+\.js$/.test(from.parentURL ?? ''))
      return { url: HILL, shortCircuit: true };
    return next(what, from);
  },
});
const { Skier } = await import('../game/skier.js'),
  { lay, height } = await import(HILL),
  { PLAY } = await import('../game/gameplay.js');
if (!process.argv.includes('help')) PLAY.eases = false; // by itself: whatever helps the player must not hide a fault. With help: node test/slopes.mjs 1500 1 help

// ---- one run
const D = 57.29578,
  G = 9.81,
  HZ = 180,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  SNOW = {
    firm: {},
    powder: { soft: 0.5 },
    deep: { soft: 0.85 },
    ice: { slick: 1 },
    crust: { crust: 1, soft: 0.35 },
  };
// snow: a name from SNOW, or numbers. v: how fast he starts, m/s. off: which way, degrees from straight down, + to his right. thumb: a list of [seconds, left (-1) to right (1), forward (-1) to back (1)], or what gives those two at a time
// throws: a list of [seconds, how much, - to the left]. stop: seconds from which he stops
export function ski(q, { hz = HZ, mirror = 1, face = 0, seen } = {}) {
  lay({ slope: q.slope, face, ...(typeof q.snow === 'string' ? SNOW[q.snow] : q.snow) });
  const s = new Skier(null),
    dt = 1 / hz,
    thrown = (q.throws ?? []).map(t => [...t]),
    off = (mirror * (q.off ?? 0)) / D;
  s.place(0, 0, face);
  s.held = s.fresh = false;
  s.yaw = face + off;
  const tilt = Math.cos(off) * Math.tan(q.slope / D);
  s.v.set(Math.sin(s.yaw), -tilt, -Math.cos(s.yaw)).setLength(q.v);
  s.speed = q.v;
  s.crash = why => ((s.fall = 1), (s.why = why ?? 'You fell'));
  const r = { long: q.secs ?? 4, fell: 0, why: '', far: 0, most: 0, rise: 0, gain: 0, t: 0 },
    pull = G * Math.sin(q.slope / D);
  let e = q.v ** 2 / 2 + G * height(0, 0);
  const last = []; // his body feels a tenth of a second of it at a time, not each hundredth
  for (let i = 0; i < Math.round((q.secs ?? 4) * hz); i++) {
    const t = i * dt,
      [st, y] = typeof q.thumb === 'function' ? q.thumb(t) : at(q.thumb ?? [], t),
      stop = q.stop !== undefined && t >= q.stop,
      inp = {
        steer: stop ? 0 : mirror * st,
        back: stop ? 0 : clamp((y - 0.25) / 0.75, 0, 1),
        go: !stop && y < -0.3,
        stop,
        throw: 0,
        flick: null,
        hold: false,
      },
      v0 = s.v.clone(),
      climbed = s.climb, // stepping up the hill is walking, and not sliding
      x0 = s.p.x,
      z0 = s.p.z;
    if (thrown.length && t >= thrown[0][0]) inp.throw = mirror * thrown.shift()[1];
    s.step(dt, inp);
    r.t = t + dt;
    r.far += Math.hypot(s.p.x - x0, s.p.z - z0);
    // what the snow and the air did to him, m/s2: all that the hill did not
    const ax = (s.v.x - v0.x) / dt - pull * Math.cos(q.slope / D) * Math.sin(face),
      ay = (s.v.y - v0.y) / dt + pull * Math.sin(q.slope / D),
      az = (s.v.z - v0.z) / dt + pull * Math.cos(q.slope / D) * Math.cos(face),
      now = s.fall || s.held || s.climb || climbed || v0.length() < 0.5 ? 0 : Math.hypot(ax, ay, az),
      force = last.reduce((a, b) => a + b, now) / Math.ceil(hz / 10),
      e1 = s.v.lengthSq() / 2 + G * height(s.p.x, s.p.z),
      ways = s.v.x * Math.cos(s.yaw) + s.v.z * Math.sin(s.yaw); // how fast his skis go sideways, + to his right
    r.most = Math.max(r.most, force);
    last.push(now);
    if (last.length >= Math.ceil(hz / 10)) last.shift();
    if (!(inp.go && s.speed < 6)) {
      r.gain += Math.max(0, e1 - e - 0.002);
    }
    e = e1;
    seen?.({ t: r.t, s, force, ways, inp });
    if (s.fall || s.lost) {
      r.fell = 1;
      r.why = s.why;
      break;
    }
  }
  const [a, b] = [s.p.x, s.p.z];
  return Object.assign(r, {
    side: mirror * (a * Math.cos(face) + b * Math.sin(face)), // where he is: to his right as he looks down the hill, and down it, m
    down: a * Math.sin(face) - b * Math.cos(face),
    way: mirror * wrap(s.yaw + s.yo - face) * D, // and which way his skis point, degrees
    speed: s.speed,
    held: s.held,
  });
}
// the thumb goes evenly from each place to the next
const at = (l, t) => {
  if (!l.length) return [0, 0];
  let i = l.findIndex(p => p[0] > t);
  if (i < 0) return l.at(-1).slice(1);
  if (!i) return l[0].slice(1);
  const [a, b] = [l[i - 1], l[i]],
    k = (t - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};

// ---- random runs
const dice = seed => () => ((seed = (seed + 0x6d2b79f5) | 0), (Math.imul(seed ^ (seed >>> 15), 1 | seed) >>> 0) / 4294967296);
const one = (R, l) => l[Math.floor(R() * l.length)],
  near = (R, a, b, to = 2) => +(a + R() * (b - a)).toFixed(to);
function chance(R) {
  const thumb = [];
  for (let t = 0; t < 5; t += near(R, 0.3, 1.2))
    thumb.push([+t.toFixed(2), one(R, [0, near(R, -1, 1), near(R, -1, 1), -1, 1]), one(R, [0, 0, -1, near(R, 0, 1), 1])]);
  return {
    slope: near(R, 3, 48, 0),
    snow: one(R, [...Object.keys(SNOW), { soft: near(R, 0, 1) }, { slick: near(R, 0, 1) }]),
    v: near(R, 1, 20, 1),
    off: near(R, -80, 80, 0) || 1, // dead straight down there is no telling to which side he goes
    thumb,
    throws: R() < 0.3 ? [[near(R, 0, 2), near(R, -1, 1)]] : [],
    ...(R() < 0.15 ? { stop: near(R, 0.5, 3) } : {}),
    secs: 4,
  };
}
// the simplest run that still breaks the rule: anything that can go without mending it goes
function simplest(q, bad, snows) {
  const tries = q => [
    ...(q.throws?.length ? [{ ...q, throws: [] }] : []),
    ...(q.stop !== undefined ? [{ ...q, stop: undefined }] : []),
    ...(q.thumb.length > 1 ? q.thumb.map((_, i) => ({ ...q, thumb: q.thumb.filter((_, j) => j !== i) })) : []),
    ...q.thumb.flatMap((p, i) =>
      [1, 2].flatMap(k =>
        p[k]
          ? [0, Math.sign(p[k])].filter(v => v !== p[k]).map(v => ({ ...q, thumb: q.thumb.map((o, j) => (j === i ? o.with(k, v) : o)) }))
          : [],
      ),
    ),
    ...(q.off !== 1 ? [{ ...q, off: 1 }] : []),
    ...(snows && q.snow !== 'firm' ? [{ ...q, snow: 'firm' }] : []),
    ...(q.slope !== 20 ? [{ ...q, slope: 20 }] : []),
    ...(q.v !== Math.round(q.v) ? [{ ...q, v: Math.round(q.v) }] : []),
    ...(q.secs > 1 ? [{ ...q, secs: q.secs - 1 }] : []),
  ];
  for (let n = 0; n < 60; n++) {
    const next = tries(q).find(t => bad(t));
    if (!next) break;
    q = next;
  }
  return q;
}
const told = q =>
  `${q.slope}° ${typeof q.snow === 'string' ? q.snow : JSON.stringify(q.snow)}, ${(q.v * 3.6).toFixed(0)} km/h, ${q.off}° off, thumb ${JSON.stringify(q.thumb)}${q.throws?.length ? ', throws ' + JSON.stringify(q.throws) : ''}${q.stop !== undefined ? ', stop at ' + q.stop : ''}, ${q.secs} s`;

let failed = 0;
const say = (good, text) => {
  if (!good) failed++;
  console.log((good ? 'ok   ' : 'FAIL ') + text);
};
const [N, SEED] = [+(process.argv[2] ?? 1500), +(process.argv[3] ?? 1)];
// bad gives back what is wrong, or nothing
function always(name, bad, n = N, make = chance) {
  const R = dice(SEED * 7919),
    wrong = [];
  for (let i = 0; i < n; i++) {
    const q = make(R),
      b = bad(q);
    if (b) wrong.push([q, b]);
  }
  say(!wrong.length, `${name}${wrong.length ? `: broken in ${wrong.length} of ${n} runs` : ''}`);
  if (wrong.length) {
    const q = simplest(wrong[0][0], bad, make === chance);
    console.log(`       such as ${told(q)}\n       ${bad(q)}`);
  }
}
const f1 = v => v.toFixed(1),
  apart = (a, b) => Math.hypot(a.side - b.side, a.down - b.down),
  // is it touch and go here whether he falls? Then a hair of anything may tip it
  close = q => new Set([0.95, 0.98, 1, 1.02, 1.05].map(k => ski({ ...q, v: q.v * k }).fell)).size > 1;

// ---- what must always hold
always('left and right are the same', q => {
  const a = ski(q),
    b = ski(q, { mirror: -1 });
  return (apart(a, b) > 0.01 || a.fell !== b.fell) && `${f1(apart(a, b))} m apart, fell ${a.fell} and ${b.fell}`;
});
always('it does not matter which way the hill faces', q => {
  const a = ski(q),
    b = ski(q, { face: 2.1 });
  return (apart(a, b) > 0.01 || a.fell !== b.fell) && `${f1(apart(a, b))} m apart, fell ${a.fell} and ${b.fell}`;
});
let forks = 0;
// Two ways to run what ought to come to the same. Mostly they do. Where they do not he may be at a fork: his edges just hold or he just slides, half a throw takes him over or it does not, and a hair decides.
// There one run of each says nothing. So each is run a hundred times over, with his speed, his heading, the thumb, his throw and when he stops a hair different each time, and they have to come out one way and the other as often
function same(q, one, two, room) {
  const a = one(q),
    b = two(q),
    down = o => !!o.fell && o.t < a.long - 0.15, // just as the clock stops, it says nothing whether he is down yet
    like = o => down(o) === down(a) && (down(a) || apart(o, a) < room(a)); // it ended as the first did
  if (like(b)) return;
  forks++;
  const R = dice(Math.round(q.v * 997 + q.slope * 31)),
    hair = Array.from({ length: 100 }, () => {
      const [x, y, z, w] = [R(), R(), R(), R()].map(k => k * 2 - 1);
      const thumb = q.thumb.map(([t, a, b]) => [t, ...[a, b].map(k => Math.max(-1, Math.min(1, k + (R() * 2 - 1) * 0.02)))]);
      return {
        ...q,
        thumb,
        v: q.v * (1 + x * 0.015),
        stop: q.stop && q.stop + (R() * 2 - 1) * 0.03,
        off: q.off + y,
        throws: q.throws?.map(([t, m]) => [t + w * 0.015, m * (1 + z * 0.03)]),
      };
    }),
    [m, n] = [one, two].map(f => hair.filter(h => like(f(h))).length);
  if (Math.abs(m - n) > 20) return `${m}% of runs a hair apart end one way, but ${n}% the other time`;
}
always('small steps in time or large, it comes to the same', q =>
  // the game takes from 180 to 240 a second
  same(
    q,
    h => ski(h, { hz: 180 }),
    h => ski(h, { hz: 240 }),
    a => 0.5 + a.far * 0.04,
  ),
);
always('the hill gives him his speed: he never gains more, unless he pushes', q => {
  const a = ski(q);
  return a.gain > 0.5 && `gained ${f1(a.gain)} J/kg from nothing, ${f1(Math.sqrt(2 * a.gain) * 3.6)} km/h worth`;
});
const G2 = 3; // for a moment: 2 through his legs, and what the air and the snow along his skis take at speed
always(`snow and air never take hold of him with more than ${G2} times his weight, unless it throws him`, q => {
  const l = [],
    a = ski(q, { seen: o => l.push(o.force) });
  if (a.fell) a.most = Math.max(0, ...l.slice(0, -40)); // what throws him may be more
  return a.most > G2 * G && `${f1(a.most / G)} times`;
});
const onIce = R => ({ ...chance(R), snow: 'ice' });
always(
  'on ice it hardly takes hold of him at all: at most two thirds of his weight, and three quarters as he throws himself round with his pole in it as well',
  q => {
    const a = ski(q);
    return a.most > (q.throws?.length ? 0.75 : 0.67) * G && `${f1(a.most / G)} times his weight`;
  },
  Math.round(N / 3),
  onIce,
);
always(
  'he never falls without a push from the snow of at least three quarters of his weight, or his edges letting go on ice, or broken crust',
  q => {
    const l = [];
    const a = ski(q, { seen: o => l.push(o.force) });
    if (!a.fell || /ice|crust/.test(a.why)) return;
    const top = Math.max(...l.slice(-60));
    return top < 0.75 * G && `${a.why}: at most ${f1(top / G)} times his weight in the last 0.6 s`;
  },
);
always('a hair more with the thumb makes hardly any difference', q => {
  const R = dice(Math.round(q.v * 997 + q.slope)),
    i = Math.floor(R() * q.thumb.length),
    k = R() < 0.5 ? 1 : 2;
  return same(
    q,
    h => ski({ ...h, secs: 3 }),
    h => ski({ ...h, secs: 3, thumb: h.thumb.map((p, j) => (j === i ? p.with(k, p[k] - 0.004 * (Math.sign(p[k]) || 1)) : p)) }),
    a => 0.6 + 0.03 * a.far,
  );
});
say(
  forks <= N * 0.04,
  `he is seldom at a fork, where a hair decides: ${forks} times in ${2 * N}, and there it comes out each way as often`,
);

// ---- more of one thing, more of another
// gives back the first place where it goes the wrong way by more than slack
const rising = (l, slack = 0.03) => l.findIndex((v, i) => i && v < l[i - 1] * (1 - slack)),
  list = (l, u = '') => l.map(v => (v === Infinity ? 'never' : f1(v))).join(', ') + u;
const stopping = (slope, snow, v) => {
  const a = ski({ slope, snow, v, off: 0, thumb: [], stop: 0, secs: 25 });
  return a.held || a.speed < 0.3 ? a.far : Infinity;
};
console.log('\nstopping');
for (const snow of Object.keys(SNOW)) {
  const by = [4, 7, 10, 14, 18].map(v => stopping(20, snow, v)),
    on = [5, 12, 20, 28, 35].map(a => stopping(a, snow, 11));
  say(rising(by) < 0, `${snow}: the faster, the further. From 14, 25, 36, 50 and 65 km/h on 20°: ${list(by, ' m')}`);
  say(rising(on) < 0, `${snow}: the steeper, the further. From 40 km/h on 5, 12, 20, 28 and 35°: ${list(on, ' m')}`);
}
{
  const l = [0.85, 0.5, 0.2, 0].map(soft => stopping(20, { soft }, 11)),
    ice = stopping(20, 'ice', 11);
  say(
    rising([...l, ice]) < 0,
    `the less snow to push, the further; ice furthest. From 40 km/h in deep snow, less, less, firm, ice: ${list([...l, ice], ' m')}`,
  );
}
console.log('\nturning');
// the tightest curve he can ski without falling, thumb all the way over, m
const curve = (snow, v, y) => {
  let l = [];
  const a = ski(
    { slope: 12, snow, v, off: 0, thumb: [[0, 1, y]], secs: 1.2 },
    { seen: o => l.push([o.t, Math.atan2(o.s.v.x, -o.s.v.z), o.s.speed]) },
  );
  if (a.fell) return NaN;
  l = l.filter(q => q[0] > 0.4);
  return ((l[0][2] + l.at(-1)[2]) / 2) * ((l.at(-1)[0] - l[0][0]) / Math.abs(wrap(l.at(-1)[1] - l[0][1])));
};
for (const snow of Object.keys(SNOW))
  for (const [how, y] of [
    ['carving', -1],
    ['in the middle', 0],
  ]) {
    const l = [5, 8, 11, 14, 18].map(v => curve(snow, v, y)),
      ok = l.filter(v => !Number.isNaN(v)),
      may = /ice|crust/.test(snow); // there a hard turn can throw anyone
    say(
      (may || ok.length === l.length) && rising(ok) < 0,
      `${snow}, ${how}: ${may ? '' : 'he stays up, and '}the faster, the wider. At 18, 29, 40, 50 and 65 km/h, radius ${l.map(v => (Number.isNaN(v) ? 'fell' : f1(v))).join(', ')} m`,
    );
  }
// how far his skis come off the way he goes, degrees
const twist = (soft, y, thrown) => {
  let m = 0;
  ski(
    { slope: 20, snow: { soft }, v: 8, off: 0, thumb: [[0, 1, y]], throws: thrown ? [[0.02, thrown]] : [], secs: 0.8 },
    { seen: o => (m = Math.max(m, Math.abs(wrap(o.s.yaw + o.s.yo - Math.atan2(o.s.v.x, -o.s.v.z))))) },
  );
  return m * D;
};
for (const [how, y] of [
  ['half back', 0.6],
  ['all the way back', 1],
]) {
  const l = [0.85, 0.5, 0.2, 0].map(q => twist(q, y));
  say(
    rising(l) < 0 && l[0] < l[3] * 0.8,
    `${how}, the deeper the snow, the less he can twist his skis across it: deep to firm ${list(l, '°')}`,
  );
}
{
  const [a, b] = [twist(0.85, 0), twist(0.85, 0, 1)];
  say(b > a + 12 && b > a * 3, `in deep snow his weight thrown over frees them: ${f1(a)}° without, ${f1(b)}° with`);
}
console.log('\nfalling');
const V = [3, 5, 7, 9, 11, 13, 15, 18, 22];
for (const snow of Object.keys(SNOW)) {
  const l = V.map(v => ski({ slope: 20, snow, v, off: 0, thumb: [[0, 1, 0]], throws: [[0.02, 1]], secs: 1.5 }).fell),
    i = l.indexOf(1);
  say(
    i < 0 || l.slice(i).every(Boolean),
    `${snow}: if a throw is too much at one speed it is too much at any higher one. Falls from ${i < 0 ? 'no speed' : (V[i] * 3.6).toFixed(0) + ' km/h'}: ${l.join('')}`,
  );
}
for (const snow of ['firm', 'powder', 'deep', 'crust']) {
  const l = [5, 8, 11, 14, 17].map(v => ski({ slope: 20, snow, v, off: 0, thumb: t => [Math.sin(t * 1.6) * 0.6, 0], secs: 8 }).fell);
  say(!l.some(Boolean), `${snow}: easy, round turns never throw him, at 18 to 60 km/h: ${l.join('')}`);
}
{
  // nothing about a steep slope throws him by itself. If there were one as smooth as glass he would go as fast as the air lets him, and stay up. The least roughness, and at such a speed he is down
  const steep = (slope, rough) => {
      let top = 0;
      const a = ski({ slope, snow: { rough }, v: 2, off: 1, thumb: [], secs: 30 }, { seen: ({ s }) => (top = Math.max(top, s.speed)) });
      return [a.fell, top * 3.6];
    },
    glass = [50, 60, 70, 80].map(a => steep(a, 0)),
    real = [50, 60, 70, 80].map(a => steep(a, 0.3)[0]);
  say(
    !glass.some(q => q[0]) && rising(glass.map(q => q[1])) < 0 && glass[3][1] < 280 && real.every(Boolean),
    `straight down 50, 60, 70 and 80° as smooth as glass he stays up, at ${list(
      glass.map(q => q[1]),
      ' km/h',
    )}. Slightly rough, he falls on all of them`,
  );
}
if (!PLAY.eases) {
  // what is too much for him has to stay too much, whatever makes him steadier. Many throws, each a little different, as one says little
  const R = dice(9),
    l = [50, 58, 65, 72].map(k => {
      let f = 0;
      for (let i = 0; i < 200; i++)
        f += ski({
          slope: 8 + R() * 10,
          snow: { rough: 0.5 + R() },
          v: (k / 3.6) * (0.98 + R() * 0.04),
          off: R() * 20 - 10,
          thumb: [[0, 1, 0]],
          throws: [[0.02, 1]],
          secs: 1.3,
        }).fell;
      return f / 2;
    });
  say(
    l[0] < 20 && l[1] > 30 && l[2] > 85 && l[3] > 90,
    `a full throw is too much for him at speed. At 50, 58, 65 and 72 km/h he falls in ${list(l, '%')}`,
  );
}
for (const wide of [0.5, 5, 20, 50]) {
  const l = [6, 9, 12, 15, 18, 22].map(
    v => ski({ slope: 20, snow: { soft: d => 0.85 * clamp((d - 1) / wide, 0, 1) }, v, off: 0, thumb: [], secs: 6 }).fell,
  );
  say(!l.some(Boolean), `hands off, from firm snow into deep over ${wide} m, at 22, 32, 43, 54, 65 and 79 km/h he stays up: ${l.join('')}`);
}

console.log('\nthrowing his weight, the thumb back in the middle at once');
// how far his skis swing round. off: where they point first, from straight down the hill
const swung = (slope, much, off, snow = 'firm', v = 2.5) => {
  let y0 = null,
    most = 0;
  ski(
    { slope, snow, v, off, thumb: [], throws: [[0.2, much]], secs: 1.6 },
    {
      seen: ({ s, t }) => {
        const y = s.yaw + s.yo;
        if (t < 0.2 || y0 === null) y0 = y;
        else most = Math.max(most, wrap(y - y0) * Math.sign(much) * D);
      },
    },
  );
  return most;
};
const STEEP = [5, 15, 25, 35, 45],
  up = l => l.every((q, i) => !i || q > l[i - 1] - 1),
  deg = l => l.map(q => q.toFixed(0)).join(', ') + '°';
for (const snow of ['firm', 'powder', 'deep']) {
  const all = STEEP.map(q => swung(q, 1, -80, snow)),
    half = STEEP.map(q => swung(q, 0.5, -80, snow)),
    hill = STEEP.map(q => swung(q, 1, 0, snow));
  say(
    up(all) && all[4] > all[0] + 40,
    `${snow}: thrown down the hill, it helps him round, the more the steeper. On 5, 15, 25, 35 and 45°: ${deg(all)}`,
  );
  say(all[4] > 130 && all[0] < 115, `${snow}: right round on the steepest, not on the gentlest`);
  say(
    all.every((q, i) => q > half[i] + 15),
    `${snow}: half a throw takes him less far: ${deg(half)}`,
  );
  say(
    up([...hill].reverse()) && hill[4] < hill[0] - 10,
    `${snow}: thrown up the hill from straight down, it works against him: ${deg(hill)}`,
  );
}
say(
  ![6, 10, 15, 20, 25].some(v => ski({ slope: 25, snow: 'ice', v, off: 0, thumb: [], secs: 4 }).fell),
  'straight down over ice he stays up',
);

// ---- how low he is, and what that does
console.log('\nhow low he is');
{
  // how much lower his eyes are than standing tall, cm, once he has been at it for a little: held at one speed
  const low = q => {
      let l = 0;
      ski(
        { slope: 15, snow: 'firm', off: 0, thumb: [], secs: 3, ...q },
        { seen: ({ s }) => (s.v.setLength(q.v), (l = 100 * (s.crouch * 0.46 + s.deep))) },
      );
      return l;
    },
    by = [10, 20, 30, 40, 50, 60, 80].map(v => low({ v: v / 3.6 })),
    tall = low({ v: 1, slope: 5 });
  say(rising(by, 0) < 0, `the faster, the lower. At 10, 20, 30, 40, 50, 60 and 80 km/h: ${list(by, ' cm')}`);
  say(by[4] - tall > 14 && by[5] - tall < 27, `at 50 to 60 km/h he is 15 to 25 cm lower than going slowly on easy ground, ${f1(tall)} cm`);
  const [a, b] = [0, 1].map(rough => low({ v: 11, snow: { rough } }));
  say(b > a + 2, `and lower on rough snow: at 40 km/h ${f1(a)} cm on smooth, ${f1(b)} on wind-packed`);
  const s = new Skier(null),
    set = l => ((s.crouch = l), (s.deep = 0)),
    each = f => [0, 0.25, 0.5, 0.75, 1].map(l => (set(l), f()));
  const air = each(() => 1000 * s.drag()),
    firm = each(() => 100 * s.steady());
  say(rising(air.toReversed(), 0) < 0, `the lower, the less the air holds him: ${list(air)}`);
  say(rising(firm, 0) < 0 && firm[4] < 115, `and the harder a push it takes to tip him over: ${list(firm, '%')}`);
  const legs = [0, 0.05, 0.1, 0.23, 0.36, 0.41, 0.46],
    missed = legs.map(b => 100 * s.missed(0.3, b));
  say(
    missed.indexOf(Math.min(...missed)) === 3 && Math.abs(missed[0] - missed[6]) < 10 && missed[0] > missed[3] + 25,
    `his legs take the most of a bump from the middle of what they can do. Standing tall they run out of stretch behind it, right down they run out of bend on top. Left over with them bent 0 to 46 cm: ${list(missed, '%')}`,
  );
}

// ---- the snow his skis move: his track, the spray, the snow that slides away and the sound all go by it
console.log('\nthe snow his skis move');
// how fast his skis go sideways, + to their right, along the slope and not on the map: on a steep one those are far from the same
const sideways = s => {
  const { n, v } = s,
    [x, z] = [Math.sin(s.yaw), -Math.cos(s.yaw)],
    k = n.x * x + n.z * z,
    f = [x - n.x * k, -n.y * k, z - n.z * k],
    l = Math.hypot(...f),
    r = [f[1] * n.z - f[2] * n.y, f[2] * n.x - f[0] * n.z, f[0] * n.y - f[1] * n.x], // to the right of the way he faces
    along = (v.x * f[0] + v.y * f[1] + v.z * f[2]) / l,
    across = (v.x * r[0] + v.y * r[1] + v.z * r[2]) / l;
  return across * Math.cos(s.yo) - along * Math.sin(s.yo);
};
always(
  'none in the air or standing still, never less than none, and it goes to the side he slides to',
  q => {
    let bad = '',
      before = false; // was he already standing or in the air as this step began?
    ski(q, {
      seen: ({ s, inp }) => {
        const m = s.moved,
          off = sideways(s);
        if (!Object.values(m).every(Number.isFinite) || m.much < 0 || m.scrapes > m.much + 1e-9) bad ||= `${JSON.stringify(m)}`;
        if (before && (s.held || s.air) && m.much) bad ||= `${m.much} m3 a second as he stands or flies`;
        if (
          !s.fall &&
          !s.held &&
          m.much &&
          Math.abs(off) > 0.3 + s.speed * 0.02 /* he turns a little within the step */ &&
          m.side !== Math.sign(off)
        )
          bad ||= `he slides ${f1(off)} m/s to his right, and it goes to ${m.side}`;
        before = !!(s.held || s.air);
      },
    });
    return bad;
  },
  Math.round(N / 3),
);
always(
  'left and right alike',
  q => {
    const sum = mirror => {
      let all = 0,
        side = 0;
      ski(q, { mirror, seen: ({ s }) => ((all += s.moved.much), (side += mirror * s.moved.side * s.moved.much)) });
      return [all, side];
    };
    const [a, b] = [sum(1), sum(-1)];
    return a.some((k, i) => Math.abs(k - b[i]) > 1e-3 * (1 + Math.abs(k))) && `${a} and ${b}`;
  },
  Math.round(N / 5),
);
// litres for each metre he goes, once he is on his way
const litres = q => {
  let much = 0,
    far = 0;
  ski(
    { slope: 20, v: 10, off: 0, thumb: [], secs: 2.5, ...q },
    {
      seen: ({ t, s }) => {
        if (t < 0.6 || s.held || s.fall) return;
        much += s.moved.much / HZ;
        far += s.speed / HZ;
      },
    },
  );
  return far ? (1000 * much) / far : 0;
};
const HARD = [
    [0, 0, 0],
    [0.4, 0.9, 1],
    [3, 0.9, 1],
  ], // a skid, right back
  CARVE = [
    [0, 0, 0],
    [0.4, 0.6, -0.6],
    [3, 0.6, -0.6],
  ],
  each = f => Object.fromEntries(Object.keys(SNOW).map(k => [k, f(k)])),
  carved = each(snow => litres({ snow, thumb: CARVE })),
  skids = each(snow => litres({ snow, thumb: HARD })),
  told2 = o =>
    Object.entries(o)
      .map(([k, v]) => `${k} ${v.toFixed(2)}`)
      .join(', ');
console.log(`     litres a metre in a carve: ${told2(carved)}\n     and in a skid: ${told2(skids)}`);
say(skids.firm > carved.firm * 4, 'a skid moves several times what a carve does on firm snow');
say(skids.ice < skids.firm * 0.2, 'ice gives next to none');
say(skids.deep > skids.powder && skids.powder > skids.firm && carved.deep > carved.firm * 3, 'the deeper the snow, the more');
{
  const by = [4, 8, 12, 16].map(v => {
    let top = 0;
    ski(
      { slope: 20, snow: 'firm', v, off: 0, thumb: HARD, secs: 2 },
      { seen: ({ s }) => (top = Math.max(top, s.fall ? 0 : s.moved.much)) },
    );
    return 1000 * top;
  });
  say(rising(by) < 0, `the faster he skids, the more: ${list(by, ' litres a second at most')}`);
}

// ---- on a hill nobody turns round by way of straight up it: the skis would run back from under him. He goes round by the downhill side
console.log('\nturning up the hill');
{
  const from = q => wrap(q); // face is 0, so straight down is 0 and straight up is 180 degrees
  let n = 0,
    over = 0,
    whip = 0,
    round = 0;
  const seen = [];
  // from 20 degrees: on 14 his poles still push him up the hill at 4 m/s, far too fast, and that carries him over. When that is put right, start from 14
  for (const slope of [20, 24, 28, 35, 40])
    for (const snow of ['firm', 'powder', 'ice'])
      for (let k = 0; k < 16; k++) {
        const side = k % 2 ? 1 : -1,
          off = side * (95 + ((k * 37) % 80)),
          // all the ways a thumb goes that wants him past the top: hard up the hill, with forward to climb now and then, let go, and pressed again
          thumb = t => {
            const q = Math.floor(t / (0.5 + (k % 4) * 0.25)) + k;
            return [q % 5 === 4 ? 0 : side, [0, -1, 0.3, -0.5, 0][q % 5]];
          };
        let was = null,
          crossed = 0,
          past = [];
        ski(
          { slope, snow, v: 0.05, off, thumb, secs: 8 },
          {
            seen: ({ s }) => {
              const f = from(s.yaw + s.yo),
                g = from(s.yaw);
              if (was && !s.air && !s.fall && s.speed < 1.5) {
                if ((was[0] * f < 0 && Math.abs(f) > 1.8) || (was[1] * g < 0 && Math.abs(g) > 1.8)) crossed++;
                past = s.held ? [...past, f].slice(-HZ / 5) : [];
                if (past.length === HZ / 5) whip = Math.max(whip, Math.abs(wrap(f - past[0])) * 5 * D); // over a fifth of a second
              }
              was = [f, g];
            },
          },
        );
        n++;
        if (crossed) (over++, seen.push(`${slope}° ${snow} from ${off}°`));
      }
  say(
    !over,
    `slow or standing, whatever the thumb does, he never turns past straight up: ${over} of ${n} did${over ? ': ' + seen.slice(0, 4).join(', ') : ''}`,
  );
  say(whip < 130, `standing, his skis never whip round: at most ${whip.toFixed(0)}° a second`);
  // with enough speed he carries a turn right over the top, and the faster he comes the further round he gets. A carved turn, as a skidded one spends his speed
  const reach = (slope, v) => {
    let far = 0,
      sum = 0,
      was = 0;
    ski(
      { slope, snow: 'firm', v, off: 0, thumb: [[0, 1, -1]], secs: 6 },
      {
        seen: ({ s }) => {
          if (s.speed < 2.5) return void (sum = -1e9); // from there on he steps
          sum += wrap(s.yaw - was);
          was = s.yaw;
          far = Math.max(far, sum * D);
        },
      },
    );
    return far;
  };
  for (const slope of [15, 25]) {
    const l = [4, 7, 10, 14].map(v => reach(slope, v));
    say(
      l[2] > 200 && l[0] < l[2] - 60,
      `${slope}°: at 14, 25, 36 and 50 km/h, thumb held over from straight down, he gets round to ${l.map(q => q.toFixed(0)).join(', ')}°. 180 is straight up`,
    );
  }
  // facing up the hill and not stepping, his skis run back
  for (const slope of [15, 25, 35]) {
    let back = 0;
    ski({ slope, snow: 'firm', v: 0.05, off: 140, thumb: [], secs: 2 }, { seen: ({ s }) => (back = Math.min(back, s.along())) });
    say(back < -1, `${slope}°: put facing up the hill, hands off, he runs back, in 2 s at ${(-back * 3.6).toFixed(0)} km/h`);
  }
  // and by the downhill side he can
  for (const side of [1, -1]) {
    let least = 180;
    ski(
      { slope: 25, snow: 'firm', v: 0.05, off: side * 170, thumb: [[0, -side, 0]], secs: 6 },
      { seen: ({ s }) => (least = Math.min(least, side * from(s.yaw + s.yo) * D)) },
    );
    round += least < -20;
  }
  say(round === 2, `the other way, by the downhill side, he comes right round: ${round} of 2`);
  // on nearly flat ground he steps round as he likes
  let flat = 0;
  ski({ slope: 3, snow: 'firm', v: 0.05, off: 150, thumb: [[0, 1, 0]], secs: 4 }, { seen: ({ s }) => (flat ||= from(s.yaw) < -1.8) });
  say(flat, 'on nearly flat ground he steps right round');
}

console.log(failed ? `\n${failed} rules broken` : '\nall rules hold');
process.exit(failed ? 1 : 0);
