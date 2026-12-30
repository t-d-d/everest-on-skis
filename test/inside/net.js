// Marked pistes: every run is joined up and ends at a lift or in the valley, both ways show at each fork, and whichever he takes becomes his way
import { T, along } from '/game/core.js';
import { take, on, piece, SURE, wild } from '/game/pistes.js';
import { choice } from '/game/forks.js';
import { branch, ribbon } from '/game/path.js';
import { newWay } from '/game/flow.js';
import { face } from './helpers.js';

export default async function (g) {
  const s = g.skier,
    o = [],
    say = (t, good) => o.push(`${good ? 'ok  ' : 'BAD '} ${t}`),
    turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  g.show = true;
  for (const p of g.STARTS) {
    await g.begin(p.k);
    const end = g.PLACES.at(-1);
    let gap = 0,
      up = 0;
    T.line.pts.forEach((q, i, l) => {
      if (!i) return;
      gap = Math.max(gap, Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]));
      up += Math.max(0, g.height(...q, 1) - g.height(...l[i - 1], 1));
    });
    say(
      `${p.n}: ${T.way.map(w => w.p.k).join(' > ')}, ${Math.round(T.line.len)} m to ${end.n}, ${up.toFixed(0)} m of it up`,
      end.end &&
        gap < 25 &&
        up < 25 &&
        Math.hypot(end.x - T.line.pts.at(-1)[0], end.z - T.line.pts.at(-1)[1]) < 40 &&
        Math.abs(T.line.len / 1000 - parseFloat(p.about)) < 0.12,
    );
  }
  // every fork, both ways
  const quiet = [];
  for (const a of T.pistes.filter(p => p.next.length > 1))
    for (const k of a.next) {
      take([a.k]);
      newWay();
      const at = a.len - Math.min(90, a.len * 0.6),
        A = g.along(at),
        B = g.along(at + 8);
      face(A[0], A[1], Math.atan2(B[0] - A[0], -(B[1] - A[1])));
      Object.assign(g, { state: 'play', busy: false, arr: 0, home: 0, there: 0, scale: 0.1 });
      g.stats = { t0: 9, max: 0, falls: 0, off: 0, dist: 0, top: s.p.y };
      g.radio.on = false;
      g.resize();
      g.frame(0.2);
      g.frame(0.2);
      const both = ribbon.visible && branch.visible && [choice?.main.k, choice?.other.k].sort().join() === [...a.next].sort().join();
      // down the branch he wants, whatever way he is led
      const way = piece(k);
      let i = 0,
        went = null;
      for (; i < 1500 && went === null; i++) {
        const p = g.progress(s.p.x, s.p.z, way),
          near = p.off < 14 && p.d > 5,
          t = near || g.progress(s.p.x, s.p.z, a).d > a.len - 12 ? g.along(p.d + 14, way) : g.along(g.progress(s.p.x, s.p.z, a).d + 12, a),
          e = turn(Math.atan2(t[0] - s.p.x, -(t[1] - s.p.z)) - s.yaw);
        for (const q in g.K) g.K[q] = 0;
        if (s.speed > 9) g.K.arrowdown = 1;
        else if (s.speed < 5) g.K.arrowup = 1;
        if (Math.abs(e) > 0.07) g.K[e > 0 ? 'arrowright' : 'arrowleft'] = 1;
        g.busy = false;
        g.sim(0.033);
        if (p.d > Math.min(90, way.len * 0.6)) went = on(g.progress(s.p.x, s.p.z).d).p.k;
        if (s.lost) break;
      }
      for (const q in g.K) g.K[q] = 0;
      say(
        `from ${a.k} to ${k}: ${both ? 'both ways are shown' : 'NOT both ways shown'}, he is on ${went}${went ? '' : ` (${JSON.stringify([i, s.p.x | 0, s.p.z | 0, +s.speed.toFixed(1), !!s.held, s.fall, s.lost, g.arr, g.home, g.state, +g.progress(s.p.x, s.p.z, way).d.toFixed(0), +g.progress(s.p.x, s.p.z, way).off.toFixed(0)])})`}, the end is ${g.PLACES.at(-1).n}, the name reads ${document.getElementById('place').textContent}`,
        both && went === k && document.getElementById('place').textContent === way.n,
      );
      g.home = g.arr = 0;
    }
  // a way that nobody marks: no poles. It is drawn all the way down, or with `shown` as dots to where he drops in, and nothing from there on. The radio talks him down all of it, and turning off a piste into it makes it his
  for (const p of T.pistes.filter(wild)) {
    const [k] = g.STARTS.filter(q => q.way[0] === p.k);
    await g.begin(k.k);
    const look = d => {
      const A = g.along(d),
        B = g.along(d + 8);
      face(A[0], A[1], Math.atan2(B[0] - A[0], -(B[1] - A[1])));
      Object.assign(g, { state: 'play', busy: false, arr: 0, home: 0, there: 0, scale: 0.1 });
      for (let i = 0; i < 4; i++) g.frame(0.12);
      return ribbon.visible && (ribbon.material.uniforms.uDots.value > 0 ? 'dots' : 'drawn');
    };
    if (p.shown) {
      const seen = [5, p.shown / 2, p.shown - 15, p.shown + 10, p.shown + 400, p.len / 2].map(look);
      say(
        `${p.n}: dots at 5, half, 15 before, 10 past, 400 past, half-way down: ${seen}`,
        seen.join() === 'dots,dots,dots,false,false,false',
      );
    } else {
      const seen = [5, p.len * 0.3, p.len * 0.6, p.len - 60].map(look);
      say(
        `${p.n}: drawn all the way down: ${seen}`,
        seen.every(q => q === 'drawn'),
      );
    }
    const poles = g.wandM[0].instanceMatrix.array,
      alone = d => T.pistes.every(q => wild(q) || g.progress(...along(d, p), q).off > 45); // it may cross a piste or run out onto one, and that has poles
    let near = 1e9;
    for (let i = 0; i < poles.length; i += 16) {
      const q = g.progress(poles[i + 12], poles[i + 14], p);
      if (q.off < near && alone(q.d)) near = q.off;
    }
    say(`away from the pistes, the nearest pole to it stands ${near.toFixed(0)} m away`, near > 25);
    const told = g.PLACES.filter(q => q.radio && !q.grade && !q.end).map(q => q.k);
    say(`on the way down he is told at ${told.join(', ')}`, told.length > 2);
    await g.begin(g.STARTS[0].k);
    const [x, z] = along(SURE + 40, p);
    s.place(x, z, 0);
    Object.assign(g, { state: 'play', busy: false, arr: 0, home: 0, there: 0 });
    for (let i = 0; i < 8; i++) g.sim(0.05);
    say(
      `turning into it from ${g.STARTS[0].n}: he is on ${T.way.map(w => w.p.k)}, and the end is ${g.PLACES.at(-1).n}`,
      T.way[0].p === p && g.PLACES.at(-1).on.includes(T.way.at(-1).p.k),
    );
  }
  // well off the pistes he is left alone: no piste is named, no distance shown, and the radio is silent until he asks
  await g.begin('summit');
  const said = [],
    speak = g.radio.say;
  g.radio.say = k => said.push(k);
  g.home = g.arr = 0;
  s.place(-2150, -5000, 0);
  g.radio.on = true;
  for (let t = 0; t < 40; t += 0.1) {
    s.place(-2150, -5000, 0);
    g.busy = false;
    g.stats.t0 = 20 + t;
    g.sim(0.1);
  }
  const off = Math.round(g.progress(s.p.x, s.p.z).off),
    text = i => document.getElementById(i).textContent;
  say(
    `${off} m off: it reads "${text('place')}" and "${text('line')}", the radio says ${said.length ? said.join() : 'nothing'}`,
    off > 150 && text('place') === 'Off piste' && !text('line') && !said.length,
  );
  g.radio.say = speak;
  return o.join('\n') + (o.some(l => l.startsWith('BAD')) ? '\nFAILED' : '');
}
