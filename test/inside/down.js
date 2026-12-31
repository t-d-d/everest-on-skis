// skis a descent all the way, whichever it is: its places are in order and at their heights, every start can be skied away from down to the next, bare rock is passed on the rope, and the headlamp comes on after dark.
// Run it on every new descent: node test/run.js down --day <its name>
import { DAY } from '/game/day.js';
import { hudAlt } from '/game/ground.js';
import { sunDir } from '/game/core.js';

export default async function (g) {
  const o = [],
    s = g.skier,
    P = g.PLACES,
    end = P[P.length - 1],
    at = k => P.find(p => p.k === k),
    turn = a => Math.atan2(Math.sin(a), Math.cos(a)),
    here = () => g.progress(s.p.x, s.p.z).d;
  let ok = true;
  const say = (text, good) => {
    ok = ok && good;
    o.push((good ? 'ok   ' : 'BAD  ') + text);
  };
  const high = p => hudAlt(g.height(p.x, p.z, 1)); // as the player reads it
  say(`the line is ${DAY.road}, ${Math.round(end.d)} m long`, g.T.line.name === DAY.road);
  say(
    'places in order down the line: ' + P.map(p => `${p.k} ${Math.round(p.d)}`).join(', '),
    P.every((p, i) => !i || p.d > P[i - 1].d),
  );
  if (P[0].k === 'summit') {
    const [x, z] = g.along(0);
    let top = [g.height(x, z, 1), 0]; // the highest ground within 40 m, and how far away it is
    for (let a = -40; a <= 40; a += 4)
      for (let b = -40; b <= 40; b += 4) {
        const l = Math.hypot(a, b),
          y = g.height(x + a, z + b, 1);
        if (l <= 40 && y > top[0]) top = [y, l];
      }
    say(`he starts on the top: the highest ground is ${Math.round(top[1])} m away`, top[1] < 12);
  }
  const off = P.filter(p => Math.abs(high(p) - p.alt) > 45);
  say('at the heights they are said to be' + off.map(p => `, but ${p.k} is at ${Math.round(high(p))}, not ${p.alt}`).join(''), !off.length);
  const mute = [...new Set([...P, ...g.STARTS])].filter(p => !g.radio.ix[`${DAY.k}.${p.k}`]);
  say('the radio has something to say at each' + mute.map(p => ', but not at ' + p.k).join(''), !mute.length);

  // follows the line in short turns, and is set down a little further on when a fall takes him away
  function ski(to, seconds) {
    const falls = [];
    let t = 0,
      stuck = 0;
    for (; t < seconds; t += 0.033) {
      const d = here();
      if (d >= to || g.busy || g.home) break;
      const a = g.along(d + (s.foot ? 5 : 12 + s.speed * 1.2)),
        low = stuck > 2 && !s.foot, // below the line on a slope too steep to climb back up: he goes on down for a little, and comes back to it further on
        e = turn((low ? Math.atan2(s.n.x, -s.n.z) : Math.atan2(a[0] - s.p.x, -(a[1] - s.p.z))) - s.yaw),
        ahead = Math.abs(e) < 1,
        c = g.along(d + 32),
        f = g.along(d + 44),
        bend = g.T.way ? Math.abs(turn(Math.atan2(f[0] - c[0], c[1] - f[1]) - s.yaw)) : 0, // marked pistes have hairpins
        fast = bend > 0.9 ? 6 : s.slope > 38 ? 5 : s.slope > 25 ? 10 : 13;
      stuck = stuck > 2 ? (stuck > 4.5 ? 0 : stuck + 0.033) : s.speed < 0.3 && s.slope > 30 ? stuck + 0.033 : 0;
      for (const k in g.K) g.K[k] = 0;
      if (s.speed > fast && ahead) g.K.arrowdown = 1;
      else if (s.speed < (s.slope > 28 ? 1.5 : 5) && ahead) g.K.arrowup = 1;
      if (Math.abs(e) > 0.07) g.K[e > 0 ? 'arrowright' : 'arrowleft'] = 1;
      g.sim(0.033);
      if (s.lost) {
        falls.push(Math.round(d));
        const z = g.along(d + 25),
          y = g.along(d + 40);
        s.place(z[0], z[1], Math.atan2(y[0] - z[0], -(y[1] - z[1])), s.foot);
        g.busy = false;
        g.fade = 1;
      }
    }
    const walked = s.foot ? ' on foot' : '';
    if (s.foot) s.swap(); // there he can ski
    return {
      d: g.home ? 1e9 : here(), // two runs can end at the same place, and he may come down the last of it on the other one
      falls,
      text: `${Math.round(here())} m${walked} in ${(t / 60).toFixed(1)} min${falls.length ? ', falls at ' + falls.join(' ') : ''}`,
    };
  }

  const starts = g.STARTS;
  const begin = async k => {
    // a run may end just as he falls, and the game then still has that to see to
    for (let i = 0; i < 30; i++) {
      await g.begin(k);
      if (!g.busy) break;
      await new Promise(q => setTimeout(q, 400));
    }
  };
  for (const [i, p] of starts.entries()) {
    await begin(p.k);
    const steep = Math.round(s.slope),
      open = g.T.way, // a run of its own, all the way to a lift
      next = open ? g.PLACES.at(-1).d - 90 : (starts[i + 1]?.d ?? end.d - 90),
      rope = P.find(q => q.rope && q.d > p.d && q.d < next);
    const go = () => ski(rope ? 1e9 : next, open ? 700 : 420),
      far = rope ? rope.d - 40 : open ? next - 20 : Math.min(next - 20, p.d + 500);
    let r = go(),
      few = r.falls.length < 4,
      more = '';
    if (!few && !rope) {
      // one run says little: down the same couloir he falls once or seven times, as chance has it. So eleven more, and what counts is how often he falls on average
      const all = [r.falls.length];
      for (let k = 1; k <= 11; k++) {
        await begin(p.k);
        window.__seed(k * 104729);
        const q = go();
        all.push(q.falls.length);
        if (q.d <= far) r = q;
      }
      const mean = all.reduce((a, b) => a + b) / all.length;
      few = mean < 5.5;
      more = `, and in twelve runs he falls ${all.join(', ')} times, ${mean.toFixed(1)} on average`;
    }
    say(`from ${p.k} (${steep} degrees) to ${r.text}${more}`, r.d > far && few);
    if (!rope) continue;
    const t0 = performance.now(),
      foot = at(rope.rope.to);
    say('stopped at the rope at ' + rope.k, g.busy);
    while (g.busy && performance.now() - t0 < 20000) await new Promise(q => setTimeout(q, 100));
    say(
      `the rope put him down at ${Math.round(here())} m, time ${g.hours.toFixed(2)}`,
      here() >= foot.d - 5 && here() < foot.d + 25 && !s.lost && Math.abs(g.hours - DAY.times[foot.k]) < 0.1,
    );
    r = ski(next, 300);
    say('and on to ' + r.text, r.d >= next - 20 && r.falls.length < 4);
  }

  g.sim(0.033);
  const lamp = hour => {
    g.hours = hour;
    g.sunStep(true);
    g.lights(0.3);
    return g.lamp();
  };
  const day = lamp(12),
    night = lamp(20.5);
  const dark = sunDir(20.5)[1] < 0; // near a pole it may never be
  say(
    `headlamp by day ${day.toFixed(2)}, ${dark ? 'after dark' : 'and at half past eight, still light,'} ${night.toFixed(2)}`,
    day === 0 && (dark ? night > 0.3 : night === 0),
  );
  o.push(ok ? 'all good' : 'FAILED');
  return o.join('\n');
}
