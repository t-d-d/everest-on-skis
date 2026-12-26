// Bamboo wands beside the line, for those who want the way shown. Beside marked pistes they are in the piste's colour.
import { PLACES } from './places.js';
import * as THREE from 'three';
import { T, along, cwmAt, height } from './core.js';
import { G } from './state.js';
import { scene } from './render.js';
import { TONE, marked } from './pistes.js';

const CLOTH = { roughness: 0.8, side: THREE.DoubleSide };
export function wands() {
  const pts = [],
    walk = PLACES[0].foot ? PLACES[1].d : 0;
  for (const r of T.pistes ? marked() : [T.line])
    for (let d = 45; d < r.len - (T.pistes ? 20 : 60); d += 62) {
      const a = along(d, r),
        b = along(d + 4, r),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        s = (pts.length % 2 ? 1 : -1) * (T.pistes ? 7 : d < walk ? 1 : 2.6); // a piste has a pole at each side, and a crest no room for one further out
      const x = a[0] - ((b[1] - a[1]) / l) * s,
        z = a[1] + ((b[0] - a[0]) / l) * s;
      pts.push(cwmAt(x, z) > 0.5 && pts.length % 2 ? null : [x, height(x, z, 1), z, TONE[r.grade] ?? 0xff4a1c]); // half as many on the smooth glacier
    }
  const w = pts.filter(Boolean),
    st = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.014, 0.018, 1.9, 5),
      new THREE.MeshStandardMaterial({ color: 0xc9a35a, ...CLOTH }),
      w.length,
    ),
    fl = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.42, 0.26).translate(0.22, 0, 0),
      new THREE.MeshStandardMaterial(CLOTH),
      w.length,
    ),
    m = new THREE.Matrix4();
  w.forEach((p, i) => {
    st.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 0.8, p[2]));
    fl.setMatrixAt(i, m.makeRotationY(i * 1.3 + 0.5).setPosition(p[0], p[1] + 1.55, p[2]));
    fl.setColorAt(i, new THREE.Color(p[3]));
  });
  st.frustumCulled = fl.frustumCulled = false;
  G.wandM = [st, fl];
  scene.add(st, fl);
}
