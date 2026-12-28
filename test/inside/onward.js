// from every start he goes all the way down: past the next start without a stop, told how hard it is from there. He stops when he likes, and the pause screen has his figures so far
import { face } from './helpers.js';

export default async function (g) {
  const o = [],
    $ = i => document.getElementById(i),
    wait = ms => new Promise(r => setTimeout(r, ms)),
    s = g.skier,
    ok = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    starts = g.PLACES.filter(p => p.grade),
    end = g.PLACES.at(-1);
  // sets him off a little above a place, moving, and lets him ski on down the line until he has been told of it, and for a while after that: it used to end there
  const past = async (q, v) => {
    const d = Math.max(0, q.d - 150),
      a = g.along(d),
      b = g.along(d + 15);
    let said = '',
      since = 0;
    face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    s.held = false;
    s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
    s.speed = v;
    for (let t = 0; t < 70 && g.state === 'play'; t += 0.033) {
      const at = g.progress(s.p.x, s.p.z).d,
        c = g.along(at + 25),
        w = Math.atan2(c[0] - s.p.x, -(c[1] - s.p.z)) - s.yaw,
        e = Math.atan2(Math.sin(w), Math.cos(w));
      g.K.arrowup = 1;
      g.K.arrowleft = +(e < -0.08);
      g.K.arrowright = +(e > 0.08);
      g.sim(0.033);
      if (/ from here/.test($('nb').textContent)) said = `${$('nh').textContent}: ${$('nb').textContent}`;
      if (g.busy) await wait(30);
      else if (said && (since += 0.033) > 12) break;
    }
    for (const k in g.K) g.K[k] = 0;
    return said;
  };
  for (const [i, p] of starts.entries()) {
    await g.begin(p.k);
    const down = $('nb').textContent;
    ok(down.includes('down to ' + (end.done ?? g.DAY?.done ?? '')), `${p.n}: ${down}`);
    const q = starts[i + 1];
    if (!q || i > 3) continue; // the last metres are in home.js
    const said = await past(q, 7);
    ok(g.state === 'play' && said, `skis on, told at ${said || q.n + ' nothing'}`);
    while (g.busy) await wait(30);
  }
  g.K.arrowup = 1;
  for (let t = 0; t < 6; t += 0.033) g.sim(0.033);
  g.K.arrowup = 0;
  while (g.busy) await wait(30);
  $('bpause').click();
  const now = $('sofar').innerText.replace(/\s+/g, ' ');
  ok(g.state === 'pause' && /^Descent \d+ m Skied [\d.]+ km Time on skis \d+ min Top speed \d+ km\/h$/.test(now), `paused: ${now}`);
  $('resume').click();
  g.finish();
  const then = $('stats').innerText.replace(/\s+/g, ' ');
  ok(
    /Descent.*Skied.*Time on skis 0 min [1-9]\d* s.*Top speed [1-9].*Rescues.*Furthest/.test(then) && !/-0/.test(now + then),
    `at the bottom, ${$('end').textContent}: ${then}`,
  );
  ok($('done').querySelectorAll('button').length === 2, 'and two buttons: again, or another start');
  return o;
}
