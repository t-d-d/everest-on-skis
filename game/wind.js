// The wind and what it carries: plumes off the crests, wisps over the snow. One gust drives what you hear and what you see.
import * as THREE from 'three';
import { MOUNTAIN } from './day.js';
import { WIND, base, height, rockAt } from './core.js';
import { ss, clamp, lerp } from './math.js';
import { mk, scene, cam, V3 } from './render.js';
import { PLUME_V, PLUME_F, WISP_V, WISP_F } from './shaders.js';
import { U, litS } from './light.js';
import { terr } from './tiles.js';
import { G } from './state.js';

// snow streaming off the high ridges. Finds the crests that stand across the wind by itself, plus the one great plume off the summit
let plume;
const { heights, plume: P } = MOUNTAIN,
  H = heights.plumes;
export function plumes() {
  const [wx, wz] = WIND,
    c = [];
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = -7000; x < 7600; x += 56)
    for (let z = -7000; z < 7600; z += 56) {
      const y = base(x, z);
      if (y < H.least) continue;
      const d = Math.min(y - base(x + wx * 80, z + wz * 80), y - base(x - wx * 80, z - wz * 80));
      if (d > 26 && y - base(x + wx * 260, z + wz * 260) > 90 && y - base(x - wx * 260, z - wz * 260) > 90)
        c.push([x, y, z, Math.min(1, d / 70) * ss(...H.often, y) + rnd() * 0.35]);
    }
  c.sort((a, b) => b[3] - a[3]);
  const pick = [];
  for (const q of c) {
    if (pick.length >= 75) break;
    if (pick.every(o => Math.hypot(o[0] - q[0], o[2] - q[2]) > 120)) pick.push(q);
  }
  const O = [],
    A = [];
  for (const q of pick)
    for (let i = 0; i < 5; i++) {
      const k = ss(...H.long, q[1]),
        j = (rnd() - 0.5) * 70;
      O.push(q[0] - wz * j, q[1] - 14, q[2] + wx * j, (i + rnd()) / 5);
      A.push(300 + 600 * k * (0.6 + 0.7 * rnd()), 120 + 170 * k, 0.13 + 0.12 * k);
    }
  for (let i = 0; i < (P.length && 40); i++) {
    const t = rnd() * P.length,
      x = P.x + t * P.along[0],
      z = P.z + t * P.along[1];
    O.push(x, base(x, z) - 3, z, rnd());
    A.push(1500 + rnd() * 900, 300 + rnd() * 160, 0.62);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 4));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
  g.instanceCount = O.length / 4;
  plume = new THREE.Mesh(
    g,
    mk(PLUME_V, PLUME_F, { ...U, tD: terr.uniforms.tD, uBlow: { value: 1 } }, { transparent: true, depthWrite: false }),
  );
  plume.frustumCulled = false;
  plume.renderOrder = 2;
  scene.add(plume);
  G.plume = plume;
}
// wisps of snow in the air: each hugs the ground, and where the ground drops away it carries straight on, spreads and thins out
const WN = 64,
  WS = 14;
