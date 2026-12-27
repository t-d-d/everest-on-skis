// The rope climbers fix on a steep slope and clip themselves to. It lies on the snow, held by a stake every so often.
// Where it is (MOUNTAIN.ropes): from and to: [place, metres past it], both on the first descent's line; beside: metres to the right of that line
import * as THREE from 'three';
import { T, along, height, progress } from './core.js';
import { DESCENTS, MOUNTAIN } from './day.js';
import { scene } from './render.js';
import { G } from './state.js';

const STEP = 1.5, // metres from one bend of it to the next
  STAKE = 48, // and from one stake to the next
  THICK = 0.011,
  SEEN = [90, 260]; // it gets too thin to see between these distances
export function ropes() {
  const d = DESCENTS[0],
    L = T.routes.find(r => r.name === d.road),
    at = ([k, more]) => {
      const p = d.places.find(q => q.k === k);
      return progress(p.x, p.z, L).d + more;
    };
  for (const r of MOUNTAIN.ropes) lay(L, at(r.from), at(r.to), r.beside);
}
function lay(L, d0, d1, beside) {
  const spot = d => {
      const a = along(d, L),
        b = along(d + 4, L),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        o = beside + 0.35 * Math.sin(d / 7.3) + 0.2 * Math.sin(d / 2.9);
      return [a[0] - ((b[1] - a[1]) / l) * o, a[1] + ((b[0] - a[0]) / l) * o];
    },
    n = Math.floor((d1 - d0) / STAKE),
    stakes = [],
    long = STAKE / STEP,
    P = [],
    I = [],
    [ox, oz] = spot(d0),
    oy = height(ox, oz, 1);
  for (let i = 0; i <= n * long; i++) {
    const [x, z] = spot(d0 + i * STEP),
      near = Math.min(i % long, long - (i % long)) * STEP, // metres to the nearest stake, where it is tied higher up
      y = height(x, z, 1) + 0.05 + 0.27 * Math.exp(-near / 1.6);
    if (i % long === 0) stakes.push([x, y, z]);
    // three thin sides are enough
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      P.push(x - ox + Math.cos(a) * THICK, y - oy + Math.sin(a) * THICK, z - oz + Math.cos(a) * THICK);
      if (i) {
        const q = i * 3 + k,
          w = i * 3 + ((k + 1) % 3);
        I.push(q - 3, q, w - 3, w - 3, q, w);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({
    color: 0xd8541c,
    roughness: 0.8,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>\n gl_FragColor.a*=1.-smoothstep(${SEEN[0]}.,${SEEN[1]}.,length(vViewPosition));`,
    );
  };
  const line = new THREE.Mesh(g, m),
    st = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.045, 0.62, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xaeb6bd, roughness: 0.4, metalness: 0.5 }),
      stakes.length,
    ),
    M = new THREE.Matrix4();
  line.position.set(ox, oy, oz);
  stakes.forEach((p, i) => st.setMatrixAt(i, M.makeRotationZ(0.12).setPosition(p[0], p[1] - 0.2, p[2])));
  st.frustumCulled = false;
  scene.add(line, st);
  (G.ropes ??= []).push(line);
}
