// The long train in the valley: its track is clear, it comes into the station as he gets there, it stops for him, and he falls if he skis into it
import { face, go } from './helpers.js';
export default async g => {
  const { T, height, progress, along } = await import('/game/core.js'),
    { railways, railwayReset, railwayStep } = await import('/game/railway.js'),
    { snd } = await import('/game/voice.js'),
    W = railways.find(r => r.R.kind === 'garratt'),
    s = g.skier,
    bad = [];
  if (!W) return { result: 'FAILED', bad: ['no such railway here'] };
  g.radio.on = false;
  const { R, spot, line } = W,
    own = (x, z) => T.low.some(p => x > p.x + 40 && z > p.z + 40 && x < p.x + p.w * p.step - 40 && z < p.z + p.h * p.step - 40),
    bridge = m => R.over.some(([a, b]) => m > a - 6 && m < b + 6);
  let worst = 0,
    steep = 0;
  for (let m = 60; m < R.long - 60; m += 3) {
    const p = spot(m),
      q = spot(m + 1),
      d = [q[0] - p[0], q[2] - p[2]];
    steep = Math.max(steep, Math.abs(spot(m + 20)[1] - p[1]) / 20);
    if (bridge(m) || !own(p[0], p[2])) continue;
    for (const r of [-1, 0, 1]) {
      const up = height(p[0] - d[1] * r, p[2] + d[0] * r, 1) - p[1];
      worst = Math.max(worst, up + 0.1);
      if (up > 0.2 || up < -0.7) bad.push(`the snow is ${up.toFixed(2)} m from the rails at ${m} m`);
    }
  }
  if (steep > 0.05) bad.push(`it climbs 1 in ${(1 / steep).toFixed(0)}`);
  // it stands in the station when he comes, whether he is quick or slow, from the top or only from the last start
  const at = R.stops[1][0],
    waits = [];
  for (const from of [0, g.PLACES.at(-2).d])
    for (const v of [5.5, 7.5, 9.5]) {
      railwayReset(from, T.line.len);
      const P = s.p.clone();
      let d = from,
        came = null;
      g.state = 'play';
      while (d < T.line.len) {
        d = Math.min(T.line.len, d + v * 0.5);
        const [x, z] = along(d);
        s.p.set(x + 60, height(x, z), z); // beside the way, so that it need not stop for him
        W.step(0.5, 0, 400);
        if (came === null && Math.abs(W.trains[0].s - at) < 1) came = d;
      }
      s.p.copy(P);
      const q = W.trains[0];
      waits.push([v, Math.round(q.s - at), Math.round(came === null ? -1 : (T.line.len - came) / v)]);
      if (from === 0 && Math.abs(q.s - at) > 700)
        bad.push(`at ${v} m/s the train is ${Math.round(q.s - at)} m from the station when he gets there`);
    }
  // into the side of it
  const heard = [],
    odd = snd.odd,
    to = (l, r) => {
      const a = spot(l),
        b = spot(l + 1);
      return [a[0] - (b[2] - a[2]) * r, a[2] + (b[0] - a[0]) * r, Math.atan2(b[0] - a[0], -(b[2] - a[2]))];
    };
  snd.odd = k => heard.push(k);
  go(T.line.len - 400, false, 1, 0);
  W.hold((at - R.stops[0][0]) / R.speed - 20); // coming in
  g.frame(0.016);
  const t = W.trains[0];
  const side = [4, -4].map(r => ({ r, h: height(...to(t.s + 10, r * 1.5).slice(0, 2), 1) })).sort((a, b) => b.h - a.h)[0].r;
  const [x, z, yaw] = to(t.s + 12, side);
  face(x, z, yaw - (Math.sign(side) * Math.PI) / 2);
  s.held = false;
  s.why = s.lost = '';
  s.v.set(Math.sin(s.yaw) * 9, 0, -Math.cos(s.yaw) * 9);
  for (let i = 0; i < 90 && !s.why; i++) {
    g.busy = false;
    g.frame(1 / 60);
  }
  if (!/train/.test(s.why)) bad.push(`into the train: ${s.why || 'nothing happened'}`);
  // he stands on the track: it whistles and stops short of him
  go(T.line.len - 400, false, 1, 0);
  W.hold((at - R.stops[0][0]) / R.speed - 40);
  g.frame(0.016);
  heard.length = 0;
  const [X, Z, Y] = to(t.s + 44 + 60, 0);
  face(X, Z, Y);
  s.held = true;
  s.why = s.lost = '';
  for (let i = 0; i < 20 * 30; i++) {
    g.busy = false;
    g.frame(1 / 30);
  }
  const left = Math.hypot(spot(t.s)[0] - X, spot(t.s)[2] - Z) - 44;
  if (!heard.includes('whistle')) bad.push('no whistle');
  if (s.why || left < 2 || left > 25) bad.push(`it stopped ${left.toFixed(1)} m from him ${s.why}`);
  snd.odd = odd;
  return {
    result: bad.length ? 'FAILED' : 'all good',
    'track, m': R.long,
    'steepest, 1 in': Math.round(1 / steep),
    'snow over the bed, m': +worst.toFixed(2),
    'speed, metres from the station, seconds it was there before him': waits,
    'stopped, m': +left.toFixed(1),
    bad: bad.slice(0, 12),
  };
};
