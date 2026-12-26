// The lifts of a mountain that has any: pylons, cables, and what hangs from them, running. Where each pylon stands, how high it is and how it leans were measured (ground/built.json, made by the mountain's own tools).
// A lift: kind (below), speed in m/s, every: metres from one chair to the next, half: from the middle to each cable, sag: how far a cable hangs, over the square of its span, at: [x, z, height of the cables, how far the foot is uphill of the top], bottom station first, top station last
import * as THREE from 'three';
import { height } from './core.js';
import { MOUNTAIN } from './day.js';
import { G } from './state.js';
import { T } from './map.js';
import { V3, cam, scene } from './render.js';
import { COMMON } from './shaders.js';
import { terr } from './tiles.js';
import { CONCRETE, GLASS, PLAIN, SNOW, Solid } from './solid.js';
import { house, roofAt, shadow } from './houses.js';
import { shadeInit, shadeStep } from './shade.js';

const STEEL = [0.27, 0.285, 0.295],
  DARK = [0.05, 0.052, 0.055],
  BLACK = [0.018, 0.018, 0.02],
  WHITE = [0.52, 0.53, 0.525],
  CREAM = [0.46, 0.42, 0.31],
  RUBBER = [0.03, 0.03, 0.03];
// r: how thick a pylon is, top and foot; arm: how long a row of wheels is; lift: how high the frame on top; slow: it creeps through the stations; rope: thickness of the cable
const KINDS = {
  cabin: { r: [0.42, 0.62], arm: 7, wheels: 10, lift: 2.6, slow: true, rope: 0.054 },
  chair6: { r: [0.34, 0.55], arm: 5.2, wheels: 8, lift: 1.9, slow: true, rope: 0.05 },
  chair4: { r: [0.26, 0.42], arm: 3.4, wheels: 6, lift: 1.5, rope: 0.042 },
  tow: { r: [0.13, 0.2], arm: 1.5, wheels: 3, lift: 0, rope: 0.026 },
  tram: { rope: 0.055 },
};
const CELL = 400;
export const built = { near: () => [], shade: null };
const moving = [],
  posts = [], // [x, z, radius, foot, top]
  bars = [], // for their shadows: [from, to, width]
  lines = [];