let wisps;
const WP = [];
export function wispInit() {
  const g = new THREE.BufferGeometry(),
    nv = WN * WS * 2,
    ix = [];
  for (const [k, n] of [
    ['position', 3],
    ['aT', 3],
    ['aA', 3],
    ['aB', 3],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(nv * n), n).setUsage(THREE.DynamicDrawUsage));
  for (let w = 0; w < WN; w++) {
    WP.push({ t: 1, T: 0, wait: Math.random() * 3 });
    for (let i = 0; i < WS - 1; i++) {
      const a = (w * WS + i) * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setIndex(ix);
  wisps = new THREE.Mesh(
    g,
    mk(
      WISP_V,
      WISP_F,
      { ...U, tD: terr.uniforms.tD, uShade: { value: 1 } },
      { transparent: true, depthWrite: false, side: THREE.DoubleSide },
    ),
  );
  wisps.frustumCulled = false;
  wisps.renderOrder = 3;
  scene.add(wisps);
  G.wisps = wisps;
  G.WP = WP;
}
function wispStart(w) {
  // look for ground that falls away downwind first: that is where it shows best
  const [wx, wz] = WIND,
    f = cam.getWorldDirection(new V3()),
    a = Math.atan2(f.x, -f.z);
  let best = null,
    bs = -1e9;
  for (let k = 0; k < 4; k++) {
    const b = a + (Math.random() - 0.5) * 1.7,
      r = 10 + 75 * Math.random() ** 1.3,
      x = cam.position.x + Math.sin(b) * r,
      z = cam.position.z - Math.cos(b) * r,
      h = height(x, z, 4);
    if (rockAt(x, z) > 0.4) continue;
    const s = Math.min(9, h * 2 - height(x + wx * 16, z + wz * 16, 4) - height(x - wx * 12, z - wz * 12, 4)) + Math.random() * 7;
    if (s > bs) {
      bs = s;
      best = [x, z];
    }
  }
  if (!best) return false;
  const L = 9 + 36 * Math.random() ** 1.6,
    st = L / (WS - 1),
    sw = (Math.random() - 0.5) * 0.45,
    fat = 0.65 + Math.random(),
    dx = wx - wz * sw,
    dz = wz + wx * sw,
    x0 = best[0] - dx * L * 0.4,
    z0 = best[1] - dz * L * 0.4;
  let y = height(x0, z0, 2) + 0.12,
    vy = 0,
    off = 0;
  w.p = [];
  for (let i = 0; i < WS; i++) {
    const x = x0 + dx * st * i,
      z = z0 + dz * st * i,
      h = height(x, z, 2) + 0.12 + i * 0.012;
    if (i) {
      const free = y + vy - st * 0.05;
      if (free > h + 0.05) {
        off += st;
        vy = vy * 0.9 - st * 0.012;
        y = free;
      } else {
        vy = clamp(h - y, -st * 0.5, st * 0.4);
        y = h;
      }
    }
    w.p.push([x, y, z, st * i, fat * (0.16 + 0.22 * (i / WS)) + Math.min(1.1, off * 0.075), Math.exp(-off * 0.06)]);
  }
  w.L = L;
  w.t = 0;
  w.T = (L * 1.7) / (9 + 8 * G.gust);
  w.r = Math.random();
  w.k = 0.24 + 0.32 * Math.random();
  w.new = true;
  return true;
}
function wispStep(dt) {
  const A = wisps.geometry.attributes,
    on = lerp(0.1, 1, ss(...heights.wisps, cam.position.y)) * ss(0.25, 0.85, G.gust);
  wisps.visible = ['play', 'scout', 'intro'].includes(G.state);
  if (!wisps.visible) return;
  wisps.material.uniforms.uShade.value = litS;
  WP.forEach((w, j) => {
    const o = j * WS * 2;
    if (w.t >= 1) {
      if ((w.wait -= dt) > 0) return;
      if (Math.random() > on || !wispStart(w)) {
        w.wait = 0.4 + Math.random();
        return;
      }
    }
    w.t = Math.min(1, w.t + dt / w.T);
    if (w.t >= 1) w.wait = Math.random() * 1.5;
    const head = w.t * 1.7; // a stretch of snow runs along the path from end to end
    for (let i = 0; i < WS; i++) {
      const p = w.p[i],
        u = i / (WS - 1),
        q = head - u,
        al = ss(0, 0.28, q) * (1 - ss(0.32, 0.7, q)) * ss(0, 0.15, u) * (1 - ss(0.72, 1, u)) * p[5] * w.k * (w.t >= 1 ? 0 : 1);
      for (let s = 0; s < 2; s++) {
        const v = o + i * 2 + s;
        if (w.new) {
          const n = w.p[Math.min(WS - 1, i + 1)],
            m = w.p[Math.max(0, i - 1)];
          A.position.setXYZ(v, p[0], p[1], p[2]);
          A.aT.setXYZ(v, n[0] - m[0], n[1] - m[1], n[2] - m[2]);
          A.aA.setXYZ(v, p[3], s * 2 - 1, p[4]);
        }
        A.aB.setXYZ(v, w.t, w.r, al);
      }
    }
    if (w.new) {
      w.new = false;
      for (const k of ['position', 'aT', 'aA']) A[k].needsUpdate = true;
    }
  });
  A.aB.needsUpdate = true;
}
// the wind: one gust drives what you hear and what you see
const day0 = Math.random() * 1e4,
  chance = i => {
    const q = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return q - Math.floor(q);
  },
  puff = t => {
    const i = Math.floor(t),
      f = t - i;
    return lerp(chance(i), chance(i + 1), f * f * (3 - 2 * f));
  };
const breeze = t =>
  clamp(
    0.5 + ((puff(day0 + t / 6.1) - 0.5) * 0.62 + (puff(day0 * 2 + t / 2.3) - 0.5) * 0.28 + (puff(day0 * 3 + t / 0.8) - 0.5) * 0.1) * 1.7,
    0,
    1,
  ); // by chance, never in a beat
let blown = 0;
export function windStep(dt) {
  const t = U.uTime.value,
    y = cam.position.y;
  G.gust = breeze(t);
  blown += dt * (7 + 13 * G.gust);
  if (blown > 3e4 && G.gust < 0.05) blown = 0;
  terr.uniforms.uDrift.value.set(blown, G.gust, 0, lerp(0.12, 1, ss(...heights.drift, y)) * (0.45 + 0.75 * G.gust));
  plume.material.uniforms.uBlow.value = 0.65 + 0.5 * G.gust;
  wispStep(dt);
}
