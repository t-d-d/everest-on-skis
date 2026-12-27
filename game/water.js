// Lakes and streams, where they really are (`water` in ground/built.json, made by the mountain's own tools). lakes: how high the water lies, and its shore. streams: one list for each, [x, z, height of the water, how wide it is] every few metres, no wider than 0.3 where snow lies over it.
// The ground has their beds in it already. This lays the water in, and says when he is in it.
import * as THREE from 'three';
import { height } from './core.js';
import { DAY } from './day.js';
import { T, measured } from './map.js';
import { snd } from './voice.js';
import { LAKE, STREAM, Solid } from './solid.js';

const OPEN = 0.3,
  EDGE = 0.35, // metres it goes in under the snow on both sides
  LONG = 120, // metres in one piece
  CELL = 12,
  SKIS = 0.95, // narrower than this, and his skis reach across it
  HEARD = 34; // metres
const cells = new Map(),
  key = (x, z) => Math.floor(x / CELL) + '/' + Math.floor(z / CELL);
let lakes = [];
export const water = { streams: [], lakes: [] }; // for the tests

export function waterInit() {
  const w = T.built?.water;
  if (!w || (w.on && w.on !== DAY.k)) return;
  lakes = w.lakes.map(l => {
    const p = [];
    for (let i = 0; i < l.at.length; i += 2) p.push([l.at[i], l.at[i + 1]]);
    const x = p.map(q => q[0]),
      z = p.map(q => q[1]);
    return { y: l.y, p, box: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)] };
  });
  Object.assign(water, { streams: w.streams, lakes });
  for (const l of lakes) {
    const s = new Solid([l.p[0][0], l.y, l.p[0][1]]),
      y = l.y + 0.4; // the coarse ground far off is a little uneven
    for (const t of THREE.ShapeUtils.triangulateShape(l.p.map(q => new THREE.Vector2(...q)), [])) s.piece(t.map(k => [l.p[k][0], y, l.p[k][1]]), [0, 0, 0], { kind: LAKE, n: [0, 1, 0] }); // prettier-ignore
    s.stand();
  }
  for (const a of w.streams) {
    const n = a.length / 4,
      at = i => a.slice(i * 4, i * 4 + 4);
    let s = null,
      from = 0,
      far = 0;
    for (let i = 0; i < n - 1; i++) {
      const [p, q] = [at(i), at(i + 1)],
        dx = q[0] - p[0],
        dz = q[1] - p[1],
        l = Math.hypot(dx, dz) || 1;
      if (p[3] > OPEN && q[3] > OPEN && measured(p[0], p[1]) > 0.5) {
        if (!s || far - from > LONG) {
          s?.stand();
          s = new Solid([p[0], p[2], p[1]]);
          from = far;
        }
        // both ends of a piece are cut the same way as the next, or there would be gaps in the bends
        const across = (i, e) => {
            const [b, c] = [at(Math.max(0, i - 1)), at(Math.min(n - 1, i + 1))],
              m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1,
              w = (e[3] / 2 + EDGE) / m;
            return [-1, 1].map(k => [e[0] - (c[1] - b[1]) * w * k, e[2], e[1] + (c[0] - b[0]) * w * k]);
          },
          [a0, a1] = across(i, p),
          [b0, b1] = across(i + 1, q),
          steep = Math.min(1, Math.max(0, p[2] - q[2]) / l / 0.45);
        s.piece([a0, a1, b1, b0], [steep, p[3] / 4, 0], { kind: STREAM, n: [0, 1, 0], uv: [[-p[3] / 2, far], [p[3] / 2, far], [q[3] / 2, far + l], [-q[3] / 2, far + l]] }); // prettier-ignore
        const k = key(p[0], p[1]);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push([p, q, l]);
      }
      far += l;
    }
    s?.stand();
  }
}
const inside = (p, x, z) => {
  let k = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; // prettier-ignore
  return k;
};
// is there water at a place, and is he down in it? 'lake', 'stream', 'trickle' (a small one, which does not hold him) or ''
export function wet(x, y, z) {
  for (const l of lakes)
    if (y < l.y + 0.15 && x > l.box[0] && z > l.box[1] && x < l.box[2] && z < l.box[3] && height(x, z, 1) < l.y - 0.1 && inside(l.p, x, z))
      return 'lake';
  if (!cells.size) return '';
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      for (const [p, q, l] of cells.get(key(x + i * 4, z + j * 4)) ?? []) {
        const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / (l * l))),
          mix = k => p[k] + (q[k] - p[k]) * t;
        if (Math.hypot(mix(0) - x, mix(1) - z) < mix(3) / 2 + 0.1 && y < mix(2) + 0.12) return mix(3) > SKIS ? 'stream' : 'trickle';
      }
  return '';
}
// how loud a stream is at a place, 0 to 1, and how much of it is on the side (sx, sz) points to, -1 to 1
export function hear(x, y, z, sx, sz) {
  let loud = 0,
    side = 0;
  if (!cells.size) return [0, 0];
  for (let i = -3; i < 4; i++)
    for (let j = -3; j < 4; j++)
      for (const [p, q, l] of cells.get(key(x + i * CELL, z + j * CELL)) ?? []) {
        const dx = p[0] - x,
          dz = p[1] - z,
          d = Math.hypot(dx, p[2] - y, dz);
        if (d > HEARD) continue;
        const v = Math.min(1, 0.45 + 0.3 * p[3] + (p[2] - q[2]) / l) * (1 - d / HEARD) ** 2;
        side += (v * v * (dx * sx + dz * sz)) / Math.max(d, 3);
        loud += v * v;
      }
  return loud ? [Math.min(1, Math.sqrt(loud) * 0.5), side / loud] : [0, 0];
}
let wait = 0;
// ear: where the picture is taken from
export function waterStep(dt, ear) {
  if (!cells.size || (wait -= dt) > 0) return;
  wait = 0.12;
  const e = ear.matrixWorld.elements,
    [v, side] = hear(ear.position.x, ear.position.y, ear.position.z, e[0], e[2]);
  snd.brook(v * 0.55, side);
}
