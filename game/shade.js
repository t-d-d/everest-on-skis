// The shadows that lifts and buildings throw on the snow. The ground's own shadow map is far too coarse for a pylon, so they are drawn as seen from above, into a picture the ground looks up: red is shadow, green is how closed in the snow is beside a wall. The sun moves slowly, so this is seldom done again
import * as THREE from 'three';
import { base, T } from './core.js';
import { U } from './light.js';
import { G } from './state.js';
import { V3 } from './render.js';
import { terr } from './tiles.js';

const drawn = new V3();
let cv,
  g,
  map,
  things,
  box = [0, 0, 1, 1],
  k = 1; // pixels a metre
// things: { houses: [{ p: corners of the walls, top: height above each, low: true if it is closed down to the snow, or how far down it goes }], posts: [from, to, width], lines: [[places], width] }, places are [x, y, z]
export function shadeInit(all) {
  things = all;
  const L = T.low,
    x0 = Math.min(...L.map(l => l.x)),
    z0 = Math.min(...L.map(l => l.z)),
    x1 = Math.max(...L.map(l => l.x + l.w * l.step)),
    z1 = Math.max(...L.map(l => l.z + l.h * l.step));
  box = [x0, z0, x1 - x0, z1 - z0];
  k = (matchMedia('(pointer:coarse)').matches ? 2048 : 4096) / Math.max(box[2], box[3]);
  cv = Object.assign(document.createElement('canvas'), { width: Math.round(box[2] * k), height: Math.round(box[3] * k) });
  g = cv.getContext('2d');
  map = new THREE.CanvasTexture(cv);
  map.flipY = false;
  map.format = THREE.RGFormat;
  map.anisotropy = 4;
  terr.uniforms.tBu.value = map;
  terr.uniforms.uBu.value.set(...box);
}
// where the shadow of a place falls
function cast([x, y, z], s) {
  let a = 0,
    b = 0;
  const under = t => y - s.y * t < base(x - s.x * t, z - s.z * t);
  while (!under(b)) {
    a = b;
    b = b * 1.25 + 1.5;
    if (b > 900) return null;
  }
  for (let i = 0; i < 7; i++) {
    const m = (a + b) / 2;
    if (under(m)) b = m;
    else a = m;
  }
  return [(x - s.x * b - box[0]) * k, (z - s.z * b - box[1]) * k];
}
export function shadeStep() {
  const s = U.uSun.value;
  if (!things || drawn.distanceTo(s) < (G.state === 'play' ? 0.07 : 0.012)) return;
  drawn.copy(s);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'lighten';
  g.lineJoin = g.lineCap = 'round';
  const at = p => [(p[0] - box[0]) * k, (p[2] - box[1]) * k],
    path = (p, shut) => {
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      if (shut) g.closePath();
    };
  for (const h of things.houses)
    if (h.low === true)
      for (const [w, c] of [
        [7, 26],
        [4, 60],
        [2, 100],
        [0.8, 140],
      ]) {
        g.strokeStyle = `rgb(0,${c},0)`;
        g.lineWidth = w * k;
        path(h.p.map(at), true);
        g.stroke();
      }
  if (s.y > 0.02) {
    g.fillStyle = g.strokeStyle = '#f00';
    for (const h of things.houses) {
      const top = h.p.map((p, i) => cast([p[0], h.top[i], p[2]], s)),
        low = h.p.map((p, i) => (h.low === true ? at(p) : cast([p[0], h.top[i] - h.low, p[2]], s)));
      if (top.includes(null) || low.includes(null)) continue;
      g.lineWidth = 0.6;
      const fill = p => {
        path(p, true);
        g.fill();
        g.stroke();
      };
      fill(top);
      fill(low);
      top.forEach((_, i) => {
        const j = (i + 1) % top.length;
        fill([low[i], low[j], top[j], top[i]]);
      });
    }
    for (const [a, b, w] of things.posts) {
      const p = cast(a, s),
        q = cast(b, s);
      if (!p || !q) continue;
      g.lineWidth = Math.max(1, w * k);
      path([p, q]);
      g.stroke();
    }
    for (const [p, w] of things.lines) {
      g.strokeStyle = `rgb(${Math.round(255 * Math.min(1, w * k * 1.6))},0,0)`; // thinner than a pixel: fainter
      g.lineWidth = 1;
      let on = [];
      for (const q of p) {
        const c = cast(q, s);
        if (c) on.push(c);
        else on = [];
        if (on.length === 2) {
          path(on);
          g.stroke();
          on.shift();
        }
      }
    }
  }
  map.needsUpdate = true;
}