// ---- pylons ----
const cells = new Map();
const cell = (x, z) => {
  const X = Math.round(x / CELL),
    Z = Math.round(z / CELL),
    k = X + '/' + Z;
  if (!cells.has(k)) cells.set(k, new Solid([X * CELL, MOUNTAIN.top.alt - 500, Z * CELL]));
  return cells.get(k);
};
function pylon(L, i) {
  const K = KINDS[L.kind],
    [x, z, y, lean] = L.at[i],
    [a, b] = [L.at[i - 1], L.at[i + 1]],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
    rise = (b[2] - a[2]) / l,
    s = cell(x, z),
    fx = x + d[0] * lean,
    fz = z + d[1] * lean,
    fy = height(fx, fz, 1),
    side = [-d[1], 0, d[0]],
    // places counted from under the cables: so far along the line, up, and to the right
    at = (e, u, r) => [x + d[0] * e - d[1] * r, y + rise * e + u, z + d[1] * e + d[0] * r];
  posts.push([fx, fz, K.r[1] + 0.25, fy, y]);
  bars.push([[fx, fy, fz], at(0, 0, 0), K.r[0] * 2.2], [at(0, 0, -L.half), at(0, 0, L.half), 0.5]);
  for (const r of [-L.half, L.half]) bars.push([at(-K.arm / 2, 0, r), at(K.arm / 2, 0, r), 0.8]);
  const far = y - fy,
    neck = at(0, -0.55, 0);
  s.tube([fx - d[0] * lean * (-1.5 / far), fy - 1.5, fz - d[1] * lean * (-1.5 / far)], neck, K.r[1], K.r[0], STEEL, 12);
  s.tube(
    [fx, fy - 1, fz],
    [fx - (d[0] * lean * 0.35) / far, fy + 0.35, fz - (d[1] * lean * 0.35) / far],
    K.r[1] + 0.22,
    K.r[1] + 0.18,
    STEEL,
    12,
  ); // its collar
  if (L.kind === 'tow') {
    s.beam(at(0, -0.3, -L.half - 0.2), at(0, -0.3, L.half + 0.2), 0.16, 0.2, STEEL, [d[0], 0, d[1]]);
    for (const r of [-L.half, L.half]) for (const e of [-0.5, 0, 0.5]) s.wheel(at(e, -0.16, r), side, 0.15, 0.07, DARK);
    return;
  }
  const n = K.wheels;
  // the ladder
  for (const r of [-0.2, 0.2])
    s.beam(
      [fx + d[0] * (K.r[1] + 0.12) - d[1] * r, fy + 1.5, fz + d[1] * (K.r[1] + 0.12) + d[0] * r],
      at(K.r[0] + 0.12, -0.9, r),
      0.05,
      0.05,
      STEEL,
    );
  for (let k = 2; k < far - 1.2; k += 0.6) {
    const t = k / far,
      e = lean * (1 - t) + K.r[1] + (K.r[0] - K.r[1]) * t + 0.12,
      p = r => [x + d[0] * e - d[1] * r, fy + k, z + d[1] * e + d[0] * r];
    s.beam(p(-0.2), p(0.2), 0.035, 0.035, STEEL);
  }
  // the arms, and at the end of each a row of wheels, with a walkway beside it
  s.beam(at(0, -0.72, -L.half - 0.3), at(0, -0.72, L.half + 0.3), 0.46, 0.5, STEEL, [d[0], rise, d[1]]);
  for (const r of [-L.half, L.half]) {
    const out = Math.sign(r),
      h = K.arm / 2,
      way = r + out * 0.75;
    s.beam(at(-h, -0.42, r), at(h, -0.42, r), 0.13, 0.26, DARK, side);
    for (let k = 0; k < n; k++) s.wheel(at(-h + ((k + 0.5) * K.arm) / n, -0.23, r), side, 0.2, 0.1, DARK, RUBBER);
    s.beam(at(-h - 0.2, -0.85, way), at(h + 0.2, -0.85, way), 0.6, 0.06, STEEL, side);
    for (const v of [0.05, -0.4]) s.beam(at(-h - 0.2, v, way + out * 0.3), at(h + 0.2, v, way + out * 0.3), 0.045, 0.045, STEEL);
    for (let k = 0; k <= 4; k++)
      s.beam(
        at(-h - 0.2 + (k * (K.arm + 0.4)) / 4, -0.85, way + out * 0.3),
        at(-h - 0.2 + (k * (K.arm + 0.4)) / 4, 0.05, way + out * 0.3),
        0.045,
        0.045,
        STEEL,
        side,
      );
    // the frame a chair is hoisted from
    for (const e of [-0.9, 0.9]) s.beam(at(e, -0.55, r * 0.55), at(0, K.lift, r), 0.1, 0.1, STEEL);
    s.beam(at(0, -0.6, 0), at(0, K.lift, r), 0.1, 0.1, STEEL);
  }
  s.beam(at(0, K.lift, -L.half - 0.5), at(0, K.lift, L.half + 0.5), 0.14, 0.18, STEEL);
}
// the end of a small lift: the great wheel the cable turns round, in its frame, on a post
function turn(L, end) {
  const [x, z, y] = L.at.at(end),
    q = L.at.at(end ? -2 : 1),
    l = Math.hypot(q[0] - x, q[1] - z),
    d = [(q[0] - x) / l, (q[1] - z) / l],
    s = cell(x, z),
    R = L.half,
    at = (e, u, r) => [x + d[0] * e - d[1] * r, y + u, z + d[1] * e + d[0] * r],
    fy = height(x, z, 1);
  posts.push([x, z, 0.9, fy, y]);
  s.wheel(at(0, 0, 0), [0, 1, 0], R, 0.18, [0.5, 0.42, 0.1], DARK, 6);
  if (L.kind === 'tow') return s.tube([x, fy - 1, z], at(0, 0.3, 0), 0.24, 0.18, STEEL, 10);
  s.beam([x, fy - 1.5, z], at(0, 0.35, 0), 0.9, 0.9, STEEL, [d[0], 0, d[1]]);
  for (const r of [-0.55, 0.55]) s.beam(at(-R - 0.3, 0.55, r), at(R + 4.5, 0.55, r), 0.24, 0.4, STEEL);
  s.hull(
    [
      [0.75, 1.15, 1.15, WHITE],
      [2, 1.1, 1.1, WHITE],
      [2.35, 1, 1, [1, 1, 1], SNOW],
    ],
    0.25,
    at(0.6, 0, 0),
  );
  for (const r of [-R, R]) for (let k = 0; k < 6; k++) s.wheel(at(R + 1 + k * 0.6, -0.2, r), [-d[1], 0, d[0]], 0.2, 0.1, DARK, RUBBER);
  s.beam(at(R + 2.5, 0.35, -R), at(R + 2.5, 0.35, R), 0.25, 0.25, STEEL);
}
// the mouth of a gondola's station: a white shell with a dark glass vault over it, out in front of the building
function mouth(L, end) {
  const [x, z, y] = L.at.at(end),
    q = L.at.at(end ? -2 : 1),
    l = Math.hypot(q[0] - x, q[1] - z),
    d = [(q[0] - x) / l, (q[1] - z) / l],
    s = cell(x, z),
    W = L.half + 1.5,
    at = (e, u, r) => [x + d[0] * e - d[1] * r, y + u, z + d[1] * e + d[0] * r],
    ring = e =>
      [
        ...[
          [-W * 0.94, -1.1],
          [-W, -0.7],
          [-W, 0.35],
          [-W * 0.93, 1.2],
          [-W * 0.74, 1.95],
          [-W * 0.42, 2.45],
        ],
        ...[[0, 2.6]],
        ...[
          [W * 0.42, 2.45],
          [W * 0.74, 1.95],
          [W * 0.93, 1.2],
          [W, 0.35],
          [W, -0.7],
          [W * 0.94, -1.1],
        ],
      ].map(([r, u]) => at(e, u, r)),
    [a, b] = [-3, 15];
  for (let k = 0; k < 8; k++) {
    const p = ring(a + ((b - a) * k) / 8),
      n = ring(a + ((b - a) * (k + 1)) / 8);
    for (let i = 0; i < 12; i++) {
      const glass = i > 1 && i < 10;
      s.piece([p[i], p[i + 1], n[i + 1], n[i]], glass ? BLACK : WHITE, glass ? { kind: GLASS, uv: Array(4).fill([0.6, 0.6]) } : {});
      if (glass) s.beam(n[i], n[i + 1], 0.16, 0.12, WHITE, [d[0], 0, d[1]]);
    }
  }
  const front = ring(b);
  for (let i = 0; i < 12; i++) s.beam(front[i], front[i + 1], 0.5, 0.28, WHITE, [d[0], 0, d[1]]);
  s.beam(at(b - 0.6, -0.95, -W), at(b - 0.6, -0.95, W), 0.7, 0.5, WHITE, [d[0], 0, d[1]]);
  const fy = p => [p[0], height(p[0], p[2], 1) - 1, p[2]];
  for (const r of [-0.9, 0.9]) s.beam(at(b - 3, -0.8, r), fy(at(b - 3, 0, r)), 0.7, 0.9, [0.3, 0.295, 0.28], [d[0], 0, d[1]], CONCRETE);
}
// where a cable car ends: over each of its two tracks a great bent girder with spoked wheels on it, leaning legs, and a platform with dark timber round it
function dock(L, end) {
  const [x, z, y] = L.at.at(end),
    q = L.at.at(end ? 0 : -1),
    l = Math.hypot(q[0] - x, q[1] - z),
    d = [(q[0] - x) / l, (q[1] - z) / l],
    falls = ((q[2] - y) / l) * 1 - 4 * L.sag * l, // how steeply the cable leaves
    side = [-d[1], 0, d[0]],
    s = new Solid([x, y, z]),
    PALE = [0.36, 0.375, 0.375],
    at = (e, u, r) => [x + d[0] * e - d[1] * r, y + u, z + d[1] * e + d[0] * r],
    bend = e => (e > 0 ? falls * e : 0) - Math.max(0, -e - 1.5) ** 2 * 0.055 - (e > -2 && e < 2 ? 0.02 * (2 - Math.abs(e)) : 0);
  for (const r of [-L.half, L.half]) {
    for (let e = -10; e < 5; e += 1) s.beam(at(e, bend(e) - 0.75, r), at(e + 1.04, bend(e + 1.04) - 0.75, r), 0.7, 1.1, PALE, side);
    for (let e = -9; e < 5; e += 0.7) s.wheel(at(e, bend(e) - 0.08, r), side, 0.17, 0.12, DARK);
    for (const [e, w] of [
      [-3.4, 1.45],
      [-0.6, 1.25],
    ])
      s.wheel(at(e, bend(e) + w - 0.1, r + (r > 0 ? -0.5 : 0.5)), side, w, 0.16, CREAM, CREAM, 8);
    const foot = (e, k) => {
      const p = at(e, 0, r * k);
      return [p[0], Math.max(height(p[0], p[2], 1) - 1, y - 16), p[2]];
    };
    s.beam(at(-2.5, bend(-2.5) - 1.1, r), foot(-6.5, 1), 0.75, 0.95, PALE, side);
    s.beam(at(2.6, bend(2.6) - 1.1, r), at(-5, -8.4, r), 0.4, 0.45, PALE, side);
    s.beam(at(-8.6, bend(-8.6) - 1.2, r), foot(-10.5, 1), 0.5, 0.6, PALE, side);
  }
  for (const e of [-8, -3, 1.5]) s.beam(at(e, bend(e) - 0.9, -L.half), at(e, bend(e) - 0.9, L.half), 0.45, 0.6, PALE);
  s.beam(at(-4, 1.8, -L.half - 0.6), at(-4, 1.8, L.half + 0.6), 0.9, 0.12, STEEL); // the walk across the top
  for (const e of [-3.6, -4.4]) s.beam(at(e, 2.9, -L.half - 0.6), at(e, 2.9, L.half + 0.6), 0.05, 0.05, STEEL);
  if (!end) return s.stand();
  // the machine room behind, white on top, and its wide platforms: one to the left, a round one to the right
  const DECK = -8.3,
    plate = (e0, e1, r0, r1, u, c = [0.13, 0.12, 0.11]) =>
      s.beam(at((e0 + e1) / 2, u - 0.15, r0), at((e0 + e1) / 2, u - 0.15, r1), e1 - e0, 0.3, c, [d[0], 0, d[1]]),
    rail = (a, b, u) => {
      for (const v of [0.55, 1.1]) s.beam(at(...a.toSpliced(1, 0, u + v)), at(...b.toSpliced(1, 0, u + v)), 0.06, 0.06, STEEL);
    };
  s.hull(
    [
      [-17, 3.9, 3.9, [0.24, 0.235, 0.22], CONCRETE],
      [-8, 4, 4, WHITE],
      [-5.6, 4, 4, [0.2, 0.2, 0.2]],
      [-5.3, 4.2, 4.2, [1, 1, 1], SNOW],
    ],
    0.15,
    at(-13, 0, 0),
  );
  plate(-17, 0, -13, L.half + 4, DECK);
  rail([-17, -13], [0, -13], DECK);
  rail([0, -13], [0, -L.half - 3], DECK);
  s.tube(at(-12, DECK - 0.3, 11), at(-12, DECK, 11), 5.6, 5.6, [0.16, 0.15, 0.14], 20);
  const round = u => Array.from({ length: 20 }, (_, k) => at(-12 + 5.6 * Math.cos(k * 0.31416), u, 11 + 5.6 * Math.sin(k * 0.31416)));
  s.piece(round(DECK + 0.02), [1, 1, 1], { kind: SNOW, n: [0, 1, 0] });
  s.piece(round(DECK - 0.3), [0.12, 0.11, 0.1], { n: [0, -1, 0] });
  s.tube(at(-12, DECK - 13, 9), at(-12, DECK - 0.3, 11), 0.5, 0.4, [0.24, 0.235, 0.22], 10);
  // the platforms, one above the other, each with a dark fence of slats
  const W = L.half + 2.6;
  for (let k = 0; k < 6; k++) {
    const u = -10.4 - k * 2.15,
      e0 = -9,
      e1 = -5.4 + k * 0.7;
    for (const r of [-W, W]) s.beam(at(e0, u + 0.55, r), at(e1, u + 0.55, r), 0.08, 1.15, [0.06, 0.038, 0.026], [0, 1, 0], PLAIN);
    s.beam(at(e1, u + 0.55, -W), at(e1, u + 0.55, W), 1.15, 0.08, [0.06, 0.038, 0.026], [0, 1, 0], PLAIN);
    s.beam(at(e1, u + 1.18, -W), at(e1, u + 1.18, W), 0.1, 0.07, STEEL);
    s.beam(at((e0 + e1) / 2, u - 0.1, -W), at((e0 + e1) / 2, u - 0.1, W), e1 - e0, 0.16, [0.12, 0.08, 0.05], [d[0], 0, d[1]]);
    for (const r of [-W, 0, W]) s.beam(at(e1 - 0.2, u, r), at(e1 - 0.2, u - 2, r), 0.16, 0.16, STEEL);
  }
  s.stand();
}

