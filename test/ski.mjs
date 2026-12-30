// One run on a plain made-up hill, without a browser: for test/slopes.mjs and test/risk.mjs
// THREE_JS: a local three.module.js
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
export const { Skier, KNOCK } = await import('../game/skier.js'),
  { lay, height } = await import(HILL),
  { PLAY } = await import('../game/gameplay.js'),
  { deal } = await import('../game/chance.js');
deal(1);

// ---- one run
export const D = 57.29578,
  G = 9.81,
  HZ = 120, // steps a second, as in the game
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
// from: where he starts, as every bump has its place
// throws: a list of [seconds, how much, - to the left]. stop: seconds from which he stops
export function ski(q, { hz = HZ, mirror = 1, face = 0, seen } = {}) {
  const start = [q.slope, q.v, q.off ?? 0, ...(q.from ?? [])];
  deal(start.reduce((n, x) => (Math.imul(n, 31) + Math.round(x * 1000)) | 0, 7)); // his luck goes by how he sets out, so the same run has the same luck each time, and at every size of step
  lay({ slope: q.slope, face, ...(typeof q.snow === 'string' ? SNOW[q.snow] : q.snow) });
  const s = new Skier(null),
    dt = 1 / hz,
    thrown = (q.throws ?? []).map(t => [...t]),
    off = (mirror * (q.off ?? 0)) / D;
  s.place(...(q.from ?? [0, 0]), face);
  s.held = s.fresh = false;
  s.yaw = face + off;
  const tilt = Math.cos(off) * Math.tan(q.slope / D);
  s.v.set(Math.sin(s.yaw), -tilt, -Math.cos(s.yaw)).setLength(q.v);
  s.speed = q.v;
  s.crash = why => ((s.fall = 1), (s.why = why ?? 'You fell'));
  const r = { long: q.secs ?? 4, fell: 0, why: '', far: 0, most: 0, rise: 0, gain: 0, t: 0 },
    pull = G * Math.sin(q.slope / D);
  const [fromX, fromZ] = q.from ?? [0, 0];
  let e = q.v ** 2 / 2 + G * height(fromX, fromZ);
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
      climbed = s.climb, // being thrown, past saving it, is no skiing. Stepping up the hill is walking, and not sliding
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
      now = s.fall || s.balance.out > 1 || s.held || s.climb || climbed || v0.length() < 0.5 ? 0 : Math.hypot(ax, ay, az),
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
  const [a, b] = [s.p.x - fromX, s.p.z - fromZ];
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
