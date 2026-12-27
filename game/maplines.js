// Lines on the map: his line, the usual climbing route, and the way you have come.
import * as THREE from 'three';
import { along, base, T } from './core.js';
import { V3, scene } from './render.js';
import { G } from './state.js';
import { TONE } from './pistes.js';
import { railways } from './railway.js';

// lines on the map: hidden behind mountains, but let through a little so that the snow they lie on does not swallow them; thinner as you zoom in
export const lineS = { value: 1 },
  lineMat = (color, r) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    m.onBeforeCompile = s => {
      s.uniforms.uS = lineS;
      s.vertexShader =
        'uniform float uS;\n' +
        s.vertexShader
          .replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${r.toFixed(1)} * (uS - 1.);`)
          .replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n{ float L = length(mvPosition.xyz); vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - min(.5, (25. + 85. * uS) / L)), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }',
          );
    };
    m.customProgramCacheKey = () => 'line' + r;
    return m;
  };
// the lines of the mountain itself
export function routeLines() {
  const tube = (l, c, r, y, dots) => {
    const v = [];
    for (let d = 0; d < l.len; d += 60) {
      const p = along(d, l);
      v.push(new V3(p[0], base(p[0], p[1]) + y, p[1]));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), v.length * 2, r, 5);
    if (dots) g.setIndex([...g.index.array].filter((_, i) => Math.floor(i / 30) % 2)); // every other piece of it
    const m = new THREE.Mesh(g, lineMat(c, r));
    m.renderOrder = 5;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const iron = [];
  for (const { R, spot } of railways) {
    // the railway, a thin dark line
    const v = [];
    for (let s = 0; s < R.long; s += 60) {
      const p = spot(s);
      v.push(new V3(p[0], p[1] + 14, p[2]));
    }
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), v.length * 2, 5, 5),
      lineMat(new THREE.Color(0.02, 0.02, 0.03), 5),
    );
    m.renderOrder = 4;
    m.visible = false;
    scene.add(m);
    iron.push(m);
  }
  if (T.pistes) return (G.routeM = T.pistes.map(p => tube(p, new THREE.Color(TONE[p.grade]), 9, 16, p.shown)));
  G.routeM = [
    T.climb && tube(T.climb, new THREE.Color(0.75, 0.85, 1), 7, 14),
    tube(T.line, new THREE.Color(0.62, 0.012, 0.004), 13, 22),
    ...iron,
  ].filter(Boolean);
}
// your own way down
export function mine() {
  if (G.mine) {
    scene.remove(G.mine);
    G.mine = null;
  }
  if (G.path?.length > 3) {
    const v = G.path.map(p => new V3(p[0], base(p[0], p[1]) + 30, p[1]));
    G.mine = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), Math.min(1500, v.length * 2), 11, 5),
      lineMat(new THREE.Color(0.004, 0.06, 0.62), 11),
    );
    G.mine.renderOrder = 6;
    scene.add(G.mine);
  }
}