// ---- cables ----
// the way of one side of a lift, a place every few metres: r is how far right of the middle
function rope(L, r, step = 9) {
  const out = [],
    P = L.at,
    n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const a = P[i],
      b = P[i + 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      N = Math.max(2, Math.min(60, Math.ceil(l / step))),
      right = k => {
        const p = P[Math.max(0, k - 1)],
          q = P[Math.min(n - 1, k + 1)],
          m = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return [-(q[1] - p[1]) / m, (q[0] - p[0]) / m];
      },
      u = right(i),
      v = right(i + 1);
    for (let k = i ? 1 : 0; k <= N; k++) {
      const t = k / N;
      out.push([
        a[0] + (b[0] - a[0]) * t + (u[0] + (v[0] - u[0]) * t) * r,
        a[2] + (b[2] - a[2]) * t - 4 * L.sag * l * l * t * (1 - t),
        a[1] + (b[1] - a[1]) * t + (u[1] + (v[1] - u[1]) * t) * r,
      ]);
    }
  }
  return out;
}
const ROPE_V = /* glsl */ `attribute vec3 way; attribute vec2 edge; uniform float uPx; varying vec3 vW; varying float vA;
void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz, v=p-cameraPosition; float l=length(v), w=max(edge.y,uPx*l*.62); vA=min(1.,sqrt(edge.y/w)*1.1); vec3 s=normalize(cross(way,v)); vW=p; gl_Position=projectionMatrix*(viewMatrix*vec4(v+cameraPosition+s*edge.x*w,1.)); }`;
const ROPE_F =
  COMMON +
  /* glsl */ `varying vec3 vW; varying float vA; void main(){ float l=length(vW-cameraPosition); gl_FragColor=vec4(aerial(vec3(.045,.047,.05)*(.25+sunColor()*.2),cameraPosition,vW),vA*.95*smoothstep(4200.,2600.,l)); }`;
