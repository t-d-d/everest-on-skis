// Tricks: what a flick does, what is a clean landing, the score, and that neither a trick nor a bad landing costs him anything. They need a real drop: the hop is small, and gives no time for one
import { go } from './helpers.js';
import { cam } from '/game/render.js';

export default async function (g) {
  const s = g.skier,
    AT = 1870, // how far down the line: open and fairly steep
    V = s.p.constructor,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text),
    key = (type, k) => dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true })),
    clear = () => {
      for (const q in g.K) g.K[q] = 0;
    },
    text = () => document.getElementById('trick').innerText.replace(/\s+/g, ' ').trim();
  g.tilt.step = () => {};
  const setOff = (d, c, n = 50) => {
    clear();
    go(d, false, c, 0);
    s.trick.reset();
    g.scale = 0.1;
    g.resize();
    key('keydown', 'ArrowUp');
    for (let i = 0; i < n; i++) g.sim(1 / 60);
  };
  // off a drop that throws him up at so many m/s, or with 0 only a hop; then these keys at these times, until he has been down for a while
  const jump = (keys, up = 7, there = false) => {
    if (!there) {
      const { total, combo } = s.trick,
        c = g.cam; // each from the same place, as the snow is not the same all the way
      setOff(AT, c, 40);
      Object.assign(s.trick, { total, combo });
    }
    const v0 = s.speed;
    key('keydown', 'b');
    if (up) s.v.addScaledVector(s.n, up - s.v.dot(s.n));
    let t = 0,
      high = 0,
      over = 0,
      low = 9;
    const L = keys.map(q => [...q]);
    for (let i = 0; i < 60 * 6; i++) {
      for (const q of L) if (q[0] !== null && t >= q[0]) (key(q[2] || 'keydown', q[1]), (q[0] = null));
      g.sim(1 / 60);
      if (s.air) {
        t += 1 / 60;
        s.pose(false);
        high = Math.max(high, s.p.y - g.height(s.p.x, s.p.z, 1));
        over = Math.max(over, -new V(0, 1, 0).transformDirection(s.g.matrixWorld).dot(s.n));
        low = Math.min(low, cam.position.distanceTo(s.p));
      } else if (t) break;
    }
    const news = text();
    for (const q of ['ArrowDown', 'ArrowLeft', 'ArrowRight']) key('keyup', q);
    for (let i = 0; i < 50; i++) g.sim(1 / 60);
    return { t, high, over, news, v0, v: s.speed, fall: !!s.fall, low };
  };
  setOff(AT, 1);
  let r = jump([], 0);
  say(
    r.t > 0.12 && r.t < 0.65 && r.high > 0.04 && r.high < 0.4 && !r.fall && !s.trick.total,
    `a hop is small: ${r.t.toFixed(2)} s in the air, ${r.high.toFixed(2)} m up`,
  );
  for (const k of ['ArrowDown', 'ArrowRight']) {
    r = jump(
      [
        [0.02, k],
        [0.2, k, 'keyup'],
      ],
      0,
    );
    say(!r.news && r.over < 0.2 && !s.trick.total, `${k} in a hop: no trick, and nothing said (${r.news})`);
  }
  // the keys that steer do nothing but steer, however big the drop
  for (const k of ['ArrowDown', 'ArrowRight']) {
    r = jump([
      [0, 'b', 'keyup'],
      [0.05, k],
      [0.3, k, 'keyup'],
      [0.4, k],
      [0.5, k, 'keyup'],
    ]);
    say(!r.news && r.over < 0.4 && !s.trick.total, `${k} without B, off a drop: no trick (${r.news})`);
  }
  r = jump([]);
  const drop = r.t;
  say(drop > 1.2 && drop < 2.2, `the drop used here: ${drop.toFixed(2)} s in the air`);
  r = jump([
    [0.05, 'ArrowDown'],
    [0.3, 'ArrowDown', 'keyup'],
  ]);
  say(/^Backflip \+500$/.test(r.news) && r.over > 0.95 && !r.fall, `down: ${r.news}, upside down on the way`);
  say(r.v > r.v0 * 0.97, `and it costs no speed: ${r.v0.toFixed(1)} before, ${r.v.toFixed(1)} after`);
  r = jump([
    [0.05, 'ArrowRight'],
    [0.2, 'ArrowRight', 'keyup'],
  ]);
  say(/^180 \+100 ×2$/.test(r.news) && s.trick.rear, `right: ${r.news}, and he skis on backwards`);
  r = jump([
    [0.05, 'ArrowLeft'],
    [0.9, 'ArrowLeft', 'keyup'],
  ]);
  say(/^360 \+300 ×3$/.test(r.news), `left, held: ${r.news}`);
  say(
    s.trick.total === 500 + 200 + 900 && document.getElementById('score').textContent === '1,600 ×3',
    'the score: ' + document.getElementById('score').textContent,
  );
  // too late to finish it: a flip takes 1.1 s, he tries it with 0.935 s or more left, and is round from 0.97 s
  const [total, combo] = [s.trick.total, s.trick.combo];
  setOff(AT, 1);
  s.trick.total = total;
  s.trick.combo = combo;
  r = jump([[drop - 0.955, 'ArrowDown']]);
  say(
    r.news === 'Failed' && !r.fall && r.v > r.v0 * 0.97 && s.trick.combo === 0 && s.trick.total === 1600 && !s.trick.flip,
    `too late: ${r.news}, no fall, ${r.v0.toFixed(1)} before and ${r.v.toFixed(1)} after, the score stays and the run of them is gone`,
  );
  // big air, on the same mountain
  setOff(AT, 0);
  r = jump(
    [
      [0.05, 'ArrowDown'],
      [0.1, 'ArrowRight'],
      [0.3, 'ArrowRight', 'keyup'],
      [0.3, 'ArrowDown', 'keyup'],
    ],
    8,
  );
  say(/^Cork \+900$/.test(r.news), `down and right: ${r.news}`);
  say(r.low > 2, `the head cam stays ${r.low.toFixed(1)} m clear of him`);
  r = jump(
    [
      [0.05, 'ArrowUp', 'keyup'],
      [0.06, 'ArrowUp'],
      [1.3, 'ArrowUp', 'keyup'],
    ],
    12,
  );
  say(/front flip/.test(r.news), `up again, held: ${r.news}`);
  // steering in the air is not a trick when there is no time for one
  key('keydown', 'ArrowUp');
  say(!s.trick.flick(1, 0, 0.1) && !s.trick.on, 'no time, no trick');
  // standing: he hops on the spot and stands again
  clear();
  go(1300, false, 3, 0, Math.PI / 2);
  for (let i = 0; i < 150; i++) g.sim(1 / 60); // until he has done with the last one
  let was = false;
  for (let d = 1300; d < 2000 && !was; d += 40) {
    // where his skis hold
    go(d, false, 3, 0, Math.PI / 2);
    s.held = true;
    s.speed = 0;
    s.v.set(0, 0, 0);
    for (let i = 0; i < 30; i++) g.sim(1 / 60);
    was = s.held;
  }
  s.trick.reset();
  const at = s.p.clone();
  r = jump(
    [
      [0.05, 'ArrowRight'],
      [0.3, 'ArrowRight', 'keyup'],
    ],
    0,
    true,
  );
  say(
    s.held && Math.hypot(s.p.x - at.x, s.p.z - at.z) < 0.05 && r.t > 0.25 && r.t < 0.65 && !s.trick.total && !s.trick.on,
    `standing: ${r.t.toFixed(2)} s up, no trick, and stands where he was (${s.held}, ${Math.hypot(s.p.x - at.x, s.p.z - at.z).toFixed(2)} m off, ${s.slope.toFixed(0)} degrees, now ${s.speed.toFixed(1)} m/s, was ${was})`,
  );
  // a fall ends the run
  s.trick.combo = 4;
  s.crash('You fell', true);
  say(s.trick.combo === 0, 'a fall ends the run of them');
  clear();
  return o.join('\n');
}
