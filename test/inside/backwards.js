// Skiing backwards: he stays that way after half a turn in the air, looks where he goes, leans into his turns and goes where the thumb says. A hop and half a turn brings him round again, and so does slowing down
import { go } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    say = (good, text) => o.push((good ? 'ok   ' : 'FAILED ') + text),
    key = (type, k) => dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true })),
    sim = (secs, keys = {}) => {
      for (const q in g.K) g.K[q] = 0;
      Object.assign(g.K, keys);
      for (let i = 0; i < secs * 60; i++) g.sim(1 / 60);
    },
    way = (o, x, y, z) => new V(x, y, z).transformDirection(o.matrixWorld),
    ahead = () => {
      s.pose(false);
      const v = s.v.clone().setY(0).normalize(),
        flat = q => q.setY(0).normalize();
      return { skis: flat(way(s.skis[0], 0, 0, -1)).dot(v), face: flat(way(s.head, 0, 0, -1)).dot(v), right: new V(-v.z, 0, v.x) };
    };
  g.tilt.step = () => {};
  g.manual = true;
  // somewhere steep enough to keep going, all the way along
  let AT = 1870;
  for (const end = g.PLACES.at(-1).d - 200; AT < end; AT += 40)
    if (
      [0, 15, 30, 45, 60].every(m => {
        go(AT + m, false, 1, 0);
        return s.slope > 13 && s.slope < 27 && s.stony < 0.05;
      })
    )
      break;
  o.push(`     from ${AT} m`);
  // off a drop with half a turn, or only skiing, from the same place
  const start = (turn, d = AT, cam = 1) => {
    go(d, false, cam, 0);
    s.trick.reset();
    g.scale = 0.1;
    g.resize();
    sim(0.7, { arrowup: 1 });
    if (!turn) return;
    key('keydown', 'b');
    s.v.addScaledVector(s.n, 4.2 - s.v.dot(s.n));
    g.sim(1 / 60);
    key('keydown', 'ArrowRight');
    g.sim(1 / 60);
    key('keyup', 'ArrowRight');
    key('keyup', 'b');
    for (let i = 0; i < 20 && !s.air; i++) g.sim(1 / 60); // his legs let go of the snow first
    for (let i = 0; i < 300 && s.air; i++) g.sim(1 / 60);
  };
  start(true);
  const news = document.getElementById('trick').innerText.replace(/\s+/g, ' ').trim();
  say(/^180 \+100/.test(news), `half a turn off a drop: ${news}`);
  sim(1.2, { arrowup: 1 });
  let a = ahead();
  say(
    s.trick.rear && a.skis < -0.9 && !s.fall,
    `he stays backwards: his skis point ${a.skis.toFixed(2)} of the way he goes, at ${(s.speed * 3.6).toFixed(0)} km/h`,
  );
  say(a.face > 0.6, `and looks where he goes: ${a.face.toFixed(2)}`);
  say(!s.trick.busy, 'the camera has gone back to where it was');
  // steering, next to the same forwards
  const turned = {};
  for (const back of [false, true])
    for (const k of ['arrowleft', 'arrowright']) {
      start(back);
      sim(0.6, { arrowup: 1 });
      s.v.setLength(8); // as fast both ways
      const y = Math.atan2(s.v.x, -s.v.z);
      sim(0.7, { arrowup: 1, [k]: 1 });
      const q = ahead(),
        up = way(s.torso, 0, 1, 0)
          .sub(new V(0, 1, 0))
          .dot(q.right),
        d = Math.atan2(s.v.x, -s.v.z) - y;
      turned[k + back] = [Math.atan2(Math.sin(d), Math.cos(d)) * 57.3, up];
    }
  for (const [k, w] of [
    ['arrowleft', -1],
    ['arrowright', 1],
  ]) {
    const [f, b] = [turned[k + false], turned[k + true]];
    say(
      b[0] * w > 8 && Math.abs(b[0] - f[0]) < Math.abs(f[0]) * 0.5,
      `${k}: turns ${b[0].toFixed(0)}° backwards, ${f[0].toFixed(0)}° forwards`,
    );
    say(
      (b[1] - (turned.arrowleftfalse[1] + turned.arrowrightfalse[1]) / 2) * w > 0,
      `and leans that way: ${b[1].toFixed(2)}, forwards ${f[1].toFixed(2)}`,
    );
  }
  // round again, with only a hop
  start(true);
  sim(1.2, { arrowup: 1 });
  const [total, combo] = [s.trick.total, s.trick.combo];
  g.K.arrowup = 1;
  key('keydown', 'b');
  g.sim(1 / 60);
  key('keydown', 'ArrowLeft');
  for (let i = 0; i < 90; i++) g.sim(1 / 60);
  key('keyup', 'ArrowLeft');
  key('keyup', 'b');
  a = ahead();
  say(!s.trick.rear && a.skis > 0.9 && !s.fall, `a hop and half a turn: forwards again, ${a.skis.toFixed(2)}`);
  say(s.trick.total === total && s.trick.combo === combo, `for no points, and no Failed (${s.trick.total}, ×${s.trick.combo})`);
  // and by himself
  start(true);
  sim(1.2, { arrowup: 1 });
  sim(5, { ' ': 1 });
  a = ahead();
  say(s.held && !s.trick.rear && !s.trick.turn, `Stop: he stands, and has come round (${s.trick.turn})`);
  // a fall goes on from how he stood
  start(true);
  sim(1.2, { arrowup: 1 });
  s.pose(false);
  const was = way(s.skis[0], 0, 0, -1);
  s.crash('You fell', false);
  s.pose(false);
  const f = s.rag ? 1 : way(s.skis[0], 0, 0, -1).dot(was);
  say(f > 0.8 && !s.trick.rear, `falling, he does not jump round (${f.toFixed(2)})`);
  // wobblier, over the same snow at the same speed
  const shaky = back => {
    let top = 0;
    go(AT, false, 1, 0);
    s.trick.rear = back;
    for (let i = 0; i < 600; i++) {
      const [x, z] = g.along(300 + i * 0.35);
      if (!i) s.balance.clear();
      s.p.set(x, 0, z);
      s.rough(1 / 60, 21, s.n);
      s.balance.step(1 / 60, { high: 0.8, load: 8, grip: [Infinity, 8] });
      top += Math.min(1.5, s.balance.out) / 600;
      if (s.balance.down) s.balance.clear(); // nothing in here lets him fall
    }
    s.fx.length = 0;
    return top;
  };
  const [f1, b1] = [shaky(false), shaky(true)];
  say(b1 > f1 * 1.15 && b1 < 1, `on the same snow he is out of balance by ${b1.toFixed(2)} backwards, ${f1.toFixed(2)} forwards`);
  return o.join('\n');
}
