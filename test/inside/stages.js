// every start but the top ends at the next one down: he pulls up there by himself, sees the figures and is offered the next stage. From the top he skis on past them all
import { face } from './helpers.js';

export default async function (g) {
  const o = [],
    $ = i => document.getElementById(i),
    wait = ms => new Promise(r => setTimeout(r, ms)),
    s = g.skier,
    ok = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    starts = g.PLACES.filter(p => p.grade);
  g.stages = true;
  // sets him off a little above a place, moving, and lets him ski on down the line for a while
  const into = async (q, v, most) => {
    const d = Math.max(0, q.d - 150),
      a = g.along(d),
      b = g.along(d + 15);
    face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    s.held = false;
    s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
    s.speed = v;
    for (let t = 0; t < most && g.state === 'play'; t += 0.033) {
      const at = g.progress(s.p.x, s.p.z).d,
        c = g.along(at + 25),
        w = Math.atan2(c[0] - s.p.x, -(c[1] - s.p.z)) - s.yaw,
        e = Math.atan2(Math.sin(w), Math.cos(w));
      g.K.arrowup = 1;
      g.K.arrowleft = +(e < -0.08);
      g.K.arrowright = +(e > 0.08);
      g.sim(0.033);
      if (g.there > 3 || g.busy) await wait(30);
    }
    for (const k in g.K) g.K[k] = 0;
  };
  for (const [i, p] of starts.entries()) {
    if (!i) continue;
    const q = starts[i + 1];
    if (!q) continue; // the last one ends as the whole run does: home.js
    await g.begin(p.k);
    ok($('nb').textContent.includes('down to'), `${p.n}: ${$('nb').textContent}`);
    await into(q, 7, 60);
    await wait(1200);
    const next = $('next').innerText.replace(/\s+/g, ' '),
      off = Math.hypot(s.p.x - q.x, s.p.z - q.z);
    ok(g.state === 'done' && off < 260 && !$('next').hidden, `ends as ${$('end').textContent}, ${off.toFixed(0)} m from it, then: ${next}`);
    if (g.state !== 'done') continue;
    $('next').click();
    await wait(1200);
    ok(g.state === 'play' && g.from === q, `goes on from ${g.from.n}`);
    while (g.busy) await wait(100);
  }
  await g.begin(starts[0].k);
  await into(starts[1], 7, 25);
  ok(g.state === 'play' && !g.there, `from the top he is still skiing after ${starts[1].n}`);
  g.to = g.PLACES.at(-1);
  g.finish();
  ok($('next').hidden && $('again').classList.contains('main'), `the whole run ends as ${$('end').textContent}`);
  g.stages = false;
  return o;
}
