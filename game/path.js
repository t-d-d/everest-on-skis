// The way drawn on the snow, for those who want it: a ribbon from the skier to the line and on down it. Not while he is falling.
import * as THREE from 'three';
import { U } from './light.js';
import { scene } from './render.js';
import { G } from './state.js';
import { progress, along, height } from './core.js';
import { ss } from './math.js';

export let ribbon;
export function ribbonInit() {
  const n = 90,
    g = new THREE.BufferGeometry(),
    uv = [],
    ix = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  for (let i = 0; i < n; i++) {
    uv.push(0, i / (n - 1), 1, i / (n - 1));
    if (i) {
      const k = i * 2;
      ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  ribbon = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float uTime;varying vec2 u;void main(){float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);float k=fract(u.y*30.-abs(u.x-.5)*.9*-1.-uTime*.9);float a=e*(.50+.45*smoothstep(.35,.6,k)*smoothstep(1.,.85,k))*smoothstep(0.,.05,u.y)*smoothstep(1.,.75,u.y);gl_FragColor=vec4(2.2,.20,.05,a);}',
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 3;
  scene.add(ribbon);
}
let rbT = 0;
export function ribbonStep(dt) {
  const him = G.skier;
  ribbon.visible = G.show && !him.fall && !him.lost && (G.state === 'play' || G.state === 'pause' || G.state === 'scout');
  if (!ribbon.visible || (rbT -= dt) > 0) return;
  rbT = 0.1;
  const s = G.skier.p,
    pr = progress(s.x, s.z),
    n = 90,
    P = ribbon.geometry.attributes.position.array,
    join = Math.max(25, pr.off * 1.1),
    at = d => {
      const q = along(pr.d + d * (pr.off > 60 ? 0.45 : 1) + 2),
        k = 1 - ss(0, join, d),
        o = along(pr.d);
      return [q[0] + (s.x - o[0]) * k, q[1] + (s.z - o[1]) * k];
    },
    L = 230 + pr.off;
  let a = at(2.5);
  for (let i = 0; i < n; i++) {
    const b = at(2.5 + ((i + 1) / n) * L),
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1,
      w = 1.05;
    for (const [k, sd] of [
      [0, -1],
      [1, 1],
    ]) {
      const x = a[0] - (dz / l) * w * sd,
        z = a[1] + (dx / l) * w * sd,
        j = (i * 2 + k) * 3;
      P[j] = x;
      P[j + 1] = height(x, z, 1) + 0.22;
      P[j + 2] = z;
    }
    a = b;
  }
  ribbon.geometry.attributes.position.needsUpdate = true;
}
