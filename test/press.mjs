// How hard he presses on the snow and what his legs do about it, on made-up hollows, crests and bumps, against sums done on paper. Takes a few seconds: node test/press.mjs
import { ski, G, D, clamp, PLAY } from './ski.mjs';
import { MOUNTAIN } from '../game/day.js';
PLAY.eases = false;
let failed = 0;
const say = (good, text) => {
    if (!good) failed++;
    console.log((good ? 'ok   ' : 'FAIL ') + text);
  },
  f = v => v.toFixed(2),
  near = (a, b, by) => Math.abs(a - b) <= by;
// one run at an even speed, km/h. shape: how high the snow is above the slope by how far down it, m. Gives back what he did at each step
function run({ kmh, slope = 20, shape, secs = 3, hz = 120, ...q }) {
  const l = [];
  const r = ski(
    { slope, snow: { shape, ...q.snow }, v: kmh / 3.6, secs, ...q, snow: { shape, ...q.snow } },
    {
      hz,
      seen: ({ t, s }) => {
        if (s.fall) return;
        if (!q.free && !s.air) s.v.setLength(kmh / 3.6);
        const u = s.support;
        l.push({
          t,
          press: s.air ? 0 : u.press,
          flex: s.flex,
          air: s.air,
          d: -s.p.z,
          y: s.p.y,
          yaw: s.yaw,
          n: s.n.y,
          v: s.v.clone(),
          landed: s.landed,
          out: s.balance.out,
        });
      },
    },
  );
  return Object.assign(l, { fell: r.fell, why: r.why });
}
// from 10 m on the snow is bent evenly, up (+) or down (-), as a circle this many m across its half
const bend = R => d => (d < 10 ? 0 : (d - 10) ** 2 / 2 / R),
  mean = l => l.reduce((a, b) => a + b, 0) / l.length;

