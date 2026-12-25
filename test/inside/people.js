// who is on the route at each start, which way they go, and what happens when the skier meets them
import { face, crewFrom } from './helpers.js';

export default async function (g) {
  const climb = g.T.climb, // the usual way up
    camp1 = g.PLACES.find(p => p.k === 'camp1'),
    c1 = g.progress(camp1.x, camp1.z, climb).d;
  const c = g.crew,
    s = g.skier,
    sun = { x: 0.5, y: 0.5, z: 0.5 },
    cam = s.p,
    out = {};
  for (const k of ['summit', 'ssummit', 'balcony', 'col', 'camp2', 'camp1']) {
    const p = g.PLACES.find(q => q.k === k),
      L = climb,
      am = k === 'camp2' || k === 'camp1',
      d = g.progress(p.x, p.z, L).d;
    crewFrom(am, d);
    const w = c.list.filter(q => q.on && q.v),
      a0 = w.map(q => q.d);
    for (let i = 0; i < 600; i++) c.step(0.1, s, cam, sun, true);
    out[k] = {
      hour: g.PLACES.find(q => q.k === k).t,
      standing: c.list.filter(q => q.on && !q.v).length,
      walkers: w.map((q, i) => {
        const h = d => {
          const a = g.along(d, L);
          return g.height(a[0], a[1], 1);
        };
        return {
          suit: q.follows ? 'Dawa' : '',
          at: Math.round(h(a0[i])),
          wants: q.v > 0 ? 'down' : 'up',
          alongIn60s: +(q.d - a0[i]).toFixed(1),
        };
      }),
    };
  }
  await g.begin('camp1');
  g.busy = false;
  const t = (d, L) => g.along(d, L);
  {
    const p = c.list.find(q => q.on && q.v > 0 && q.am === true && q.d < c1 + 800 && q.d > c1);
    const L = climb,
      a = t(p.d - 40, L),
      b = t(p.d - 10, L);
    face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
    s.held = false;
    s.v.set(((b[0] - a[0]) / 30) * 7, 0, ((b[1] - a[1]) / 30) * 7);
    c.step(0.03, s, cam, sun, true);
    out.nearSeen = !!c.near;
    const said = [],
      o = g.radio && g.radio.say;
  }
  const drive = (x, z) => {
    face(x - 6, z, Math.PI / 2);
    s.held = false;
    s.v.set(7, 0, 0);
    for (let i = 0; i < 70; i++) {
      s.p.x += 0.1;
      s.p.y = g.height(s.p.x, s.p.z, 1);
      s.v.set(7, 0, 0);
      s.speed = 7;
      const h = c.step(0.014, s, cam, sun, true);
      if (h) return h;
    }
    return null;
  };
  {
    const p = c.list.find(q => q.on && !q.v && Math.hypot(q.x - g.PLACES[7].tx, q.z - g.PLACES[7].tz) < 30);
    out.hitClimber = drive(p.x, p.z);
    const q = g.PLACES[7];
    out.hitTent = drive(q.tx + 14 - 20, q.tz + 6 - 10);
    out.passClear = drive(q.x - 60, q.z - 60);
  }
  {
    crewFrom(true, c1);
    const p = c.list.find(q => q.on && q.v > 0 && q.am === true && q.d > c1);
    const L = climb,
      a = t(p.d - 60, L),
      b = t(p.d, L),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    face(a[0], a[1], 0);
    s.held = false;
    s.v.set(((b[0] - a[0]) / l) * 7, 0, ((b[1] - a[1]) / l) * 7);
    s.speed = 7;
    c.step(0.03, s, cam, sun, true);
    g.radio.busy = false;
    const o = g.radio.say;
    let said;
    g.radio.say = k => {
      said = said || k;
    };
    g.radio.update(0.03, s, 0, c);
    g.radio.say = o;
    out.radio = said;
  }
  return out;
}
