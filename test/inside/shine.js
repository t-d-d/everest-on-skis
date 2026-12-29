// Ice in the sun, seen just where the sun is mirrored in it. Close by it glints, broken up by the bumps, not one smooth spot as on polished plastic. From far off its bumps spread the light: a soft sheen, or the mountain looks like wet plastic
import * as THREE from 'three';
import { go } from './helpers.js';
import { slickAt, base } from '/game/core.js';
import { U } from '/game/light.js';
import { R } from '/game/render.js';

export default async function (g) {
  const o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text),
    V3 = THREE.Vector3,
    C = g.cam3,
    P = await import('/game/picture.js'),
    len = g.T.line.len,
    icy = [];
  g.radio.on = false;
  for (let d = 60; d < len - 60; d += 10) {
    const [x, z] = g.along(d);
    for (const [a, b] of [
      [0, 0],
      [40, 0],
      [-40, 0],
      [0, 40],
      [0, -40],
      [90, 0],
      [-90, 0],
      [0, 90],
      [0, -90],
    ]) {
      let s = 0;
      for (const [u, v] of [
        [0, 0],
        [9, 0],
        [-9, 0],
        [0, 9],
        [0, -9],
      ])
        s += slickAt(x + a + u, z + b + v) / 5;
      if (s > 0.7) icy.push([d, x + a, z + b, s]);
    }
  }
  if (icy.length < 3) return 'hardly any bare ice here';
  // the light where it is brightest in the ground around p, against the light of the sun itself, from this far off in the sun's mirror
  const from = (x, z, far) => {
    const e = 12,
      p = new V3(x, base(x, z), z),
      n = new V3(base(x - e, z) - base(x + e, z), 2 * e, base(x, z - e) - base(x, z + e)).normalize(),
      s = U.uSun.value,
      up = n.dot(s);
    if (up < 0.15) return null;
    const v = n
      .clone()
      .multiplyScalar(2 * up)
      .sub(s);
    if (v.y < 0.1) return null;
    for (let t = 40; t < 6000; t *= 1.15) {
      if (base(x + s.x * t, z + s.z * t) > p.y + s.y * t - 5) return null; // in the shade
      if (t < far && base(x + v.x * t, z + v.z * t) > p.y + v.y * t - 5) return null; // hidden
    }
    const look = () => {
      C.fov = far > 100 ? 14 : far > 10 ? 40 : 60;
      C.near = 0.2;
      C.position.copy(p).addScaledVector(v, far);
      C.up.set(0, 1, 0);
      C.lookAt(p);
      C.updateProjectionMatrix();
      C.updateMatrixWorld();
    };
    look();
    g.settle(6);
    look();
    g.draw(1e-4);
    const { width: w, height: h } = P.rt,
      a = new Uint16Array(w * h * 4);
    R.readRenderTargetPixels(P.rt, 0, 0, w, h, a);
    const l = [];
    for (let i = 0; i < a.length; i += 4) l.push(THREE.DataUtils.fromHalfFloat(a[i + 1]));
    if (far < 10) {
      // how much of the middle is one unbroken spot: as bright as the sun's own light, and so is all around it, two hands' breadths away
      const q = Math.round(h / 45),
        lim = 0.6 * U.uSunC.value.y;
      let c = 0,
        m = 0;
      for (let j = Math.floor(h * 0.3); j < h * 0.7; j += 2)
        for (let i = Math.floor(w * 0.2); i < w * 0.8; i += 2) {
          const k = j * w + i;
          m++;
          if ([0, q, -q, q * w, -q * w, q * w + q, q * w - q, -q * w + q, -q * w - q].every(s => l[k + s] > lim)) c++;
        }
      return c / m;
    }
    l.sort((q, r) => q - r);
    return l[Math.floor(l.length * 0.997)] / U.uSunC.value.y;
  };
  const rough = [],
    near = [],
    far = [];
  for (let i = 0, last = -1e3, tries = 0; i < icy.length && far.length < 4 && tries < 14; i++) {
    const [d, x, z] = icy[i];
    if (d - last < len / 40) continue;
    last = d;
    tries++;
    go(d, false, 1, 0);
    g.skier.g.visible = false;
    g.scale = 0.3;
    g.resize();
    g.sunStep(true);
    const b = from(x, z, 2500);
    if (!b) continue;
    const a = from(x, z, 25);
    if (!a) continue;
    g.scale = 0.7;
    g.resize();
    const c = from(x, z, 9);
    if (c !== null) rough.push(c);
    near.push(a);
    far.push(b);
  }
  g.skier.g.visible = true;
  if (!far.length) return 'no ice in the sun here';
  const f = q => q.map(v => v.toFixed(2)).join(' ');
  say(Math.max(...near) > 1, `close by it glints: ${f(near)} times the light that falls on it`);
  say(
    Math.max(0, ...rough) < 0.03,
    `broken up by the bumps, with no more than ${(Math.max(0, ...rough) * 100).toFixed(1)}% of the view one unbroken spot`,
  );
  say(Math.max(...far) < 0.4, `from 2.5 km it does not: ${f(far)}`);
  return o.join('\n');
}