// ---- his weight, and what a bend in the snow adds to it
{
  const l = run({ kmh: 50 });
  say(
    l.every(q => near(q.press, 1, 0.01)),
    'straight down an even slope he presses with what he weighs on it, at any speed',
  );
  const paper = (R, kmh, q) => {
    // the snow is a parabola: how tight it is where he is
    const s = -Math.tan(20 / D) + (q.d - 10) / R;
    return 1 + (kmh / 3.6) ** 2 / R / (1 + s * s) ** 1.5 / (G * q.n);
  };
  for (const [R, kmh, what] of [
    [20, 50, 'through a hollow of 20 m at 50 km/h'],
    [40, 50, 'through one of 40 m'],
    [40, 80, 'and that one at 80'],
    [-40, 50, 'over a crest of 40 m at 50 km/h'],
    [-25, 40, 'over one of 25 m at 40'],
  ]) {
    const a = run({ kmh, shape: bend(R), secs: 3 }).filter(q => q.d > 10 + (kmh / 3.6) * 0.5 && q.d < 10 + (kmh / 3.6) * 1),
      got = mean(a.map(q => q.press)),
      want = mean(a.map(q => paper(R, kmh, q)));
    say(near(got, want, 0.12), `${what} he presses ${f(got)} times as hard. On paper: ${f(want)}`);
  }
  // what goes up comes down: over many hollows and crests it all comes to his weight
  for (const waves of [1, 2]) {
    const all = [...Array(12)].flatMap((_, i) =>
        run({ kmh: 55, secs: 6, snow: { waves }, from: [i * 310, 0], free: 1, slope: 12 }).map(q => q.press * q.n),
      ),
      n = mean(all) / Math.cos(12 / D);
    say(near(n, 1, 0.06), `over rolling snow (${waves}) all of it together is his weight: ${f(n)}`);
  }
}
// ---- what his legs take up
{
  const bumps = (high, long) => d => high * Math.sin((d * 6.2832) / long),
    of = (high, long, kmh = 50) => {
      const l = run({ kmh, shape: bumps(high, long), secs: 4 }).filter(q => q.t > 1),
        p = l.map(q => q.press),
        stiff = (high * ((6.2832 / long) * (kmh / 3.6)) ** 2) / G; // what it would come to without legs
      return {
        swing: (Math.max(...p) - Math.min(...p)) / 2,
        stiff,
        flex: (Math.max(...l.map(q => q.flex)) - Math.min(...l.map(q => q.flex))) / 2,
        air: l.filter(q => q.air).length / l.length,
      };
    };
  const small = of(0.08, 4),
    big = of(0.5, 40);
  say(
    small.stiff > 3 && small.swing < 1 && small.flex > 0.05,
    `bumps of 8 cm every 4 m go into his legs: they would press him ${f(small.stiff)} times his weight up and down, and it is ${f(small.swing)}`,
  );
  say(big.swing > big.stiff * 0.6 && big.flex < 0.25, `a roll 40 m long he goes over with his body: ${f(big.swing)} of ${f(big.stiff)}`);
  const l = [0.03, 0.06, 0.1, 0.15].map(h => of(h, 6).swing);
  say(
    l.every((v, i) => !i || v > l[i - 1]),
    `the higher they are, the more of it he feels: ${l.map(f).join(', ')}`,
  );
  const hz = [30, 60, 120, 240].map(hz => {
    const l = run({ kmh: 50, shape: bumps(0.3, 18), secs: 4, hz }).filter(q => q.t > 1);
    return Math.sqrt(mean(l.map(q => (q.press - 1) ** 2)));
  });
  say(Math.max(...hz) - Math.min(...hz) < 0.12, `as much on a slow phone: ${hz.map(f).join(', ')} at 30, 60, 120 and 240 steps a second`);
}
// ---- the snow falls away
{
  const kick = by => d => -Math.max(0, d - 20) * by, // it gets steeper all at once
    air = (by, kmh) => run({ kmh, shape: kick(by), slope: 15, secs: 3.5, free: 1 }).filter(q => q.air).length / 120;
  const l = [0.03, 0.15, 0.35, 0.6].map(b => air(b, 50));
  say(
    l[0] === 0 && l[3] > 0.3 && l.every((v, i) => !i || v >= l[i - 1]),
    `where it gets steeper he stretches after it, and over a sharp edge he flies: ${l.map(f).join(', ')} s`,
  );
  const v = [15, 30, 50, 70].map(k => air(0.35, k));
  say(v[0] < 0.1 && v[3] > v[1], `the faster, the longer: at 15, 30, 50 and 70 km/h ${v.map(f).join(', ')} s`);
  // a ledge: down that far, on to a slope as steep as the one he left
  const ledge = h => d => -h * clamp((d - 20) / 0.8, 0, 1),
    fell = [0.5, 1.5, 3, 6, 12].map(h => {
      const runs = [...Array(20)].map((_, i) => run({ kmh: 35 + i, shape: ledge(h), slope: 25, secs: 5, free: 1 }));
      return mean(runs.map(r => r.fell)) * 100;
    });
  say(
    fell[0] < 10 && fell[1] < 30 && fell[4] > 80,
    `off a ledge of 0.5, 1.5, 3, 6 and 12 m he falls in ${fell.map(v => v.toFixed(0)).join(', ')}%`,
  );
  // the ground comes up at him
  const into = [0.15, 0.3, 0.6, 1].map(by => {
    const runs = [...Array(12)].map((_, i) => run({ kmh: 40 + i * 2, shape: d => Math.max(0, d - 20) * by, slope: 25, secs: 3, free: 1 }));
    return mean(runs.map(r => Math.max(...r.map(q => q.out))));
  });
  say(
    into.every((v, i) => !i || v >= into[i - 1]) && into[3] > into[0] + 0.2,
    `the sharper the bottom of a slope, the more it throws him: ${into.map(f).join(', ')} of what he can stand`,
  );
}
// ---- he jumps
{
  MOUNTAIN.freestyle = true;
  const up = (shape, at, kmh = 45, snow = {}) => {
      let done = false,
        most = 0;
      ski(
        { slope: 20, snow: { shape, ...snow }, v: kmh / 3.6, secs: 4.5 },
        {
          seen: ({ s }) => {
            if (!done && -s.p.z > at) done = s.hop();
            most = Math.max(most, s.air);
          },
        },
      );
      return most;
    },
    bump = d => (d < 20 || d > 36 ? 0 : 0.3 * (1 - Math.cos(((d - 20) * 6.2832) / 16))), // 60 cm high, its top at 28 m
    edge = d => -Math.max(0, d - 40) * 0.18;
  const flat = [10, 25, 45, 65].map(k => up(() => 0, 20, k));
  // slowly over gentle snow his legs are nearly straight, and he jumps all the same
  const slow = [4, 8, 12, 16].flatMap(slope =>
    [2, 8, 16].map(kmh => {
      let most = 0,
        done = false;
      ski({ slope, v: kmh / 3.6, secs: 1.6 }, { seen: ({ s, t }) => ((done ||= t > 0.3 && s.hop()), (most = Math.max(most, s.air))) });
      return most;
    }),
  );
  say(Math.min(...slow) > 0.2, `and he always gets off the snow: ${f(Math.min(...slow))} s at the least of ${slow.length}`);
  say(
    Math.min(...flat) > 0.2 && Math.max(...flat) < 0.5,
    `on even snow it is a small one, at any speed: ${flat.map(f).join(', ')} s in the air`,
  );
  // from where he stands: he bends his legs, pushes, and stands again
  const at = {};
  ski(
    { slope: 12, v: 0, off: 90, stop: 0, secs: 3 },
    {
      seen: ({ s, t }) => {
        if (at.x === undefined && t > 0.5) ((at.held = s.held), s.hop(), (at.x = s.p.x), (at.z = s.p.z), (at.air = at.low = 0));
        if (at.x === undefined) return;
        at.air = Math.max(at.air, s.air);
        at.low = Math.min(at.low, s.flex);
        at.off = Math.hypot(s.p.x - at.x, s.p.z - at.z);
        at.stands = s.held;
      },
    },
  );
  say(
    at.held && at.stands && at.off < 0.05 && at.low < -0.1 && at.air > 0.2 && at.air < 0.6,
    `standing he bends ${f(-at.low)} m, is up for ${f(at.air)} s, and stands where he was (${at.held}, ${at.stands}, ${f(at.off)} m off)`,
  );
  for (const [what, shape, at] of [
    ['a bump', bump, 28],
    ['an edge', edge, 40],
  ]) {
    const l = [-3.5, 0, 4].map(o => up(shape, at + o));
    say(
      up(shape, 1e9) < 0.05 && l[0] > flat[2] * 2 && l[0] > l[1] && l[1] > l[2],
      `off ${what}, just before it, on it and past it: ${l.map(f).join(', ')} s. If he does not jump he stays on the snow`,
    );
  }
  MOUNTAIN.freestyle = false;
}
// ---- and what it does to a turn
{
  // the same turn begun in a hollow, on even snow and over a crest: how far he comes round in half a second, and how much of it goes sideways
  const turn = R => {
    const l = run({
        kmh: 45,
        slope: 20,
        shape: d => (d < 6 ? 0 : (d - 6) ** 2 / 2 / R),
        secs: 1.3,
        thumb: [
          [0, 0, 0],
          [0.6, 1, -0.2],
        ],
        snow: { rough: 0 },
      }),
      a = q => Math.atan2(q.v.x, -q.v.z) * D;
    return a(l.at(-1)) - a(l[Math.floor(0.6 * 120)]);
  };
  const [dip, even, crest] = [25, 1e6, -28].map(turn);
  say(
    dip > even * 1.1 && crest < even * 0.8,
    `the same turn takes him round ${dip.toFixed(0)}° in a hollow, ${even.toFixed(0)}° on even snow and ${crest.toFixed(0)}° over a crest`,
  );
}
console.log(failed ? `\n${failed} rules broken` : '\nall hold');
process.exit(failed ? 1 : 0);
