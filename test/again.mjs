// The same luck and the same steering give the same run, to the last digit. Everything that takes, part by part and without a browser, in seconds: the dice, the clock of the steps, the drawing between two of them, and the skier himself, with his real body and real falls, on a plain made-up hill.
// That the game puts these parts together rightly is checked by test/inside/again.js, and that nothing in a step looks at what it may not, by rules.mjs
import { readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const HILL = new URL('./hill.mjs', import.meta.url).href,
  THREE_JS = process.env.THREE_JS && pathToFileURL(process.env.THREE_JS).href;
registerHooks({
  resolve(what, from, next) {
    if (what === 'three' && THREE_JS) return { url: THREE_JS, shortCircuit: true };
    if (/^\.\/(core|water|walls|lifts|rockshade)\.js$/.test(what) && /\/game\/[a-z]+\.js$/.test(from.parentURL ?? ''))
      return { url: HILL, shortCircuit: true };
    return next(what, from);
  },
});
// his clothes are painted on a canvas, and nobody looks at them here
const paint = new Proxy(() => paint, {
  get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 << 20) : paint),
  set: () => true,
  apply: () => paint,
});
globalThis.document = { documentElement: { dataset: {} }, createElement: () => ({ getContext: () => paint }) };

const THREE = await import('three'),
  { Skier } = await import('../game/skier.js'),
  { dice, deal, range } = await import('../game/chance.js'),
  { Steps, TICK, SLOW } = await import('../game/steps.js'),
  { remember, blend, unblend, blended } = await import('../game/between.js'),
  { lay, floor } = await import(HILL);
let bad = 0;
const ok = (what, good, more = '') => {
  if (!good) bad++;
  console.log(`${good ? 'ok  ' : 'FAILED '} ${what}${more && ': ' + more}`);
};
const rolls = (d, n = 50) => Array.from({ length: n }, d).join();

// ---- the dice
{
  const a = dice('a'),
    b = dice('b');
  deal(7);
  const first = rolls(a);
  deal(7);
  ok('the same seed, the same dice', rolls(a) === first);
  deal(7);
  rolls(b, 1000);
  dice('one more that nobody had asked for');
  ok('what others roll in between changes nothing', rolls(a) === first);
  ok('two that ask for the same name share them', (deal(7), dice('a')() + ',' + a()) === first.split(',').slice(0, 2).join());
  deal(7);
  ok('another name has others', rolls(b) !== first);
  deal(8);
  ok('another seed has others', rolls(a) !== first);
  const later = dice('asked for after the deal');
  const l = rolls(later);
  deal(8);
  ok('it does not matter when they were first asked for', rolls(later) === l);
  deal();
  const free = rolls(a);
  deal();
  ok('with no seed each run is another', rolls(a) !== free);
  deal(3);
  const n = 1e5,
    box = Array(10).fill(0);
  for (let i = 0; i < n; i++) box[Math.floor(a() * 10)]++;
  ok(
    'every number comes as often as any other',
    box.every(q => Math.abs(q - n / 10) < 400),
    box.join(' '),
  );
  ok(
    'from one number to another',
    Array.from({ length: 1000 }, () => range(a)(2, 5)).every(q => q >= 2 && q < 5),
  );
}

// ---- the clock of the steps
{
  const cut = (secs, frame) => {
    const s = new Steps();
    let n = 0,
      seen = 0,
      odd = 0;
    for (let t = 0, i = 0; t < secs - 1e-9; i++) {
      const dt = Math.min(frame(i), secs - t);
      seen += s.advance(dt, () => n++);
      t += dt;
      if (!(s.part >= 0 && s.part <= 1) || Math.abs(seen - (n + s.part) * TICK) > 1e-9) odd++;
    }
    return { n, odd };
  };
  const all = [30, 60, 90, 120, 144, 240, 1000]
    .map(f => cut(10, () => 1 / f))
    .concat(cut(10, i => [0.004, 0.0333, 0.0167, 0.05, 0.0083, 0.021][i % 6]));
  ok(
    'ten seconds are 1,200 steps, however they are cut up',
    all.every(q => Math.abs(q.n - 1200) <= 1),
    all.map(q => q.n).join(' '),
  );
  ok(
    'what is seen to go by is what has gone by',
    all.every(q => !q.odd),
  );
  const s = new Steps();
  s.advance(0.05, () => {});
  ok('the longest picture there is takes 6', s.n === 6, `${s.n}`);
  s.reset();
  let slow = 0;
  for (let i = 0; i < 600; i++)
    s.advance(
      1 / 60,
      t => (slow += t > TICK * 1.5),
      () => true,
    );
  ok('in slow motion fewer come, each as long as ever', Math.abs(slow - 1200 * SLOW) <= 1, `${slow} in 10 s`);
  s.reset();
  let n = 0;
  s.advance(
    0.05,
    () => n++,
    undefined,
    () => n < 2,
  );
  ok('it stops at once when the run does', n === 2);
}

