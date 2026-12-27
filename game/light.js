// Sun, sky and shadow.
import * as THREE from 'three';
import { V3, tex, mk, val, scene, R, pass } from './render.js';
import { ss, clamp, lerp } from './math.js';
import { T, FAR, NEAR, sunDir, base } from './core.js';
import { QUAD_V, SHADOW_F, SKY_V, SKY_F } from './shaders.js';
import { G, afar } from './state.js';
import { VIEW } from './overview.js';
import { MOUNTAIN } from './day.js';
import { terr } from './tiles.js';
import { flakes } from './snowfall.js';

export const U = { uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new V3() }, uTime: { value: 0 } }; // shared by every shader
export const UL = { uZen: { value: new V3() }, uHz: { value: new V3() }, uAmb: { value: new V3() } };
// sky and sunlight in the few fixed directions the shaders ask for, once a frame: the same sums as skyColor in shaders.js
const { sky: SKY, dust: DUST } = MOUNTAIN.world;
const WHITE = 0.42 * (1 + MOUNTAIN.gold); // above this the sun is white (its height as a sine)
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function skyC(x, y, z, alt) {
  const l = Math.hypot(x, y, z),
    s = U.uSun.value,
    mu = (x * s.x + y * s.y + z * s.z) / l,
    day = ss(-0.12, 0.25, s.y),
    up = Math.max(y / l, 0),
    thin = clamp((alt - 3000) / 7000, 0, 1),
    low = 1 - ss(0.02, WHITE, s.y),
    p = clamp(mu, 0, 1),
    c = U.uSunC.value;
  if (SKY) {
    const c0 = mix3(
        SKY.up.map(v => v * lerp(0.1, 1, day)),
        SKY.edge.map(v => v * lerp(0.13, 1, day)),
        Math.exp(-up * 2.4),
      ),
      near = low * 0.75 * p ** 7;
    return mix3(
      c0,
      SKY.low.map(v => v * lerp(0.3, 1, day)),
      near,
    ).map((v, i) => v + c.getComponent(i) * (0.07 * p ** 10 + 0.14 * p ** 120));
  }
  const zen = mix3([0.075, 0.19, 0.54], [0.007, 0.03, 0.135], thin).map(v => v * lerp(0.12, 1, day));
  let hor = mix3([0.5, 0.67, 0.92], [0.27, 0.5, 0.86], thin).map(v => v * lerp(0.16, 1, day));
  hor = mix3(
    hor,
    [1, 0.6, 0.36].map(v => v * lerp(0.35, 1, day)),
    low * (0.07 + 0.8 * clamp(mu * 0.5 + 0.5, 0, 1) ** 4),
  );
  hor = mix3(
    hor,
    [0.5, 0.46, 0.66].map(v => v * lerp(0.3, 0.9, day)),
    low * 0.3 * clamp(-mu * 0.5 + 0.5, 0, 1) ** 3,
  );
  const g = 0.05 * p ** 24 + 0.16 * p ** 260;
  return mix3(zen, hor, Math.exp(-up * lerp(4.5, 8.5, thin))).map((v, i) => v + c.getComponent(i) * g);
}
function lightC() {
  const s = U.uSun.value,
    e = s.y,
    k = 4.6 * ss(-0.06, 0.12, e);
  if (SKY) U.uSunC.value.set(...SKY.sun.map(v => v * k * lerp(0.45, 1, ss(0, 0.45, e))));
  else
    U.uSunC.value.set(
      ...mix3([1, 0.36, 0.12], mix3([1, 0.76, 0.52], [1, 0.95, 0.88], ss(0.1, WHITE, e)), ss(-0.02, 0.16, e)).map(v => v * k),
    );
  UL.uZen.value.set(...skyC(-s.x * 0.4, 1, -s.z * 0.4, 6000));
  UL.uHz.value.set(...skyC(s.x, 0.12, s.z, 6000));
  const b = skyC(-s.x, 0.1, -s.z, 5000);
  UL.uAmb.value.set(...skyC(0, 1, 0, 4500).map((v, i) => v * 1.6 + b[i] * 0.55));
}
// the shadow map is slow to draw, so in play it is renewed a thin strip at a time, and only once the sun has moved about a degree. High up that is every five seconds or so, so the strips are thin enough never to be felt
const SH_N = 256,
  SH_F = 64,
  SH_ALL = SH_N + SH_F;
let shSun = new V3(),
  shStrip = 999,
  shMat;
