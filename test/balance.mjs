// His balance by itself, with no hill, no skis and no browser: node test/balance.mjs
// The sums can be done on paper for a few simple cases, so those are checked against the answer. The rest is what must be true of anyone who keeps his balance
import { Balance, BALANCE } from '../game/balance.js';

let failed = 0;
const say = (good, text) => {
    if (!good) failed++;
    console.log((good ? 'ok   ' : 'FAIL ') + text);
  },
  f2 = v => v.toFixed(2),
  list = l => l.map(f2).join(', '),
  up = l => l.every((v, i) => !i || v > l[i - 1]),
  FIRM = { high: 0.9, load: 9.81, grip: [Infinity, 9] };
// pushes: a list of [seconds, forward, to his right], m/s. on: how he stands, or what gives that at a time
const run = (pushes, { on = FIRM, secs = 6, hz = 120, seen } = {}) => {
  const b = new Balance(),
    l = pushes.map(p => [...p]).sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < secs * hz; i++) {
    while (l.length && l[0][0] <= i / hz + 1e-9) b.push(l[0][1], l.shift()[2], 'a push');
    b.step(1 / hz, typeof on === 'function' ? on(i / hz) : on);
    seen?.(i / hz, b);
    if (b.down) return { fell: true, t: i / hz, b };
  }
  return { fell: false, t: secs, b };
};
// the hardest push he can take that way, m/s
const most = (fore, side, o, more = () => []) => {
  let [a, b] = [0, 8];
  for (let i = 0; i < 22; i++) {
    const m = (a + b) / 2;
    run([[0, fore * m, side * m], ...more(m)], o).fell ? (b = m) : (a = m);
  }
  return a;
};