// ---- himself
// every plain number and yes or no he has, and those of all that belongs to him. Not whether he is seen through his goggles, how often he was put somewhere, or how he holds his poles in a turn: where a point goes in is set as he is drawn, and his skis know nothing of it
const plain = (o, at = '') =>
  Object.entries(o).flatMap(([k, v]) => (k !== 'eyes' && k !== 'puts' && ['number', 'boolean'].includes(typeof v) ? [[at + k, v]] : []));
const him = s => {
  const l = plain(s);
  for (const k of ['oar', 'moved', 'balance', 'support', 'trick']) l.push(...plain(s[k], k + '.'));
  for (const k of ['p', 'v', 'n']) l.push(...plain(s[k], k + '.'));
  l.push(...plain(s.balance.at, 'at.'));
  s.rag?.P.forEach(({ p, v }, i) => l.push(...plain(p, `limb ${i} `), ...plain(v, `limb ${i} v`)));
  s.rag?.gear.forEach(({ free }, i) => free && l.push(...plain(free.p, `gear ${i} `)));
  return Object.fromEntries(l);
};
const differ = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? {},
      y = b[i] ?? {},
      off = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => !Object.is(x[k], y[k]));
    if (off.length)
      return `after ${(i * 20 * TICK).toFixed(2)} s: ${off
        .slice(0, 5)
        .map(k => `${k} ${x[k]} ${y[k]}`)
        .join(', ')}`;
  }
  return '';
};
const rocks = { near: () => [], update() {} },
  fresh = () => Object.assign(new Skier(new THREE.Scene()), { rocks });
const KINDS = {
  firm: { slope: 32, rough: 1 },
  stones: { slope: 34, rough: 1, rock: 0.4 },
  ice: { slope: 25, slick: 0.8 },
  crust: { slope: 30, crust: 1, soft: 0.35 },
  powder: { slope: 34, soft: 0.6, rough: 0.5 },
};
// what the player does at each step
const hands = i => {
  const t = i * TICK,
    way = t % 2.4;
  return {
    steer: way < 0.7 ? -1 : way > 1.2 && way < 1.9 ? 1 : 0,
    fore: way > 1.9 ? 1 : t % 5 > 4.5 ? -0.6 : 0,
    go: way > 1.9,
    back: t % 5 > 4.5 ? 0.6 : 0,
    stop: false,
    flick: null,
    hold: false,
  };
};
// pictures: seconds between two, by number, or none at all. eyes: seen through his goggles. gaze: where the player looks
// falls: when he has a bad fall, s. On ice sooner, before he slides over by himself
function ride(s, { snow, seed = 5, secs = 9, falls = snow === 'ice' ? 4 : 6, frame, eyes = false, gaze = [0, 0] }) {
  lay(KINDS[snow]);
  s.afresh();
  s.place(0, 0, 0.4);
  deal(seed);
  s.eyes = eyes;
  s.gaze = gaze;
  const l = [],
    clock = new Steps();
  let i = 0;
  const step = () => {
    remember(s);
    if (i % 20 === 0) l.push(him(s));
    if (i === Math.round(falls / TICK) && !s.fall) s.crash('You hit a rock', true);
    if (i === 300) s.hop();
    if (s.rag && s.lost) s.ragStep(TICK);
    else s.step(TICK, hands(i));
    s.fx.length = 0;
    i++;
  };
  const last = Math.round(secs / TICK);
  if (!frame) while (i < last) step();
  else
    for (let n = 0; i < last; n++) {
      clock.advance(frame(n), () => i < last && step());
      blend(s, clock.part);
      s.pose(false);
      unblend(s);
    }
  l.push(him(s));
  return l;
}
const used = fresh();
for (const snow in KINDS) {
  const base = ride(fresh(), { snow }),
    top = Math.max(...base.map(q => q.speed)) * 3.6,
    fell = base.some(q => 'limb 4 x' in q),
    say = `${snow}, up to ${top.toFixed(0)} km/h and a fall`;
  ok(
    `${say}: every number is one`,
    top > 10 && fell && base.every(q => Object.values(q).every(v => typeof v === 'boolean' || Number.isFinite(v))),
  );
  for (const [what, s, o] of [
    ['once more', fresh(), {}],
    ['by one who has skied and fallen before', used, {}],
    ['drawn 30 times a second', used, { frame: () => 1 / 30 }],
    ['144 times, through his goggles, looking round', used, { frame: () => 1 / 144, eyes: true, gaze: [2, -0.5] }],
    ['unevenly', used, { frame: n => [0.004, 0.0333, 0.0167, 0.05, 0.0083][n % 5] }],
  ]) {
    const d = differ(base, ride(s, { snow, ...o }));
    ok(`  the same ${what}`, !d, d);
  }
}
ok('with other luck he skis the stones another way', !!differ(ride(used, { snow: 'stones' }), ride(used, { snow: 'stones', seed: 6 })));
{
  // a fall can begin at any moment, also with a pole in the snow
  let n = 0;
  const l = [];
  for (let falls = 1.5; falls < 6; falls += 0.31, n++) {
    const o = { snow: 'firm', falls, secs: falls + 1 },
      d = differ(ride(used, o), ride(used, { ...o, frame: () => 1 / 50, eyes: true }));
    if (d) l.push(d);
  }
  ok(`a fall begun at ${n} moments goes the same, drawn or not`, !l.length, l[0]);
}

