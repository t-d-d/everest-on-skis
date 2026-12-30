// How long a hop lasts and how high it goes, against what the gravity of the place says. On a slope he falls away from the snow, so it is measured square to it
import { go } from './helpers.js';
export default async function (g) {
  const { MOUNTAIN } = await import(new URL('/game/day.js', location.href).href),
    G = MOUNTAIN.world.gravity,
    out = [];
  g.tilt.step = () => {};
  let bad = 0;
  for (const f of [0.2, 0.5, 0.8]) {
    const end = g.PLACES.at(-1).d;
    go(end * f, false, 1, 0);
    const s = g.skier;
    g.K.arrowup = 1;
    for (let i = 0; i < 90; i++) {
      g.busy = false;
      g.sim(1 / 60);
    }
    if (s.air || s.fall || s.held) {
      out.push(`${Math.round(end * f)} m: not on the ground just then`);
      continue;
    }
    s.trick.reset();
    const n = s.n.clone(),
      p = s.p.clone(),
      v0 = s.v.dot(n);
    if (!MOUNTAIN.freestyle) {
      s.v.addScaledVector(n, 4); // he does not hop here, so he is thrown up
      s.air = 0.001;
    } else if (!s.hop()) {
      out.push(`${Math.round(end * f)} m: no hop here`);
      continue;
    }
    for (let i = 0; i < 80 && !s.air; i++) g.sim(1 / 120); // he pushes himself off first
    p.copy(s.p);
    n.copy(s.n);
    const up = s.v.dot(n) - (MOUNTAIN.freestyle ? 0 : v0);
    let t = 0,
      high = 0;
    while (s.air && t < 12) {
      g.busy = false;
      g.sim(1 / 60);
      t += 1 / 60;
      high = Math.max(high, s.p.clone().sub(p).dot(n));
    }
    const want = (up * up) / (2 * G * n.y),
      ok = high > want * 0.75 && high < want * 1.35;
    if (!ok) bad++;
    out.push(
      `${ok ? 'ok  ' : 'BAD '} ${Math.round(end * f)} m: ${t.toFixed(1)} s in the air, ${high.toFixed(1)} m off the snow, and gravity says ${want.toFixed(1)}`,
    );
  }
  if (out.every(o => /^\d/.test(o))) bad++;
  return out.join('\n') + (bad ? '\nFAILED' : '\nall good');
}
