// What he leaves in the snow a step at a time: the prints of his boots when he walks, his skis where he sets them down to step up the hill or round on the spot, and the marks of his poles. The oldest ones go as new ones come. Where his skis slide, track.js draws them.
import * as THREE from 'three';
import { G } from './state.js';
import { scene } from './render.js';
import { floor } from './core.js';
import { ss } from './math.js';
import { KINDS, Stamps } from './stamps.js';

const N = 900;
let mesh,
  pole = null, // the last place he planted one
  up = -1; // the ski he has picked up
export const PR = (G.prints = { all: 0 });
export function printsInit() {
  mesh = PR.mesh = new Stamps(N);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
}
const F = new THREE.Vector3(),
  R = new THREE.Vector3(),
  AT = new THREE.Vector3();
// ahead: the way it points. It lies on the snow under its own two ends
function lay(kind, ahead, x, z, deep, wide = 1) {
  const s = G.skier,
    long = kind === 'ski' || kind === 'shelf',
    l = long ? 0.8 : 0.15,
    a = Math.sin(ahead),
    b = -Math.cos(ahead),
    flat = (dx, dz) => s.p.y - (s.n.x * (x + dx - s.p.x) + s.n.z * (z + dz - s.p.z)) / s.n.y,
    h = (dx, dz) => {
      const y = flat(dx, dz);
      return Math.max(y - 0.3, Math.min(y + 0.3, floor(x + dx, z + dz, y + 0.4))); // beside an edge the ground may drop straight away
    },
    [f, k, r, q] = [h(a * l, b * l), h(-a * l, -b * l), h(-b * 0.12, a * 0.12), h(b * 0.12, -a * 0.12)];
  F.set(a * 2 * l, f - k, b * 2 * l);
  R.set(-b * 0.24, r - q, a * 0.24);
  const i = PR.all % N,
    y = h(0, 0),
    up = (f - k) / 2 / l,
    n = 1 / Math.hypot(1, up),
    half = KINDS[kind].size[1] / 2, // the flat piece reaches that far each way, measured along the slope
    bend = long ? [-1, -0.5, 0.5, 1].map(q => (h(a * q * half * n, b * q * half * n) - y - q * half * n * up) * n) : undefined;
  mesh.set(i, kind, (PR.all * 7) >> 1, x, y + 0.035, z, F, R, deep, wide, bend);
  PR.all++;
  mesh.count = Math.min(PR.all, N);
}
// rub out those made after a mark
export function printsBack(all) {
  if (!mesh) return;
  for (let i = Math.max(all, PR.all - N); i < PR.all; i++) mesh.clear(i % N);
  PR.all = all;
}
// if he has just set something down
export function printStep() {
  const s = G.skier,
    at = s.turns.at,
    bare = s.rock > 0.5 || s.slick > 0.6;
  if (at && at !== pole) {
    pole = at;
    if (!bare) lay('pole', s.yaw, at.x, at.z, 0.03 + 0.05 * s.soft);
  }
  const side = s.print * 2 - 3; // -1 his left foot, 1 his right
  if (s.print) {
    s.print = 0;
    if (bare) return;
    const x = s.p.x + Math.cos(s.yaw) * side * 0.13 + Math.sin(s.yaw) * 0.25,
      z = s.p.z + Math.sin(s.yaw) * side * 0.13 - Math.cos(s.yaw) * 0.25;
    lay(s.sink > 0.07 ? 'hole' : 'boot', s.yaw + side * 0.1, x, z, 0.028 + Math.min(0.17, s.sink * 0.9), side);
  }
  // a ski he had in the air is down again: here he stepped
  if (s.foot || s.kit || s.air || s.fall || s.sit > 0.2 || s.climb === 'walk' || !(s.climb || s.held)) return void (up = -1);
  const lift = s.skis[1].position.y - s.skis[0].position.y;
  if (up >= 0 && (Math.abs(lift) < 0.012 || lift > 0 !== up > 0)) {
    const k = s.skis[up];
    AT.copy(k.position).applyQuaternion(s.g.quaternion).add(s.g.position);
    F.set(0, 0, -1).applyQuaternion(k.quaternion).applyQuaternion(s.g.quaternion);
    if (!bare)
      lay(
        s.sink > 0.05 ? 'shelf' : 'ski',
        Math.atan2(F.x, -F.z),
        AT.x,
        AT.z,
        0.022 + 0.03 * ss(8, 25, s.slope) + Math.min(0.07, s.sink * 0.6),
      );
    up = -1;
  }
  if (Math.abs(lift) > 0.025) up = +(lift > 0);
}
