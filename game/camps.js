// The camps: tents, flags and a mess tent wherever the mountain's file puts them, and the welcome at the end of each descent.
// A camp: at: the name of a place, or [x, z]; beside: [d, s], tents stand in sight of the line, d metres further along it than the place and s to its right (not for the place where a descent ends); tents: [x, z, colour, which way it faces, size] from there;
// village: { tents, colours }, so many in a widening ring; mess: [x, z, which way it faces]; walls: metres high, blocks of snow round the windward side of every tent; sledges: [x, z, which way it points]; flags: strings of prayer flags, each [from, to, height, how many]
import * as THREE from 'three';
import { height, T, along, progress } from './core.js';
import { lerp } from './math.js';
import { DESCENTS, MOUNTAIN } from './day.js';
import { V3, scene } from './render.js';
import { lamp, GLOW } from './light.js';

export const tents = []; // [x, z, radius]: what he can run into
const std = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide });
const still = new THREE.Group(); // things that never move are put here first, then joined into one shape for each camp and finish, so a camp is two draws and not a hundred
const FLAGS = MOUNTAIN.flags;

const dome = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2);
function tent(x, z, c, ry = 0, s = 1) {
  const m = new THREE.Mesh(dome, std(c, CLOTH));
  m.scale.set(1.55 * s, 1.15 * s, 1.15 * s);
  m.rotation.y = ry;
  m.position.set(x, height(x, z, 1) - 0.12, z);
  still.add(m);
  tents.push([x, z, 1.3 * s]);
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.52, 14), std(0x1d2024));
  d.position.set(0, 0.36, 1.005);
  d.rotation.x = -0.38;
  m.add(d);
  for (const a of [0.8, -0.8]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.012, 0.018, 5, 24, Math.PI), std(0xf3c23a));
    r.rotation.y = a;
    m.add(r);
  }
}
// blocks sawn out of the snow and stacked round the side the wind comes from
function wall(x, z, s, high) {
  const [wx, wz] = MOUNTAIN.wind,
    into = Math.atan2(-wz, -wx),
    r = 2.35 * s,
    long = 0.62,
    tall = 0.32,
    each = long / r,
    n = Math.round(3.5 / each);
  for (let k = 0; k < Math.round(high / tall); k++)
    for (let i = k; i < n - k; i++) {
      const h = Math.sin(i * 12.99 + k * 78.2 + x) * 43758.5,
        odd = h - Math.floor(h),
        a = into + (i - (n - 1) / 2 + (k % 2) / 2) * each,
        px = x + Math.cos(a) * r,
        pz = z + Math.sin(a) * r,
        m = new THREE.Mesh(new THREE.BoxGeometry(0.34, tall * 0.96, long * (0.9 + 0.08 * odd)), std(odd > 0.5 ? 0xe9eff6 : 0xdfe8f2, 0.95));
      m.position.set(px, height(px, pz, 1) + tall * (k + 0.38), pz);
      m.rotation.set(0.05 * (odd - 0.5), -a + 0.14 * (odd - 0.5), 0.06 * (odd - 0.5));
      still.add(m);
    }
  tents.at(-1)[2] = Math.max(tents.at(-1)[2], r - 0.2);
}
// what is pulled up a glacier: a long plastic sledge with a bag strapped on it
function sledge(x, z, ry) {
  const g = new THREE.Group();
  for (const [w, h, d, c, y, k] of [
    [0.56, 0.1, 1.5, 0xd8541c, 0.08, 0],
    [0.44, 0.3, 0.95, 0x23262c, 0.26, -0.12],
    [0.46, 0.31, 0.05, 0xe8e4da, 0.26, 0.1],
    [0.46, 0.31, 0.05, 0xe8e4da, 0.26, -0.34],
  ]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(c));
    m.position.set(0, y, k);
    g.add(m);
  }
  g.position.set(x, height(x, z, 1), z);
  g.rotation.y = ry;
  still.add(g);
}
// a bamboo wand with a scrap of cloth on it
function wand(x, z, i) {
  const y = height(x, z, 1),
    p = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 2, 5), std(0xc9a35a)),
    c = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), std(i % 2 ? 0x16181c : 0xff4a1c));
  p.position.set(x, y + 0.85, z);
  c.rotation.y = Math.atan2(-MOUNTAIN.wind[1], MOUNTAIN.wind[0]) + 0.25 * Math.sin(i * 7.7);
  c.position.set(x + Math.cos(c.rotation.y) * 0.22, y + 1.68, z - Math.sin(c.rotation.y) * 0.22);
  still.add(p, c);
}
function village(x, z, { tents: n, colours }) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = 14 + i * 5.2;
    tent(x + Math.cos(a) * r * 0.55, z + Math.sin(a) * r, colours[i % colours.length], a, i % 7 ? 1 : 2.1);
  }
}
function mess(x, z, ry) {
  const g = new THREE.Group(),
    box = (w, h, d, c, x, y, z, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(c));
      m.position.set(x, y, z);
      m.rotation.z = rz;
      g.add(m);
    };
  box(3.6, 1.5, 5.4, 0x2a5f8f, 0, 0.7, 0);
  box(2.15, 0.05, 5.7, 0xe2b32a, 0.93, 1.78, 0, -0.5);
  box(2.15, 0.05, 5.7, 0xe9ecee, -0.93, 1.78, 0, 0.5);
  box(0.9, 1.3, 0.04, 0x14202c, 0, 0.65, 2.71);
  g.position.set(x, height(x, z, 1) - 0.15, z);
  g.rotation.y = ry;
  still.add(g);
  tents.push([x, z, 2.6]);
}
// a string of k flags from a to b, hgt metres above the snow at both ends
function flags(a, b, hgt, k) {
  const P = [],
    C = [],
    c = new THREE.Color(),
    y0 = height(a[0], a[1], 1) + hgt,
    y1 = height(b[0], b[1], 1) + hgt;
  for (let i = 0; i < k; i++) {
    const f = t => [lerp(a[0], b[0], t), lerp(y0, y1, t) - Math.sin(Math.PI * t) * hgt * 0.55, lerp(a[1], b[1], t)],
      p = f((i + 0.08) / k),
      q = f((i + 0.92) / k),
      h = 0.24;
    P.push(...p, ...q, q[0], q[1] - h, q[2], ...p, q[0], q[1] - h, q[2], p[0], p[1] - h, p[2]);
    c.set(FLAGS[i % FLAGS.length]);
    for (let j = 0; j < 6; j++) C.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.translate(-a[0], 0, -a[1]);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  m.position.set(a[0], 0, a[1]);
  still.add(m);
}
// the end of a descent: flags on poles down both sides of the last metres, or wands, and what tents its place asks for ([metres past the spot where he stops, metres to the right, colour, which way it faces])
function finish(b) {
  const at = (a, s) => [b.tx + b.ux * a - b.uz * s, b.tz + b.uz * a + b.ux * s];
  for (const s of [-5.4, 5.4]) {
    if (!FLAGS) {
      for (let i = 0; i < 9; i++) wand(...at(6 - i * 4.5, s * (1 + i * 0.03)), i);
      continue;
    }
    flags(at(-30, s * 1.25), at(-11, s), 2.6, 30);
    flags(at(-11, s), at(6, s), 2.6, 27);
    for (const q of [at(-30, s * 1.25), at(-11, s), at(6, s)]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 3, 6), std(0x8b6a48));
      m.position.set(q[0], height(q[0], q[1], 1) + 1.15, q[1]);
      still.add(m);
    }
  }
  for (const [a, s, c, r] of b.tents ?? []) tent(...at(a, s), c, r);
}

