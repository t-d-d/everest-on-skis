// Loose snow running down the hill. On steep ground what his skis scrape off does not stay where it falls: it slides away below him, further and faster the steeper it is, and on gentle ground it stops at once.
import * as THREE from 'three';
import { scene } from './render.js';
import { MOUNTAIN } from './day.js';
import { G } from './state.js';
import { height } from './core.js';
import { clamp, ss } from './math.js';
import { flakes } from './snowfall.js';
import { fills } from './moved.js';
import { dice } from './chance.js';

const { gravity: FALLS, dust: DUST } = MOUNTAIN.world;
const N = 1500,
  LOOSE = Math.tan(31 / 57.3), // from here on some of it keeps going; dry snow comes to rest on anything gentler
  RUNS = Math.tan(45 / 57.3), // here all of it does
  ROUGH = [0.5, 0.72], // how hard the snow under them holds the grains
  MOST = 460, // of them a second
  AIR = 0.03, // and the air, which gives them a top speed
  E = 0.8;
const chance = dice('sluff');
const S = { i: 0, live: 0, x: [], y: [], z: [], u: [], w: [], gx: [], gz: [], mu: [], l: new Float32Array(N), t: [] };
let dots;
export function sluff() {
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  h.setAttribute('life', new THREE.BufferAttribute(S.l, 1));
  h.setAttribute(
    'kind',
    new THREE.BufferAttribute(
      new Float32Array(N).map((_, i) => (i % 5 ? chance() * 0.98 : 1 + chance())),
      1,
    ),
  );
  const { uPx, uL } = flakes.material.uniforms;
  // most are lumps the size of a fist or less, lit from above and blue with shade below. One in five is a breath of powder over them
  dots = new THREE.Points(
    h,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPx, uL },
      vertexShader: `attribute float life,kind; uniform float uPx; varying float a,k;
void main(){ vec4 v=viewMatrix*vec4(position,1.); a=clamp(life,0.,1.); k=kind; gl_Position=projectionMatrix*v; float s=k<1.?.02+.1*k*k*k*k:.35+.75*fract(k); gl_PointSize=life<=0.?0.:uPx*s/max(-v.z,.4); }`,
      fragmentShader: `uniform vec3 uL; varying float a,k;
void main(){ vec2 q=gl_PointCoord-.5; float r=length(q); const vec3 D=${DUST ? 'vec3(.66,.6,.56)' : 'vec3(.52,.63,.86)'};
 if(k<1.){ float t=k*40.; vec2 w=mat2(cos(t),sin(t),-sin(t),cos(t))*q; if(max(abs(w.x)+abs(w.y)*.6,abs(w.y)+abs(w.x)*.3)>.44)discard; gl_FragColor=vec4(uL*mix(vec3(1.08,1.07,1.04),D,smoothstep(-.2,.3,q.y+q.x*.4)),min(1.,a*2.5)); return; }
 gl_FragColor=vec4(uL*mix(vec3(.95,1.02,1.),D*vec3(.96,1.,1.),smoothstep(-.3,.4,q.y)*.8),smoothstep(.5,.0,r)*.42*min(1.,a*1.6)); }`,
    }),
  );
  dots.frustumCulled = dots.visible = false;
  dots.renderOrder = 7;
  scene.add(dots);
}
export const running = () => S; // for the tests
export const still = () => {
  S.l.fill(0);
  S.live = 0;
};
// the ground under one of them, now and then
function feel(i) {
  const x = S.x[i],
    z = S.z[i],
    h = height(x, z, 1);
  S.gx[i] = (height(x + E, z, 1) - h) / E;
  S.gz[i] = (height(x, z + E, 1) - h) / E;
  S.y[i] = h;
  S.t[i] = 0.1 + chance() * 0.1;
}
// it lets go in tongues, from one part of his skis and then another
const tongue = s => 0.85 * Math.sin(Math.floor(chance() * 3) * 2.1 + s.phase * 0.9);
export function sluffStep(dt) {
  const s = G.skier;
  // what he scrapes loose
  const tan = Math.hypot(s.n.x, s.n.z) / s.n.y,
    steep = ss(LOOSE, RUNS, tan),
    r = () => chance() - 0.5;
  if (steep > 0 && !s.air && !s.held && s.speed > 0.4) {
    let c = Math.floor(MOST * fills(s.moved.much, 0.09) * steep * (1 - s.stony) * dt + chance());
    const q = 1 / Math.hypot(s.n.x, s.n.z);
    while (c-- > 0) {
      const i = (S.i = (S.i + 1) % N),
        a = tongue(s) + r() * 0.35,
        v = chance();
      S.x[i] = s.p.x + Math.sin(s.yaw + s.yo) * a + s.n.x * q * 0.3 + r() * 0.3;
      S.z[i] = s.p.z - Math.cos(s.yaw + s.yo) * a + s.n.z * q * 0.3 + r() * 0.3;
      S.u[i] = s.v.x * 0.3 * v + s.n.x * q * (0.6 + v) + r() * 0.8;
      S.w[i] = s.v.z * 0.3 * v + s.n.z * q * (0.6 + v) + r() * 0.8;
      S.mu[i] = ROUGH[0] + (ROUGH[1] - ROUGH[0]) * chance() + (chance() < 0.2 ? 0.25 : 0); // some catch early, which draws it out into a tail
      S.l[i] = 1.2 + chance() * 0.3;
      feel(i);
    }
    S.live = 1;
  }
  if (!S.live) return;
  let live = 0;
  for (let i = 0; i < N; i++) {
    if (S.l[i] <= 0) continue;
    live++;
    const gx = S.gx[i],
      gz = S.gz[i],
      c2 = 1 / (1 + gx * gx + gz * gz),
      c = Math.sqrt(c2),
      sp = Math.hypot(S.u[i], S.w[i]);
    S.u[i] -= FALLS * gx * c2 * dt;
    S.w[i] -= FALLS * gz * c2 * dt;
    const hold = clamp(1 - ((S.mu[i] * FALLS * c * c) / Math.max(0.05, sp) + (AIR * sp) / c) * dt, 0, 1); // across the ground, so both are seen from above
    S.u[i] *= hold;
    S.w[i] *= hold;
    S.x[i] += S.u[i] * dt;
    S.z[i] += S.w[i] * dt;
    S.y[i] += (S.u[i] * gx + S.w[i] * gz) * dt;
    S.l[i] -= dt * (sp > 0.5 ? 0.1 : 0.9); // it lasts while it runs, and then it is just snow
    if ((S.t[i] -= dt) < 0) feel(i);
  }
  S.live = live;
}
// for each picture, where they were a moment (back, s) before the last step: he is drawn that much behind it as well
export function sluffShow(back) {
  if (!S.live && !dots.visible) return;
  dots.visible = S.live > 0;
  const { position, life } = dots.geometry.attributes,
    P = position.array;
  for (let i = 0; i < N; i++) {
    if (S.l[i] <= 0) continue;
    P[i * 3] = S.x[i] - S.u[i] * back;
    P[i * 3 + 1] = S.y[i] + (i % 5 ? 0.02 : 0.12) - (S.u[i] * S.gx[i] + S.w[i] * S.gz[i]) * back;
    P[i * 3 + 2] = S.z[i] - S.w[i] * back;
  }
  position.needsUpdate = life.needsUpdate = true;
}
