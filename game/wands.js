// Bamboo wands beside the line, for those who want the way shown.
import * as THREE from 'three';
import { T, along, cwmAt, height } from './core.js';
import { G } from './state.js';
import { scene } from './render.js';

const CLOTH = { roughness: 0.8, side: THREE.DoubleSide };
export function wands() {
  const pts = [];
  for (let d = 45; d < T.line.len - 60; d += 62) {
    const a = along(d),
      b = along(d + 4),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      s = (pts.length % 2 ? 1 : -1) * 2.6;
    const x = a[0] - ((b[1] - a[1]) / l) * s,
      z = a[1] + ((b[0] - a[0]) / l) * s;
    pts.push(cwmAt(x, z) > 0.5 && pts.length % 2 ? null : [x, height(x, z, 1), z]); // half as many on the smooth glacier
  }
  const w = pts.filter(Boolean),
    st = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.014, 0.018, 1.9, 5),
      new THREE.MeshStandardMaterial({ color: 0xc9a35a, ...CLOTH }),
      w.length,
    ),
    fl = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.42, 0.26).translate(0.22, 0, 0),
      new THREE.MeshStandardMaterial({ color: 0xff4a1c, ...CLOTH }),
      w.length,
    ),
    m = new THREE.Matrix4();
  w.forEach((p, i) => {
    st.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 0.8, p[2]));
    fl.setMatrixAt(i, m.makeRotationY(i * 1.3 + 0.5).setPosition(p[0], p[1] + 1.55, p[2]));
  });
  st.frustumCulled = fl.frustumCulled = false;
  G.wandM = [st, fl];
  scene.add(st, fl);
}
