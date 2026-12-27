// The prints his boots leave when he walks, and the small round marks of his poles. The oldest ones go as new ones come. Made at his first step, or the first time he plants a pole.
import * as THREE from 'three';
import { G } from './state.js';
import { scene } from './render.js';
import { floor } from './core.js';

const N = 500;
let mesh,
  pole = null, // the last place he planted one
  next = 0;
function make() {
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec2 u;varying float d;void main(){u=uv-.5;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      // the sole, wider in front than at the heel
      fragmentShader:
        'varying vec2 u;varying float d;void main(){float w=.34+.1*smoothstep(-.2,.3,u.y),r=max(length(vec2(u.x/w,max(0.,abs(u.y)-.3)/.18)),0.);gl_FragColor=vec4(.2,.31,.47,smoothstep(1.,.6,r)*.6*(1.-smoothstep(90.,220.,d)));}',
    });
  mesh = new THREE.InstancedMesh(g, m, N);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.count = 0;
  scene.add(mesh);
}
const M = new THREE.Matrix4(),
  F = new THREE.Vector3(),
  R = new THREE.Vector3();
function lay(ahead, wide, long, x, z) {
  if (!mesh) make();
  const n = G.skier.n;
  F.set(Math.sin(ahead), 0, -Math.cos(ahead))
    .addScaledVector(n, -(Math.sin(ahead) * n.x - Math.cos(ahead) * n.z))
    .normalize();
  R.crossVectors(F, n);
  M.makeBasis(R.multiplyScalar(wide), n, F.multiplyScalar(-long)).setPosition(x, floor(x, z, G.skier.p.y + 0.4) + 0.035, z);
  mesh.setMatrixAt(next, M);
  next = (next + 1) % N;
  mesh.count = Math.max(mesh.count, next || N);
  mesh.instanceMatrix.needsUpdate = true;
}
function mark(at) {
  if (G.skier.rock < 0.5 && G.skier.slick < 0.6) lay(G.skier.yaw, 0.12, 0.085, at.x, at.z);
}
// one, if he has just set a foot down
export function printStep() {
  const s = G.skier,
    at = s.turns.at;
  if (at && at !== pole) mark((pole = at));
  const side = s.print * 2 - 3; // -1 his left foot, 1 his right
  if (!s.print) return;
  s.print = 0;
  if (s.rock > 0.5 || s.slick > 0.6) return;
  const x = s.p.x + Math.cos(s.yaw) * side * 0.13 + Math.sin(s.yaw) * 0.25,
    z = s.p.z + Math.sin(s.yaw) * side * 0.13 - Math.cos(s.yaw) * 0.25;
  lay(s.yaw, 0.17, 0.36, x, z);
}
