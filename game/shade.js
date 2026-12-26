// The shadows that lifts and buildings throw on the snow. The ground's own shadow map is far too coarse for a pylon, so they are drawn as seen from above, into a picture the ground looks up: red is shadow, green is how closed in the snow is beside a wall. The sun moves slowly, so this is seldom done again
import * as THREE from 'three';
import { base, T } from './core.js';
import { U } from './light.js';
import { G } from './state.js';
import { V3 } from './render.js';
import { terr } from './tiles.js';

const drawn = new V3();
let tv, // the trees' part of the picture, which is made a little at a time
  tg,
  wood,
  todo = null;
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
// trees: see trees.js. There are far too many to do at once while he skis
export function shadeTrees(all) {
  const a = all.at,
    [x0, z0, w, h] = box;
  wood = [];
  for (let k = 0; k < a.length; k += 7) if (a[k] > x0 && a[k + 2] > z0 && a[k] < x0 + w && a[k + 2] < z0 + h) wood.push(k);
  wood.at = a;
  tv = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  tg = tv.getContext('2d');
  drawn.set(0, 0, 0);
}
function wooded(n) {
  const { s } = todo,
    a = wood.at;
  tg.globalCompositeOperation = 'lighten';
  for (const to = Math.min(wood.length, todo.i + n); todo.i < to; todo.i++) {
    const q = wood[todo.i],
      x = a[q],
      y = a[q + 1],
      z = a[q + 2],
      h = a[q + 3],
      r = a[q + 4],
      bare = a[q + 5] > 0,
      X = (x - box[0]) * k,
      Z = (z - box[1]) * k;
    tg.fillStyle = bare ? '#003000' : '#006a00'; // less of the sky is seen under it
    tg.beginPath();
    tg.arc(X, Z, Math.max(1, r * 1.25 * k), 0, 7);
    tg.fill();
    if (s.y < 0.02) continue;
    const tip = cast([x, y + h, z], s);
    if (!tip) continue;
    const l = Math.hypot(tip[0] - X, tip[1] - Z) || 1,
      n = [(-(tip[1] - Z) / l) * r * 0.8 * k, ((tip[0] - X) / l) * r * 0.8 * k];
    tg.fillStyle = bare ? '#700000' : '#e00000';
    tg.beginPath();
    tg.moveTo(X + n[0], Z + n[1]);
    tg.lineTo(...tip);
    tg.lineTo(X - n[0], Z - n[1]);
    tg.fill();
  }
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
  const s = U.uSun.value,
    still = G.state !== 'play';
  if (!things) return;
  if (!todo) {
    const far = drawn.distanceTo(s);
    if (far < (still ? 0.012 : 0.07)) return;
    todo = { i: 0, s: s.clone(), n: !drawn.lengthSq() ? 1e9 : still || far > 0.2 ? 5000 : 600 }; // how many trees in a frame
    drawn.copy(s);
    if (wood) {
      tg.globalCompositeOperation = 'source-over';
      tg.fillStyle = '#000';
      tg.fillRect(0, 0, tv.width, tv.height);
    }
  }
  if (wood) wooded(todo.n);
  if (wood && todo.i < wood.length) return; // the old picture stays until the new one is whole
  paint(todo.s);
  todo = null;
}
function paint(s) {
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
  if (wood) {
    g.globalCompositeOperation = 'lighten';
    g.drawImage(tv, 0, 0);
  }
  map.needsUpdate = true;
}