const uPx = { value: 0.001 };
let ropeMat;
function string(p, r) {
  const o = p[p.length >> 1],
    P = [],
    W = [],
    E = [],
    I = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)],
      b = p[Math.min(p.length - 1, i + 1)],
      l = Math.hypot(...b.map((v, k) => v - a[k]));
    for (const e of [-1, 1]) {
      P.push(...q.map((v, k) => v - o[k]));
      W.push(...b.map((v, k) => (v - a[k]) / l));
      E.push(e, r);
    }
    if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('way', new THREE.Float32BufferAttribute(W, 3));
  g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 2));
  g.setIndex(I);
  ropeMat ??= new THREE.ShaderMaterial({
    vertexShader: ROPE_V,
    fragmentShader: ROPE_F,
    uniforms: { uPx, uSun: terr.uniforms.uSun, uSunC: terr.uniforms.uSunC, uTime: terr.uniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(g, ropeMat);
  m.position.set(...o);
  m.updateMatrix();
  m.matrixAutoUpdate = false;
  scene.add(m);
}

// ---- what hangs from them. Each is counted from its grip on the cable, z the way it travels ----
function chair(n) {
  const s = new Solid(),
    w = n * 0.25 + 0.06; // half its width
  s.beam([0, -0.05, -0.2], [0, -0.05, 0.2], 0.12, 0.2, DARK);
  s.tube([0, 0, 0], [0, -1.3, -0.28], 0.045, 0.045, BLACK, 6);
  s.tube([0, -1.3, -0.28], [0, -1.62, 0], 0.045, 0.045, BLACK, 6);
  s.tube([-w, -1.62, 0], [w, -1.62, 0], 0.04, 0.04, BLACK, 6);
  for (const x of [-w, w]) {
    s.tube([x, -1.62, 0], [x, -2.3, -0.34], 0.032, 0.032, BLACK, 6);
    s.tube([x, -2.3, -0.34], [x, -3, -0.2], 0.032, 0.032, BLACK, 6);
    s.tube([x, -3, -0.2], [x, -3.02, 0.36], 0.032, 0.032, BLACK, 6);
    s.tube([x, -1.7, 0.04], [x, -1.86, 0.72], 0.025, 0.025, DARK, 6);
  }
  s.tube([-w, -1.86, 0.72], [w, -1.86, 0.72], 0.025, 0.025, DARK, 6); // the bar, up
  s.beam([-w, -2.9, 0.08], [w, -2.9, 0.08], 0.5, 0.1, BLACK, [0, 0, 1]);
  for (let i = 0; i < n; i++) {
    const x = -w + 0.06 + (i + 0.5) * 0.5;
    s.beam([x, -2.86, -0.18], [x, -2.36, -0.32], 0.44, 0.08, BLACK, [1, 0, 0]);
  }
  return s;
}
function cabin() {
  const s = new Solid();
  s.beam([0, -0.05, -0.3], [0, -0.05, 0.3], 0.14, 0.24, DARK);
  s.beam([0, 0, 0], [0, -1.35, 0], 0.09, 0.14, DARK);
  s.beam([-0.5, -1.35, 0], [0.5, -1.35, 0], 0.12, 0.1, DARK);
  s.hull(
    [
      [-3.62, 0.72, 0.72, [0.3, 0.3, 0.3]],
      [-3.5, 0.86, 0.86, WHITE],
      [-2.78, 1, 1, BLACK, GLASS],
      [-1.75, 0.86, 0.86, WHITE],
      [-1.5, 0.74, 0.74, WHITE],
    ],
    0.2,
  );
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.beam([x * 0.94, -2.8, z * 0.94], [x * 0.81, -1.72, z * 0.81], 0.16, 0.16, WHITE);
  for (const x of [-1, 1]) s.beam([x * 1.0, -2.9, 0], [x * 0.86, -1.7, 0], 0.06, 0.1, WHITE, [0, 0, 1]); // where the doors meet
  return s;
}
function tramcar() {
  const s = new Solid();
  s.beam([0, 0.3, -2.4], [0, 0.3, 2.4], 0.35, 0.4, STEEL);
  for (let z = -2.2; z < 2.3; z += 0.55) s.wheel([0, 0.12, z], [1, 0, 0], 0.17, 0.4, DARK);
  s.beam([0, 0.2, 0], [0, -4.3, 0], 0.32, 0.42, STEEL);
  s.hull(
    [
      [-7, 1.35, 2.15, WHITE],
      [-6.1, 1.4, 2.2, BLACK, GLASS],
      [-4.95, 1.4, 2.2, WHITE],
      [-4.45, 1.3, 2.1, WHITE],
      [-4.3, 1.2, 2, WHITE],
    ],
    0.25,
  );
  for (const x of [-1.41, 1.41]) for (const z of [-1.95, -0.7, 0.7, 1.95]) s.beam([x, -6.1, z], [x, -4.9, z], 0.05, 0.09, DARK, [0, 0, 1]);
  for (const z of [-2.21, 2.21]) for (const x of [-1.15, 0, 1.15]) s.beam([x, -6.1, z], [x, -4.9, z], 0.09, 0.05, DARK, [1, 0, 0]);
  return s;
}
function pole() {
  const s = new Solid();
  s.tube([0, 0, 0], [0, -2.1, -0.35], 0.022, 0.022, STEEL, 5);
  s.wheel([0, -2.15, -0.36], [0, 0.95, 0.3], 0.19, 0.06, BLACK);
  return s;
}
const HANGS = { cabin, chair6: () => chair(6), chair4: () => chair(4), tow: pole };

const EASE = 14; // metres before a station where the chairs let go of the fast cable
const CREEP = 0.9;
function run(L) {
  const K = KINDS[L.kind],
    o = L.at[L.at.length >> 1],
    O = [o[0], o[2], o[1]];
  if (L.kind === 'tram') {
    const way = [rope(L, -L.half), rope(L, L.half)],
      long = Math.hypot(L.at[1][0] - L.at[0][0], L.at[1][1] - L.at[0][1]),
      m = tramcar().many(2, O),
      trip = long / L.speed + 25,
      stop = 0.35; // of the time they stand in the stations
    moving.push(t => {
      const c = ((t / (trip * (1 + stop)) + L.at[0][0] * 0.137) % 2) + 2,
        k = c % 2,
        u = Math.min(1, (k % 1) * (1 + stop)),
        e = u * u * (3 - 2 * u),
        w = k < 1 ? e : 1 - e;
      [w, 1 - w].forEach((f, i) => set(m, i, way[i], (0.006 + f * 0.988) * (way[i].length - 1), O, false));
    });
    return;
  }
  // once round: up the right, round the top wheel, down the left, round the bottom
  const up = rope(L, L.half),
    down = rope(L, -L.half).reverse(),
    round = (p, q) => {
      const m = p.map((v, k) => (v + q[k]) / 2),
        a = Math.atan2(p[2] - m[2], p[0] - m[0]);
      return [1, 2, 3, 4, 5].map(k => [
        m[0] + Math.cos(a - (k * Math.PI) / 6) * L.half,
        m[1],
        m[2] + Math.sin(a - (k * Math.PI) / 6) * L.half,
      ]);
    },
    ends = [L.at[0], L.at.at(-1)],
    way = [...up, ...round(up.at(-1), down[0]), ...down, ...round(down.at(-1), up[0])],
    at = [0]; // when it passes each place
  way.forEach((p, i) => {
    const q = way[(i + 1) % way.length],
      near = Math.min(...ends.map(e => Math.hypot((p[0] + q[0]) / 2 - e[0], (p[2] + q[2]) / 2 - e[1]))),
      v = K.slow && near < EASE ? CREEP + (L.speed - CREEP) * (Math.max(0, near - EASE / 2) / (EASE / 2)) : L.speed;
    at.push(at[i] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / v);
  });
  const all = at.at(-1),
    n = Math.round((all * L.speed) / L.every),
    m = HANGS[L.kind]().many(n, O);
  moving.push(t => {
    let k = 0;
    const t0 = t % (all / n);
    for (let i = 0; i < n; i++) {
      const s = t0 + (i * all) / n;
      while (at[k + 1] < s) k++;
      set(m, i, way, k + (s - at[k]) / (at[k + 1] - at[k]), O, true);
    }
  });
}
const M = new THREE.Matrix4(),
  at0 = new V3();
// hangs one of them at a place along its way. It always hangs straight down
function set(m, i, way, f, o, loop) {
  const n = way.length,
    k = Math.min(Math.floor(f), loop ? n - 1 : n - 2),
    a = way[k],
    b = way[(k + 1) % n],
    t = f - k,
    l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
    x = (b[0] - a[0]) / l,
    z = (b[2] - a[2]) / l;
  at0.set(...a).lerp(new V3(...b), t);
  M.set(z, 0, x, at0.x - o[0], 0, 1, 0, at0.y - o[1], -x, 0, z, at0.z - o[2], 0, 0, 0, 1);
  m.setMatrixAt(i, M);
  m.instanceMatrix.needsUpdate = true;
}

// ---- solid: he can run into all of it. Walls and pylons count as rocks, set close together ----
function solid(houses) {
  const by = new Map(),
    put = (x, z, r, name, top) => {
      const y = height(x, z, 1);
      if (y > top) return;
      const k = Math.round(x / 8) + '/' + Math.round(z / 8);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push({ x, z, y: y + 0.4, r, name });
    };
  for (const [x, z, r, , top] of posts) put(x, z, r, 'You hit a pylon', top);
  for (const h of houses) {
    if (h.look === 'cover') continue; // he can go under it
    h.walls.forEach((a, i) => {
      const b = h.walls[(i + 1) % h.walls.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < l; s += 0.9) {
        const x = a[0] + ((b[0] - a[0]) * s) / l,
          z = a[1] + ((b[1] - a[1]) * s) / l;
        put(x, z, 0.8, 'You hit a building', roofAt(h, x, z));
      }
    });
  }
  built.near = (p, d) => {
    const X = Math.round(p.x / 8),
      Z = Math.round(p.z / 8),
      out = [];
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const b of by.get(X + i + '/' + (Z + j)) ?? [])
          if (Math.abs(b.x - p.x) < d + b.r && Math.abs(b.z - p.z) < d + b.r && Math.abs(b.y - p.y) < d + b.r + 1.5) out.push(b);
    return out;
  };
}

export function liftsInit() {
  if (!T.built) return;
  const { lifts, houses } = T.built,
    inside = (x, z) =>
      houses.some(h => {
        const p = h.roof;
        let k = false;
        p.forEach((a, i) => {
          const b = p[(i + 1) % p.length];
          if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) k = !k;
        });
        return k;
      });
  houses.forEach(house);
  for (const L of lifts) {
    const K = KINDS[L.kind];
    if (L.kind === 'tram') {
      dock(L, 0);
      dock(L, -1);
      for (const r of [-1, 1]) {
        for (const e of [-0.2, 0.2]) string(rope(L, r * L.half + e, 18), K.rope / 2);
        string(
          rope(L, r * L.half, 18).map(p => [p[0], p[1] + 0.55, p[2]]),
          0.012,
        );
      }
    } else {
      L.at.forEach((p, i) => {
        const e = i === 0 ? 0 : i === L.at.length - 1 ? -1 : null;
        if (inside(p[0], p[1])) return L.kind === 'cabin' && e !== null && mouth(L, e);
        if (e === null) pylon(L, i);
        else turn(L, e);
      });
      for (const r of [-L.half, L.half]) {
        string(rope(L, r), K.rope / 2);
        lines.push([rope(L, r, 20), K.rope * 2]);
      }
    }
    run(L);
  }
  for (const s of cells.values()) s.stand();
  solid(houses);
  shadeInit({ houses: houses.map(shadow), posts: bars, lines });
}
export function liftsStep(t, h) {
  if (!moving.length) return;
  shadeStep();
  uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h;
  if (G.state !== 'pause') for (const f of moving) f(t);
}
