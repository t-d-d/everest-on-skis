// How steep the slope is shows. The view hangs on the level, so a steep slope drops away lower in the picture than a gentle one; sitting, he looks straight out; the phone tipped down stays looking down. And the snow he scrapes loose runs away below him, but only where it is steep
import { go } from './helpers.js';
import { height } from '/game/core.js';
import { moved } from '/game/moved.js';
import { running, still } from '/game/sluff.js';

export default async function (g) {
  await g.begin(g.PLACES[0].k);
  g.radio.on = false;
  g.tilt.step = () => {};
  g.shots = false;
  const s = g.skier,
    len = g.T.line.len,
    D = 180 / Math.PI,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text);
  const even = [];
  for (let d = 80; d < len - 150; d += 20) {
    const [a, b, c, e] = [-20, 20, 60, 100].map(q => g.along(d + q)),
      fall = (p, q) => Math.atan((g.height(...p) - g.height(...q)) / Math.hypot(p[0] - q[0], p[1] - q[1])) * D,
      f = [fall(a, b), fall(b, c), fall(c, e)];
    even.push({ d, slope: Math.min(...f), spread: Math.max(...f) - Math.min(...f) });
  }
  even.sort((a, b) => a.slope - b.slope);
  const flat = even.filter(e => e.slope > 4 && e.slope < 18).pop(),
    steep = even[even.length - 1];
  const view = (d, cam, set) => {
    go(d, false, cam, 0);
    s.fresh = false;
    s.sit = 0;
    g.tilt.y = 0;
    set?.();
    g.look(0, 0);
    g.camSnap();
    for (let i = 0; i < 3; i++) {
      if (set) set();
      g.frame(1e-4);
    }
    const f = g.cam3.getWorldDirection(s.p.clone()),
      him = s.p.clone();
    him.y += 1;
    him.project(g.cam3);
    return { down: -Math.asin(f.y) * D, him, half: g.cam3.fov / 2 };
  };
  for (const [cam, name] of [
    [0, 'head cam'],
    [1, 'follow'],
    [3, 'goggles'],
  ]) {
    const b = view(steep.d, cam),
      edge = steep.slope - b.down;
    if (flat) {
      const a = view(flat.d, cam);
      if (steep.slope > 25)
        say(
          edge > flat.slope - a.down + 6,
          `${name}: ${flat.slope.toFixed(0)}° of slope drops away ${(flat.slope - a.down).toFixed(0)}° below the middle of the picture, ${steep.slope.toFixed(0)}° does ${edge.toFixed(0)}° below`,
        );
    }
    say(edge < b.half * 0.72, `  and the snow ahead of him is still in it: the edge of the picture is at ${b.half.toFixed(0)}°`);
    if (cam === 1) say(Math.abs(b.him.x) < 0.5 && Math.abs(b.him.y) < 0.8, `  he is in it too, ${b.him.y.toFixed(2)} up`);
    const sits = view(steep.d, cam, () => (s.sit = 1));
    if (cam !== 1) say(Math.abs(sits.down) < 6, `  sitting, he looks ${sits.down.toFixed(0)}° down`);
    const phone = view(steep.d, cam, () => (g.tilt.y = 0.45));
    say(phone.down > b.down + 12, `  with the phone tipped, ${phone.down.toFixed(0)}° down`);
  }
  g.tilt.y = 0;
  // the loose snow
  const S = running(),
    scrape = d => {
      go(d, false, 1, 0);
      still();
      const n = s.n,
        q = Math.hypot(n.x, n.z) || 1;
      let most = 0,
        out = 0,
        off = 0,
        on = 0;
      const from = s.p.clone(),
        slope = Math.acos(n.y) * D,
        dir = [n.x / q, n.z / q],
        loose = (0.3 + s.soft) * (1 - 0.9 * s.slick) * (1 - s.stony);
      for (let i = 0; i < 150; i++) {
        s.held = i > 45;
        s.air = 0;
        s.speed = i > 45 ? 0 : 4;
        s.moved = moved({ along: 2.6, across: 3, press: 1, sink: s.sink, slick: s.slick });
        g.sluffStep(1 / 30);
        const live = [...S.l.keys()].filter(k => S.l[k] > 0);
        most = Math.max(most, live.length);
        if (i > 45)
          for (const k of live) {
            out = Math.max(out, (S.x[k] - from.x) * dir[0] + (S.z[k] - from.z) * dir[1]);
            on++;
            if (Math.abs(S.y[k] - height(S.x[k], S.z[k], 1)) > 0.7) off++;
          }
      }
      return { most, out, slope, loose, off: off / Math.max(1, on) };
    };
  const gentle = flat && scrape(flat.d);
  if (gentle && gentle.slope < 28) say(gentle.most === 0, `on ${gentle.slope.toFixed(0)}° no snow runs`);
  let ran = 0;
  for (const e of even.slice(-12)) {
    const r = scrape(e.d);
    if (r.slope < 38 || r.loose < 0.25) continue;
    ran++;
    say(
      r.most > 40 && r.out > 8 && r.off < 0.03,
      `on ${r.slope.toFixed(0)}° ${r.most} lumps run, ${r.out.toFixed(0)} m in the time he stands, ${(100 * r.off).toFixed(1)}% of them off the snow`,
    );
    if (ran > 3) break;
  }
  still();
  return o.join('\n');
}