{
  const { b } = run([], { secs: 60 });
  say(!b.down && b.out === 0, 'nothing pushes him, and he stands');
}
{
  // on paper: until he feels it he goes over like a stick on its end, by e^(t w), w = sqrt(load / high). He is lost once the point he is making for, x + v / w, is further than he can put his weight
  const quick = BALANCE.reacts;
  BALANCE.reacts = 1e-6;
  const w = Math.sqrt(FIRM.load / FIRM.high),
    got = [most(1, 0, { hz: 2000, secs: 4 }), most(0, 1, { hz: 2000, secs: 4 })],
    paper = [BALANCE.fore * w, BALANCE.side * w];
  BALANCE.reacts = quick;
  say(
    got.every((v, i) => Math.abs(v / paper[i] - 1) < 0.02),
    `if he felt it at once he could take ${list(got)} m/s forward and sideways. On paper it is ${list(paper)}`,
  );
  const real = [most(1, 0), most(0, 1)];
  say(
    real.every((v, i) => v < got[i] * 0.95 && v > got[i] * 0.5),
    `as slow as he feels it, he can take ${list(real)}`,
  );
}
{
  const l = [0, 30, 60, 90].map(a => most(Math.cos(a / 57.3), Math.sin(a / 57.3)));
  say(up(l.map(v => -v)), `the more it comes from the side, the less of it he can take: ${list(l)} m/s`);
}
say(
  [0, 0.7, 2.1, 4].every(a => Math.abs(most(Math.cos(a), Math.sin(a)) - most(Math.cos(a), -Math.sin(a))) < 1e-3),
  'left and right are the same',
);
{
  const m = most(0, 1),
    back = k => {
      let last = 0;
      run([[0, 0, m * k]], { seen: (t, b) => b.out > 0.1 && (last = t) });
      return last;
    },
    l = [0.3, 0.6, 0.9, 0.99].map(back);
  say(l[0] > 0.2 && l[1] < 1.6 && up(l), `he gets it back: after 30, 60, 90 and 99% of what he can take it is ${list(l)} s`);
}
{
  const m = most(0, 1),
    two = gap => most(0, 1, {}, v => [[gap, 0, v]]) / m,
    l = [0.05, 0.3, 0.6, 1, 2, 3].map(two);
  say(
    l[0] < 0.65 && l.at(-1) > 0.97 && up(l.slice(1)),
    `two alike, one after the other: 0.05 to 3 s apart he can take ${list(l)} of what he can of one`,
  );
  const against = most(0, 1, {}, v => [[0.15, 0, -v]]) / m;
  say(against > 1.2, `the second the other way, he can take ${f2(against)} of it: it puts him back`);
}
{
  const m = most(0, 1),
    many = gap => most(0, 1, { secs: 12 }, v => Array.from({ length: 30 }, (_, i) => [(i + 1) * gap, 0, v])) / m,
    l = [0.15, 0.3, 0.6, 1.2, 2.4].map(many);
  say(
    l[0] < 0.4 && up(l),
    `small ones add up, the more the quicker they come: every 0.15 to 2.4 s he can take ${list(l)} of what he can of one`,
  );
}
{
  const l = [0, 0.2, 0.5, 1].map(secs => most(0, 1, { on: t => ({ ...FIRM, load: t < secs ? 0 : FIRM.load }) }));
  say(
    l[1] < l[0] * 0.95 && l[2] < l[0] * 0.9 && l[3] < l[0] * 0.95,
    `off the snow he can do little about it: up for 0, 0.2, 0.5 and 1 s after it, he can take ${list(l)} m/s`,
  );
  const b = new Balance();
  b.push(0, 0.2, '');
  for (let i = 0; i < 100; i++) b.step(0.01, { ...FIRM, load: 0 });
  say(
    b.at[1] > 0.02 && b.at[1] < 0.12 && b.v[1] < 0.2,
    'he goes on over, no faster than he did, and slowly brings his skis back under him',
  );
}
{
  // a push that goes on, m/s2: he can lean on it as far as he can put his weight, w2 * side on paper. Lower, that is more. Against a sudden knock it is no help, as a short stick goes over sooner than a long one
  const steady = on => {
      let [a, b] = [0, 20];
      for (let i = 0; i < 20; i++) {
        const m = (a + b) / 2,
          q = new Balance();
        for (let k = 0; k < 720 && !q.down; k++) {
          q.push(0, (m * Math.min(1, k / 120)) / 120, '');
          q.step(1 / 120, on);
        }
        q.down ? (b = m) : (a = m);
      }
      return a;
    },
    high = [1.05, 0.95, 0.85, 0.7],
    l = high.map(h => steady({ ...FIRM, high: h })),
    paper = high.map(h => (BALANCE.side * 9.81) / h);
  say(
    up(l) && l.every((v, i) => v < paper[i] * 1.02 && v > paper[i] * 0.3),
    `the lower he is, the harder he can lean on a push that goes on: ${list(l)} m/s2, and on paper at most ${list(paper)}`,
  );
  const sudden = high.map(h => most(0, 1, { on: { ...FIRM, high: h } }));
  say(Math.max(...sudden) / Math.min(...sudden) < 1.1, `against a knock it makes no odds: ${list(sudden)} m/s`);
  const slopes = [0, 30, 45, 60, 75].map(a => ({ ...FIRM, load: 9.81 * Math.cos(a / 57.3) })),
    k = slopes.map(steady),
    j = slopes.map(on => most(0, 1, { on }));
  say(
    up(k.map(v => -v)) && up(j.map(v => -v)),
    `the steeper, the less of his weight is on his skis to do it with: at 0 to 75° ${list(k)} m/s2, and a knock of ${list(j)} m/s`,
  );
  const h = [9, 4, 2, 1, 0.3].map(side => most(0, 1, { on: { ...FIRM, grip: [Infinity, side] } }));
  say(h[0] > h[3] && h[3] > h[4], `the less his edges have left to hold with, the less he can take: ${list(h)} m/s`);
}
{
  const land = lean => {
    const b = new Balance();
    b.at[1] = lean;
    for (let i = 0; i < 600 && !b.down; i++) b.step(1 / 120, i < 24 ? { ...FIRM, load: 34 } : FIRM); // for a fifth of a second his legs push as hard as they can
    return b.down;
  };
  say(!land(0) && !land(0.05) && land(0.4), 'coming down over his skis he stays up, and leaning well out from them he does not');
}
{
  const l = [30, 60, 120, 240].map(hz => most(0.4, 0.8, { hz }));
  say(Math.max(...l) / Math.min(...l) < 1.06, `the same on a slow phone: at 30, 60, 120 and 240 a second he can take ${list(l)} m/s`);
}
{
  // a push that goes on for 0.3 s: how far out it takes him
  const l = [30, 60, 120, 240, 960].map(hz => {
    const b = new Balance();
    let out = 0;
    for (let i = 0; i < 2 * hz; i++) {
      if (i < 0.3 * hz - 1e-6) b.shove(0.5, 1.5, 'snow', 1 / hz);
      b.step(1 / hz, FIRM);
      out = Math.max(out, b.out);
    }
    return out;
  });
  say(l[4] > 0.4 && l.slice(1).every(v => Math.abs(v / l[4] - 1) < 0.01) && Math.abs(l[0] / l[4] - 1) < 0.03, `and so is a push that goes on: it takes him out to ${list(l)} of what he can save, the last at 960 a second`);
}
{
  const m = most(0, 1);
  let lost = 0;
  const r = run([[0, 0, m * 1.05]], { seen: (t, b) => (lost ||= b.out > 1 ? t : 0) });
  say(
    r.fell && r.t - lost > 0.25 && r.t < 2.5,
    `one just too hard: he is past saving after ${f2(lost)} s, and down after ${f2(r.t)}. It can be seen coming`,
  );
  const a = run([[0, 0, m * 0.98]]),
    b = new Balance();
  say(!a.fell && a.b.out < 0.05, 'just less, and he is over his skis again');
  b.push(0, 0.3, '');
  b.turn(Math.PI / 2);
  say(Math.abs(Math.abs(b.v[0]) - 0.3) < 1e-9 && Math.abs(b.v[1]) < 1e-9, 'his skis turn under him and his weight goes on the way it went');
  say(run([[0, 0, m * 2]]).b.why === 'a push', 'it is known what did it');
}
{
  // whatever knocked him, and however hard: eased back to what he can save, he saves it
  const fell = [];
  for (const hard of [0.5, 2, 6, 15])
    for (const [f, s] of [
      [1, 0],
      [-1, 0.3],
      [0, 1],
    ]) {
      const b = new Balance();
      b.push(f * hard, s * hard, 'land');
      b.ease(0.8);
      for (let i = 0; i < 600 && !b.down; i++) b.step(1 / 120, FIRM);
      if (b.down || b.out > 0.05) fell.push(`${hard}: ${f}, ${s}`);
    }
  say(!fell.length, `eased to 0.8 after a knock of any size, he stands ${fell.join('; ')}`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall hold');
process.exit(failed ? 1 : 0);