const lineOf = d => T.routes.find(r => r.name === d.road);
// where each descent can end
export const ends = () => DESCENTS.flatMap(d => [d.places.at(-1), ...(d.more ?? []).filter(p => p.end)].map(e => [d, e]));
// where the middle of each camp is: tx, tz of its place. And at the end of each descent, the way he comes in: ux, uz
function settleOn() {
  for (const d of DESCENTS)
    for (const p of [...d.places, ...(d.more ?? [])]) {
      p.tx = p.x;
      p.tz = p.z;
    }
  for (const [d, e] of ends()) {
    const L = T.routes.find(r => r.name === e.on?.[0]) ?? lineOf(d),
      a = along(1e9, L),
      b = along(L.len - 20, L),
      l0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
    [e.tx, e.tz] = e.stop ?? [a[0] + ((a[0] - b[0]) / l0) * 15, a[1] + ((a[1] - b[1]) / l0) * 15]; // he stops here, just past the end of the line
    const l = Math.hypot(e.tx - a[0], e.tz - a[1]);
    e.ux = (e.tx - a[0]) / l;
    e.uz = (e.tz - a[1]) / l;
  }
  for (const c of MOUNTAIN.camps) {
    if (!c.beside) continue;
    const [d, s] = c.beside,
      D = DESCENTS.find(q => q.places.some(p => p.k === c.at)),
      p = D.places.find(p => p.k === c.at),
      R = lineOf(D),
      at = progress(p.x, p.z, R).d + d,
      a = along(at, R),
      b = along(at + 6, R),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    p.tx = a[0] - ((b[1] - a[1]) / l) * s;
    p.tz = a[1] + ((b[0] - a[0]) / l) * s;
  }
}
const middle = c => {
  if (Array.isArray(c.at)) return c.at;
  for (const d of DESCENTS) for (const p of d.places) if (p.k === c.at) return [p.tx, p.tz];
};
export function camps() {
  settleOn();
  const all = MOUNTAIN.camps.map(c => [c, ...middle(c)]);
  for (const [c, x, z] of all) {
    for (const [a, b, ...rest] of c.tents ?? []) {
      tent(x + a, z + b, ...rest);
      if (c.walls) wall(x + a, z + b, rest[2] ?? 1, c.walls);
    }
    for (const [a, b, r] of c.sledges ?? []) sledge(x + a, z + b, r);
    if (c.village) village(x, z, c.village);
    if (c.mess) mess(x + c.mess[0], z + c.mess[1], c.mess[2]);
  }
  for (const [, e] of ends()) finish(e);
  for (const [c, x, z] of all) for (const [a, b, h, n] of c.flags ?? []) flags([x + a[0], z + a[1]], [x + b[0], z + b[1]], h, n);
  join();
}

