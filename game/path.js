// The way drawn on the snow, for those who want it: a ribbon from the skier to the line and on down it. Not while he is falling.
// On marked pistes it has their colours, and where two part a second one shows the other branch.
import * as THREE from 'three';
import { U } from './light.js';
import { scene } from './render.js';
import { G } from './state.js';
import { T, progress, along, height } from './core.js';
import { ss } from './math.js';
import { on } from './pistes.js';
import { choice, forkStep } from './forks.js';

const N = 90, // steps
  PLAIN = [2.2, 0.2, 0.05],
  TINT = {
    green: [0.01, 0.42, 0.06],
    blue: [0.005, 0.09, 0.85],
    red: [0.95, 0.012, 0.01],
    black: [0.012, 0.014, 0.02],
    off: [1, 0.2, 0.004],
  };
export let ribbon, branch;
function make() {
  const g = new THREE.BufferGeometry(),
    uv = [],
    ix = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  for (let i = 0; i < N; i++) {
    uv.push(0, i / (N - 1), 1, i / (N - 1));
    if (i) {
      const k = i * 2;
      ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uClear: { value: 1 }, uLong: { value: 1 }, uDots: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
      vertexShader:
        'attribute vec3 tint;varying vec3 c;varying vec2 u;void main(){u=uv;c=tint;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float uTime,uClear,uLong,uDots;varying vec3 c;varying vec2 u;void main(){float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);float k=fract(u.y*30.*uLong-abs(u.x-.5)*.9*-1.-uTime*.9);float a=e*(.50+.45*smoothstep(.35,.6,k)*smoothstep(1.,.85,k))*smoothstep(0.,.05,u.y)*smoothstep(1.,.75,u.y);if(uDots>0.){vec2 q=vec2(u.x-.5,(fract(u.y*uDots)-.5)*1.6);a=.95*smoothstep(.42,.3,length(q));}a*=uClear;gl_FragColor=vec4(c,a);}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  m.visible = false;
  scene.add(m);
  return m;
}
export function ribbonInit() {
  ribbon = make();
  if (T.pistes) branch = make();
}
// lays one along at(d), from 0 to L metres. tint(d): its colour there
function lay(m, at, L, tint) {
  const P = m.geometry.attributes.position.array,
    C = m.geometry.attributes.tint.array;
  let a = at(0);
  for (let i = 0; i < N; i++) {
    const b = at(((i + 1) / N) * L),
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1,
      w = G.skier.foot ? 0.4 : 1.05, // a crest is no wider than he is
      top = G.skier.foot ? height(a[0], a[1], 1) - 0.1 : -1e9,
      c = tint((i / N) * L);
    for (const [k, sd] of [
      [0, -1],
      [1, 1],
    ]) {
      const x = a[0] - (dz / l) * w * sd,
        z = a[1] + (dx / l) * w * sd,
        j = (i * 2 + k) * 3;
      P[j] = x;
      P[j + 1] = Math.max(top, height(x, z, 1)) + 0.22;
      P[j + 2] = z;
      C.set(c, j);
    }
    a = b;
  }
  m.geometry.attributes.position.needsUpdate = m.geometry.attributes.tint.needsUpdate = true;
}
let rbT = 0,
  done = false; // he is past where a way that nobody marks is shown
export function ribbonStep(dt) {
  forkStep(dt);
  const him = G.skier;
  ribbon.visible = G.show && !done && !him.fall && !him.lost && (G.state === 'play' || G.state === 'pause' || G.state === 'scout');
  if (branch) branch.visible = ribbon.visible && !!choice;
  if (!(ribbon.visible || done) || (rbT -= dt) > 0) return;
  rbT = 0.1;
  const s = G.skier.p,
    pr = progress(s.x, s.z),
    way = T.way && on(pr.d),
    dots = way?.p.shown,
    L = dots ? way.d + dots - pr.d : 230 + pr.off;
  done = L < 4;
  if (done) return;
  ribbon.material.uniforms.uDots.value = dots ? L / 3.2 : 0;
  const join = Math.max(25, pr.off * 1.1),
    o = along(pr.d),
    slow = pr.off > 60 ? 0.45 : 1;
  lay(
    ribbon,
    d => {
      const q = along(pr.d + (d + 2.5) * slow + 2),
        k = 1 - ss(0, join, d + 2.5);
      return [q[0] + (s.x - o[0]) * k, q[1] + (s.z - o[1]) * k];
    },
    L,
    T.way ? d => TINT[on(pr.d + d * slow).p.grade] : () => PLAIN,
  );
  if (!branch?.visible) return;
  const { other } = choice,
    long = Math.min(130, other.len);
  branch.material.uniforms.uClear.value = choice.clear;
  branch.material.uniforms.uLong.value = long / 230;
  lay(
    branch,
    d => along(d, other),
    long,
    () => TINT[other.grade],
  );
}
