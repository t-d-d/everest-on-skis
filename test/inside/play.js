// Hops, tricks and surprises are only for a mountain to play on (freestyle in its mountain.js). If it has lips, whether he can ski the line flat out, with big jumps and few falls. Anywhere else, that there are none of them
import { go } from './helpers.js';
export default async function (g) {
  const { MOUNTAIN } = await import(new URL('/game/day.js', location.href).href),
    { bring, now } = await import(new URL('/game/surprise.js', location.href).href),
    s = g.skier,
    end = g.PLACES.at(-1).d,
    out = [],
    ok = (what, good, more = '') => out.push(`${good ? 'ok  ' : 'FAILED '} ${what} ${more}`),
    step = () => {
      g.busy = false;
      g.sim(1 / 60);
    },
    shown = id => getComputedStyle(document.getElementById(id)).display !== 'none';
  g.tilt.step = () => {};
  g.scale = 0.1;
  g.resize();
  g.radio.on = false;
  document.body.classList.add('touch');
  go(end * 0.4, false, 1, 0);
  g.K.arrowup = 1;
  for (let i = 0; i < 60; i++) step();
  if (!MOUNTAIN.freestyle) {
    ok('no Hop button', !shown('bhop'));
    ok(
      'no word of it in the help',
      [...document.querySelectorAll('.tr')].every(e => getComputedStyle(e).display === 'none'),
    );
    ok('he will not hop', !s.hop());
    s.v.addScaledVector(s.n, 7);
    s.air = 0.001;
    dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    let on = false;
    bring('umbrella');
    for (let i = 0; i < 60; i++) {
      step();
      on ||= s.trick.on || !!s.taken || !!now().umbrella;
    }
    bring('');
    ok('no trick and no surprise in the air', !on);
    return out.join('\n');
  }
  ok('a Hop button', shown('bhop'));
  if (!MOUNTAIN.lips) return out.join('\n');
  // down the line from each start, quick but with his speed in check: how often he leaves the snow by himself, and how it ends. Three times over, each with other luck and from a little further on, for how often he jumps and falls is a matter of luck in a single one
  const house = (x, z) =>
    s.rocks.near({ x, y: s.p.y, z }, 2).some(b => b.name === 'You hit a building' && Math.hypot(b.x - x, b.z - z) < b.r + 1.5);
  let jumps = 0,
    big = 0,
    falls = 0,
    strays = 0,
    fell = 0, // metres lost in height
    calm = 0, // metres skied where he should not fall: not from a black start
    skied = 0,
    t = 0,
    longest = 0;
  const starts = g.PLACES.slice(0, -1).filter(p => !p.foot);
  for (const { d, grade, round } of [1, 2, 3].flatMap(round => starts.map(q => ({ ...q, round })))) {
    const from = d + (round - 1) * 0.4;
    g.setOff(round * 100 + starts.findIndex(q => q.d === d));
    s.afresh();
    go(from + 1, false, 1, 0);
    let at = from,
      stuck = 0,
      air = 0;
    for (let i = 0, last = 0, was = at; i - last < 60 * 90 && at < end - 30; i++) {
      if (at > was + 20) [was, last] = [at, i]; // as long as it takes, unless he gets nowhere for 90 s: he may have to climb back to the line
      if (s.fall || s.lost) {
        if (grade !== 'black') falls++;
        go((at = Math.min(end - 30, at + 25)), false, 1, 0);
        air = 0;
      }
      // run off the line to where he can not climb back from: back to a safe spot, as anyone would
      if (i - last > 60 * 25 && Math.hypot(...g.along(at).map((q, k) => q - (k ? s.p.z : s.p.x))) > 12) {
        strays++;
        go((at = Math.min(end - 30, at + 25)), false, 1, 0);
        [last, air] = [i, 0];
      }
      if (i % 6 === 0) {
        let m = 1e9,
          b = at;
        for (let q = Math.max(0, at - 60); q < Math.min(end, at + 90); q += 4) {
          const [x, z] = g.along(q),
            l = Math.hypot(x - s.p.x, z - s.p.z);
          if (l < m) [m, b] = [l, q];
        }
        at = Math.max(at, b);
      }
      stuck = stuck > 2 ? (stuck > 4.5 ? 0 : stuck + 1 / 60) : s.speed < 0.3 && s.slope > 30 ? stuck + 1 / 60 : 0;
      const far = g.along(Math.min(end, at + 12 + s.speed * 1.3)),
        // a house in the way: he keeps to the line, and does not cut the corner
        shut = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].some(k => house(s.p.x + (far[0] - s.p.x) * k, s.p.z + (far[1] - s.p.z) * k)),
        [x, z] = shut ? g.along(at + 8) : far,
        low = stuck > 2, // below the line on a slope too steep to climb back up: he goes on down for a little, as in down.js
        a = (low ? Math.atan2(s.n.x, -s.n.z) : Math.atan2(x - s.p.x, -(z - s.p.z))) - s.yaw,
        e = Math.atan2(Math.sin(a), Math.cos(a));
      const quick = s.slope > 26 ? 11 : 19;
      g.K.arrowdown = +(s.speed > quick);
      g.K.arrowup = +(s.speed < quick - 2 && (s.slope < 26 || s.speed < 1.5)); // forward he carves, and on a steep slope that is too wide and too fast
      g.K.arrowleft = +(e < -0.1);
      g.K.arrowright = +(e > 0.1);
      step();
      t += 1 / 60;
      if (s.air) air += 1 / 60;
      else {
        if (air > 0.45) jumps++;
        if (air > 1.1) big++;
        longest = Math.max(longest, air);
        air = 0;
      }
    }
    ok(`${round}: from ${Math.round(from)} m he gets to the end`, at >= end - 40, `${Math.round(at)} of ${Math.round(end)} m`);
    skied += at - from;
    fell += g.height(...g.along(from), 1) - g.height(...g.along(at), 1);
    if (grade !== 'black') calm += at - from;
  }
  for (const k in g.K) g.K[k] = 0;
  const each = n => ((n / skied) * 1000).toFixed(1);
  ok(
    'jumps',
    jumps / fell > 0.012 && (big / fell > 0.002 || longest > 1), // the steeper it is, the more of them there can be
    `${((jumps / fell) * 100).toFixed(1)} for every 100 m down, ${each(jumps)} a km, ${each(big)} of them over 1.1 s, the longest ${longest.toFixed(1)} s`,
  );
  ok(
    'strays',
    strays / skied < 0.0004,
    `${strays} times in ${(skied / 1000).toFixed(0)} km he runs so far off the line that he goes back to a safe spot`,
  );
  ok('falls', falls / calm < 0.0012, `${((falls / calm) * 1000).toFixed(1)} a km, at ${((skied / t) * 3.6).toFixed(0)} km/h`);
  return out.join('\n');
}