const CLOTH = 0.55; // how rough tent cloth is, which is also how it is told from the rest here
const UP = 6000; // heights are kept from here, so that the numbers stay small enough to be exact
function join() {
  still.updateMatrixWorld(true);
  const by = new Map(),
    v = new V3(),
    n = new V3(),
    nm = new THREE.Matrix3(),
    mats = {};
  still.traverse(o => {
    if (!o.isMesh) return;
    const e = o.matrixWorld.elements,
      X = Math.round(e[12] / 500) * 500,
      Z = Math.round(e[14] / 500) * 500,
      k = X + '/' + Z + '/' + o.material.roughness;
    if (!by.has(k)) by.set(k, { X, Z, r: o.material.roughness, P: [], N: [], C: [], I: [] });
    const b = by.get(k),
      g = o.geometry,
      a = g.attributes,
      at = b.P.length / 3;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
      b.P.push(v.x - X, v.y - UP, v.z - Z);
      b.N.push(n.x, n.y, n.z);
      if (a.color) b.C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
      else b.C.push(o.material.color.r, o.material.color.g, o.material.color.b);
      b.I.push(g.index ? 0 : at + i);
    }
    if (g.index) {
      b.I.length -= a.position.count;
      for (const i of g.index.array) b.I.push(at + i);
    }
  });
  const cloth =
    (lamp.tents =
    mats[CLOTH] =
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: CLOTH,
        side: THREE.DoubleSide,
        emissive: 0xffffff,
        emissiveIntensity: lamp.k * GLOW,
      }));
  cloth.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor;');
  }; // tents glow in their own colour after dark
  for (const b of by.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.C, 3));
    g.setIndex(b.I);
    const m = new THREE.Mesh(
      g,
      (mats[b.r] ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: b.r, side: THREE.DoubleSide })),
    );
    m.position.set(b.X, UP, b.Z);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    scene.add(m);
  }
}
