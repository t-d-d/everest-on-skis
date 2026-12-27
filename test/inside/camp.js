// the camps, the fixed rope and the people round them: nobody stands inside a tent or its wall, nothing blocks the line, the rope lies on the snow, and where a mountain is said to be quiet it is
import { MOUNTAIN } from '../../game/day.js';
import { tents } from '../../game/camps.js';
import { along, height, progress } from '../../game/core.js';

export default async function (g) {
  await g.begin(g.STARTS[0].k ?? g.STARTS[0]);
  g.manual = true;
  const near = (x, z) => Math.min(99, ...tents.map(q => Math.hypot(q[0] - x, q[1] - z) - q[2])),
    stands = g.crew.list.filter(p => p.on && !p.v && !p.crowd),
    r = { tents: tents.length, people: stands.length, walking: g.crew.list.filter(p => p.on && p.v).length, bad: [] };
  for (const p of stands) if (near(p.x, p.z) < 0.2) r.bad.push(`somebody stands in a tent at ${p.x | 0}, ${p.z | 0}`);
  let clear = 99;
  for (let d = 0; d < g.T.line.len; d += 2) clear = Math.min(clear, near(...along(d)));
  r.clear = +clear.toFixed(1); // metres from the line to the nearest tent or wall
  if (clear < 2) r.bad.push('a tent is in the way');
  for (const m of g.ropes ?? []) {
    const a = m.geometry.attributes.position;
    let low = 9,
      high = -9,
      off = 1e9;
    for (let i = 0; i < a.count; i += 3) {
      const x = a.getX(i) + m.position.x,
        z = a.getZ(i) + m.position.z,
        up = a.getY(i) + m.position.y - height(x, z, 1);
      low = Math.min(low, up);
      high = Math.max(high, up);
      if (i % 30 === 0) off = Math.min(off, progress(x, z).off);
    }
    r.rope = { metres: a.count / 2, low: +low.toFixed(2), high: +high.toFixed(2), off: +off.toFixed(1) };
    if (low < 0 || high > 0.5) r.bad.push('the rope is not on the snow');
    if (off < 6) r.bad.push('the rope is on the line');
  }
  // how loud it is when he stands, as this mountain is and as it would be with no quiet of its own
  const S = g.radio.snd,
    d = new Float32Array(8192),
    an = S.c.createAnalyser(),
    base = {
      gust: 0.5,
      speed: 0,
      slip: 0,
      edge: 0,
      air: false,
      rock: 0,
      high: 0.2,
      exert: 0,
      cloud: 0,
      held: true,
      reveal: 0.3,
      breath: 0,
    };
  an.fftSize = 8192;
  S.fx.connect(an);
  g.radio.on = false;
  const level = async hush => {
    let s = 0,
      n = 0;
    const t0 = performance.now();
    while (performance.now() - t0 < 2600) {
      S.update({ ...base, hush });
      await new Promise(q => setTimeout(q, 40));
      if (performance.now() - t0 < 1400) continue;
      an.getFloatTimeDomainData(d);
      for (const x of d) s += x * x;
      n += d.length;
    }
    return Math.round(10 * Math.log10(s / n + 1e-12));
  };
  r.usual = await level(0);
  r.here = await level(MOUNTAIN.quiet);
  if (MOUNTAIN.quiet && r.usual - r.here < 9) r.bad.push('it is not quiet');
  return r;
}