export const shadows = { near: null, far: null }; // for the ground's shader
let hN, hF, shN, shF, sunL, hemi;
const heights = (d, n) => {
  const t = tex(d, n, n, THREE.RedFormat, THREE.FloatType, false);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  return t;
};
export function shadowInit() {
  const shd = n => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RedFormat });
  shN = shd(2048);
  shF = shd(1024);
  shadows.near = shN.texture;
  shadows.far = shF.texture;
  hF = heights(T.far, FAR.n);
  shMat = mk(QUAD_V, SHADOW_F, val({ tH: null, uSun: new V3(), uN: 0, uSize: 0, uRes: 0, uReach: 0 }), {
    depthTest: false,
    depthWrite: false,
  });
}
// the near ground that casts shadows comes later, from the second thread
export function shadowGround(shade) {
  hN = heights(shade, NEAR.n);
  shMat.uniforms.tH.value = hN;
}
// the lamp that lights the G.skier and the tents
export function lampsInit() {
  sunL = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(sunL, sunL.target, hemi);
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  sunL.castShadow = true;
  {
    const n = matchMedia('(pointer:coarse)').matches ? 512 : 1024;
    sunL.shadow.mapSize.set(n, n);
  }
  Object.assign(sunL.shadow.camera, { left: -1.5, right: 1.5, top: 1.7, bottom: -1.3, near: 50, far: 70 });
  sunL.shadow.bias = -0.004;
  sunL.shadow.normalBias = 0.012;
  sunL.shadow.radius = 2.5; // the skier's shadow on himself
}
export function sunStep(force) {
  const d = sunDir(afar() ? VIEW.hours : G.hours);
  U.uSun.value.set(...d).normalize();
  lightC();
  const u = shMat.uniforms;
  if (force) shStrip = 999;
  if (shStrip >= SH_ALL && (force || shSun.distanceTo(U.uSun.value) > 0.015)) {
    shSun.copy(U.uSun.value);
    shStrip = 0;
  }
  do {
    if (shStrip >= SH_ALL) break;
    u.uSun.value.copy(shSun);
    u.uSun.value.y = Math.max(0.004, u.uSun.value.y);
    const far = shStrip >= SH_N,
      t = far ? shF : shN,
      n = force ? (far ? 2 : 8) : far ? SH_F : SH_N,
      k = force ? (far ? shStrip - SH_N : shStrip) / 32 : far ? shStrip - SH_N : shStrip;
    u.tH.value = far ? hF : hN;
    u.uN.value = far ? FAR.n : NEAR.n;
    u.uSize.value = far ? FAR.size : NEAR.size;
    u.uRes.value = far ? FAR.res : NEAR.res;
    u.uReach.value = far ? 22000 : 7500;
    pass(shMat, t, [0, (k * t.height) / n, t.width, t.height / n]);
    shStrip += force ? 32 : 1;
  } while (force);
}
let litT = 0,
  lit = 1;
export let litS = 1; // is he in the sun, 0 to 1, changing smoothly
export const lamp = { k: 0, tents: null }; // the lamps after dark, and the cloth of the tents that glows with them
export const GLOW = 0.24;
export function lights(dt) {
  // is the G.skier in the sun?
  const s = U.uSun.value,
    p = G.focus;
  if ((litT -= dt) < 0) {
    litT = 0.15;
    let v = 1;
    const l = Math.hypot(s.x, s.z);
    for (let t = 12; t < 7000 && l > 0.01; t *= 1.16) {
      const y = p.y + 1.5 + (s.y / l) * t;
      if (y > MOUNTAIN.top.alt + 51) break;
      if (base(p.x + (s.x / l) * t, p.z + (s.z / l) * t) > y) {
        v = 0;
        break;
      }
    }
    lit = v * (s.y > -0.01 ? 1 : 0);
  }
  litS += (lit - litS) * (1 - Math.exp(-dt * 5));
  const e = s.y,
    warm = clamp(e / 0.4, 0, 1),
    day = ss(-0.14, 0.22, e),
    dim = 1 - G.bank * 0.75;
  if (SKY) sunL.color.setRGB(...SKY.sun);
  else sunL.color.setRGB(1, lerp(0.55, 0.95, warm), lerp(0.28, 0.88, warm));
  sunL.intensity = 4.4 * ss(-0.03, 0.15, e) * litS * dim;
  sunL.position.copy(p).addScaledVector(s, 60);
  sunL.target.position.copy(p);
  sunL.target.position.y += 0.8;
  sunL.position.y += 0.8;
  sunL.target.updateMatrixWorld();
  sunL.shadow.autoUpdate = litS > 0.03;
  hemi.intensity = lerp(0.45, 2.3, day);
  if (SKY) {
    hemi.color.setRGB(...SKY.edge);
    hemi.groundColor.setRGB(...DUST);
  } else {
    hemi.color.setRGB(0.55, 0.7, 1);
    hemi.groundColor.setRGB(0.75, 0.8, 0.88);
  }
  {
    const k = ['play', 'pause', 'intro'].includes(G.state) ? 1 - ss(-0.11, -0.02, e) : 0;
    terr.uniforms.uLamp.value.w = k * 0.42;
    if (Math.abs(k - lamp.k) > 0.02) {
      lamp.k = k;
      if (lamp.tents) lamp.tents.emissiveIntensity = k * GLOW;
    }
  } // and there are lights on in the tents
  const f = lerp(0.06, 0.95, day) * (0.45 + 0.55 * litS);
  if (DUST) flakes.material.uniforms.uL.value.set(...DUST).multiplyScalar(f * 1.15);
  else flakes.material.uniforms.uL.value.set(f * lerp(1.1, 1, warm), f, f * 1.05);
}

// His headlamp is on his helmet, so it is wherever his head is, and lights whatever he looks at. Set once he is posed for the picture
const DIP = 0.12; // it is tipped a little down from where he looks, in radians
const HEAD = { d: new V3(), x: new V3() };
export function torch({ head }) {
  const { uLamp, uLampD } = terr.uniforms,
    { d, x } = HEAD,
    e = head.matrixWorld.elements;
  if (!uLamp.value.w) return;
  x.set(e[0], e[1], e[2]).normalize(); // his right
  d.set(-e[8], -e[9], -e[10]).normalize(); // the way he faces
  uLampD.value.copy(d).applyAxisAngle(x, -DIP);
  uLamp.value.x = e[12] + d.x * 0.13 + e[4] * 0.1;
  uLamp.value.y = e[13] + d.y * 0.13 + e[5] * 0.1;
  uLamp.value.z = e[14] + d.z * 0.13 + e[6] * 0.1;
}

// the sky itself
export let sky;
export function skyInit() {
  sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    mk(SKY_V, SKY_F, U, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  scene.add(sky);
}