// ---- drawn between two steps
{
  const s = used,
    start = () => (lay(KINDS.firm), s.afresh(), s.place(0, 0, 0), deal(1));
  start();
  for (let i = 0; i < 200; i++) (remember(s), s.step(TICK, hands(i)));
  ok(
    'all he is blended from is there, and a number',
    blended(s).every(([, v]) => Number.isFinite(v)),
    blended(s)
      .filter(([, v]) => !Number.isFinite(v))
      .map(([k]) => k)
      .join(' '),
  );
  const z0 = s.p.z,
    own = him(s);
  remember(s);
  s.step(TICK, hands(200));
  const z1 = s.p.z,
    next = him(s),
    at = k => (blend(s, k), s.p.z);
  ok(
    'a quarter of the way he is a quarter of the way',
    Math.abs(at(0.25) - (z0 + (z1 - z0) * 0.25)) < 1e-9 && at(0) === z0 && at(1) === z1,
  );
  blend(s, 0.4);
  unblend(s);
  ok('and then he has his own numbers back', !differ([next], [him(s)]) && !!differ([own], [next]));
  blend(s, 0.5);
  s.fold = 0.123;
  unblend(s);
  ok('what drawing him changed for good stays', s.fold === 0.123);
  s.yaw = Math.PI - 0.01;
  remember(s);
  s.yaw = -Math.PI + 0.01;
  blend(s, 0.5);
  ok('round the short way', Math.abs(Math.abs(s.yaw) - Math.PI) < 1e-9, s.yaw.toFixed(3));
  unblend(s);
  remember(s);
  s.place(30, -40, 1);
  blend(s, 0.5);
  ok('put somewhere else he is there at once', s.p.x === 30 && s.yaw !== 0.5);
  unblend(s);
  start();
  remember(s);
  s.crash('You hit a rock', true);
  const limb = s.rag.P[4].p.x;
  blend(s, 0.5);
  ok('and so he is when a fall begins', s.rag.P[4].p.x === limb);
  unblend(s);
  s.endFall();
}
// ---- the rule in steps.mjs itself: slips put into the files on purpose, each of which it has to see
{
  const { steps, readFrom } = await import('./steps.mjs'),
    dir = new URL('../game', import.meta.url).pathname,
    read = readFrom(dir),
    names = readdirSync(dir)
      .filter(f => f.endsWith('.js'))
      .map(f => f.slice(0, -3)),
    slip = (f, from, to) => steps(names, n => (n === f ? read(n).replace(from, () => to) : read(n))),
    was = steps(names, read);
  ok('nothing in a step looks at what it may not', !was.length, was.join('; '));
  const missed = [
    ['the clock on the wall, in the skier', 'skier', '  ride(dt, inp) {', '  ride(dt, inp) {\n    this.now = performance.now();'],
    ['the camera, two calls down from the step', 'people', '  stride(p) {', '  stride(p) {\n    p.near = G.cam;'],
    ['how far away the camera last was', 'people', '      const y = (p.y =', '      if (p.dc > 1600) continue;\n      const y = (p.y ='],
    [
      'the camera, in the rocks he falls on',
      'ragdoll',
      "from './rockshade.js';",
      "from './rockshade.js';\nimport { cam } from './render.js';",
    ],
    [
      'what is drawn, in the steering',
      'input',
      'export function readInput(dt = 0) {',
      'export function readInput(dt = 0) {\n  dt += G.behind;',
    ],
    ['dice of nobody, in the loose snow', 'sluff', 'export function sluffStep(dt) {', 'export function sluffStep(dt) {\n  Math.random();'],
    ["the skier's dice, for a flake of snow", 'snowfall', "dice('snow')", "dice('run')"],
    ['something new in the step that nobody has thought about', 'run', 'function step() {', 'function step() {\n  snap();'],
    ['a step that is not there any more', 'signs', 'function signStep', 'function signs'],
  ].filter(([, f, from, to]) => !read(f).includes(from) || !slip(f, from, to).length);
  ok('and the rule sees 9 slips made on purpose', !missed.length, missed.map(q => q[0]).join('; '));
}
console.log(bad ? `${bad} failed` : 'all the same');
process.exit(bad ? 1 : 0);
