// The railways of a mountain that has any, each of one of two kinds. rack: small steam engines, each pushing one carriage up a mountain and holding it back on the way down. garratt: a long train through a valley behind an engine with wheels at both ends.
// Where the tracks run was measured (`rails` in ground/built.json, made by the mountain's own tools): at: [x, z, height of the rails] every `step` metres from the bottom up, over: bridges [from, to, stone arches or 0], side: second tracks where trains pass, [a to b] metres along the first, stops: [where, a platform on which side of it: 1 right, -1 left or 0 none, how long], on: the way down it is there for, if not all
// Someone in the way hears the whistle, and the train waits for him. Whoever skis into one falls.
import * as THREE from 'three';
import { along, height, progress } from './core.js';
import { clamp } from './math.js';
import { DAY, MOUNTAIN } from './day.js';
import { G } from './state.js';
import { T } from './map.js';
import { V3, cam, scene } from './render.js';
import { COMMON } from './shaders.js';
import { terr } from './tiles.js';
import { CONCRETE, GLASS, PLAINTRACK, SNOW, STONE, Solid, TRACK } from './solid.js';
import { built } from './lifts.js';
import { timetable } from './timetable.js';
import { snd } from './voice.js';
import { dice } from './chance.js';

const luck = dice('sound'),
  STEEL = [0.2, 0.2, 0.205],
  RUST = [0.13, 0.085, 0.06],
  BLACK = [0.016, 0.016, 0.018],
  GREEN = [0.014, 0.062, 0.032],
  RED = [0.2, 0.012, 0.018],
  CREAM = [0.55, 0.47, 0.31],
  BRASS = [0.52, 0.33, 0.07],
  GREY = [0.34, 0.33, 0.31];
const PIECE = 100, // metres of rail in one piece
  NEAR = 170; // rails are only seen as more than a drawing from this close
const GAP = 1; // metres: where the ground is further below the rails than this, a bridge carries them

// at: metres from the middle of a train to that of each carriage or engine, half: how far from there its wheels are, long: half a train, look: places along it, chimney: how far from the middle, and how high. turns: its engine is always in front
const KINDS = {
  rack: {
    gauge: 0.4, // half of it
    teeth: true,
    long: 9.3,
    wide: 1.1,
    tall: 3.1,
    beat: 1.15, // puffs for each metre
    look: [0],
    chimney: [-4.15, 2.75],
    cars: [
      { make: () => coach(6.1), at: [3.2], half: 4.2 },
      { make: engine, at: [-6.1], half: 1.55 },
    ],
  },
  garratt: {
    gauge: 0.3,
    long: 44,
    wide: 1.15,
    tall: 3.2,
    beat: 0.42,
    look: [-40, -20, 0, 20, 40],
    turns: true,
    chimney: [38.75, 3.1],
    cars: [
      { make: garratt, at: [36.6], half: 5 },
      { make: () => coach(5.7), at: [22.8, 10.7, -1.4, -13.5, -25.6, -37.7], half: 3.8 },
    ],
  },
};
// ---- the trains ---- counted from the top of the rails under the middle of each: z the way up, x to the right
function engine() {
  const s = new Solid(),
    box = (x, y, z, w, h, l, c, kind) => s.beam([x, y, z - l / 2], [x, y, z + l / 2], w, h, c, [1, 0, 0], kind),
    // its boiler leans forward, so that it lies level on the hill
    b = (z, u = 0) => [0, 1.72 - (z + 0.75) * 0.158 + u, z];
  s.piece([[-0.95, 0.02, -2.7], [0.95, 0.02, -2.7], [0.95, 0.02, 2.6], [-0.95, 0.02, 2.6]], [0.004, 0.004, 0.005], { n: [0, 1, 0] }); // prettier-ignore
  box(0, 0.62, 0, 1.3, 0.3, 5.1, BLACK);
  for (const z of [-2.6, 2.55]) box(0, 0.66, z, 1.9, 0.42, 0.14, RED);
  for (const x of [-0.56, 0.56]) {
    for (const [z, r] of [[1.35, 0.36], [0.05, 0.36], [-1.7, 0.29]]) s.wheel([x, r, z], [1, 0, 0], r, 0.12, RED, BLACK); // prettier-ignore
    const o = Math.sign(x) * 0.14;
    box(x + o, 0.36, 0.7, 0.05, 0.09, 1.5, STEEL);
    s.beam([x + o * 1.4, 0.4, 0.1], [x + o * 1.4, 0.72, 1.9], 0.05, 0.08, STEEL);
    s.tube([x + o * 1.4, 0.72, 1.75], [x + o * 1.4, 0.8, 2.4], 0.17, 0.17, GREEN, 10);
  }
  s.tube(b(-0.8), b(1.55), 0.5, 0.5, GREEN, 16);
  for (const z of [-0.3, 0.45, 1.2]) s.tube(b(z - 0.025), b(z + 0.025), 0.512, 0.512, BRASS, 16);
  s.tube(b(1.55), b(2.35), 0.52, 0.52, BLACK, 16); // the smokebox and its door
  s.wheel(b(2.37), [0, -0.158, 1], 0.44, 0.06, BLACK);
  s.tube(b(1.95, 0.4), b(1.95, 1.18), 0.13, 0.15, BLACK, 12);
  s.tube(b(1.95, 1.12), b(1.95, 1.27), 0.2, 0.2, BLACK, 12);
  s.tube(b(0.85, 0.42), b(0.85, 0.72), 0.2, 0.19, BRASS, 12);
  s.wheel(b(0.85, 0.74), [0, 1, 0], 0.17, 0.08, BRASS);
  s.tube(b(-0.45, 0.45), b(-0.45, 0.8), 0.04, 0.04, BRASS, 6); // the whistle
  for (const x of [-0.8, 0.8]) {
    box(x, 1.3, 0.35, 0.46, 0.86, 2.1, GREEN); // water tanks
    box(x, 1.75, 0.35, 0.48, 0.05, 2.12, BLACK);
    box(x * 1.29, 1.3, 0.35, 0.012, 0.7, 1.9, [0.03, 0.15, 0.07]);
  }
  box(0, 0.83, -1.65, 2.06, 0.1, 2, BLACK); // the cab
  for (const x of [-1, 1]) {
    box(x, 1.32, -1.6, 0.06, 0.95, 1.85, GREEN);
    for (const z of [-2.48, -1.55, -0.72]) box(x, 2.15, z, 0.07, 0.8, 0.1, GREEN);
  }
  for (const z of [-2.5, -0.72]) {
    box(0, z < -1 ? 1.4 : 1.95, z, 2, z < -1 ? 1.1 : 0.4, 0.06, GREEN);
    box(0, 2.45, z, 2, 0.2, 0.06, GREEN);
  }
  box(0, 1.35, -0.95, 0.9, 0.9, 0.3, BLACK);
  s.piece([[-0.2, 1.35, -1.11], [0.2, 1.35, -1.11], [0.2, 1.1, -1.11], [-0.2, 1.1, -1.11]], [1.6, 0.5, 0.08], { n: [0, 0, -1] }); // prettier-ignore
  for (const [x, w, y] of [[-0.78, 0.62, 2.62], [0, 1.05, 2.72], [0.78, 0.62, 2.62]]) box(x, y, -1.6, w, 0.07, 2.25, BLACK); // prettier-ignore
  // its driver leans out to see past the carriage
  s.tube([1, 1.5, -1.25], [1.02, 2.05, -1.2], 0.17, 0.13, [0.03, 0.045, 0.09], 8);
  s.tube([1.04, 2.05, -1.18], [1.05, 2.3, -1.17], 0.09, 0.1, [0.42, 0.26, 0.19], 8);
  s.tube([1.05, 2.27, -1.17], [1.05, 2.36, -1.17], 0.12, 0.11, BLACK, 8);
  return s;
}
// an engine with its boiler slung between two sets of wheels: water in front, coal behind
function garratt() {
  const s = new Solid(),
    box = (x, y, z, w, h, l, c, kind) => s.beam([x, y, z - l / 2], [x, y, z + l / 2], w, h, c, [1, 0, 0], kind),
    dark = RED.map(v => v * 0.55);
  s.piece([[-0.95, 0.02, -7.2], [0.95, 0.02, -7.2], [0.95, 0.02, 7.2], [-0.95, 0.02, 7.2]], [0.004, 0.004, 0.005], { n: [0, 1, 0] }); // prettier-ignore
  for (const d of [1, -1]) {
    const z = v => d * v;
    box(0, 0.72, z(4.95), 1.2, 0.3, 4.7, BLACK);
    box(0, 0.7, z(7.25), 1.95, 0.36, 0.14, RED);
    for (const x of [-0.5, 0.5]) {
      const o = Math.sign(x);
      for (const [a, r] of [[2.95, 0.3], [3.85, 0.42], [4.75, 0.42], [5.65, 0.42], [6.75, 0.3]]) s.wheel([x, r, z(a)], [1, 0, 0], r, 0.12, RED, BLACK); // prettier-ignore
      box(o * 0.68, 0.42, z(4.75), 0.05, 0.1, 2.1, STEEL);
      s.beam([o * 0.72, 0.42, z(4.75)], [o * 0.72, 0.6, z(6.4)], 0.05, 0.08, STEEL);
      s.tube([o * 0.8, 0.62, z(6.2)], [o * 0.8, 0.62, z(6.95)], 0.23, 0.23, RED, 12);
      s.wheel([o * 0.8, 0.62, z(6.97)], [0, 0, 1], 0.2, 0.05, BLACK);
    }
  }
  // the tank in front, its top corners rounded off, and the coal and more water behind
  const tank = (z, l, h) => {
    s.hull([[0.95, 1.02, l, RED], [0.95 + h - 0.14, 1.02, l, RED], [0.95 + h, 0.88, l - 0.1, BLACK]], 0.12, [0, 0, z]); // prettier-ignore
    for (const x of [-1.03, 1.03]) box(x, 0.95 + h * 0.48, z, 0.012, h * 0.62, l * 1.75, dark);
  };
  tank(4.85, 2.1, 1.25);
  s.tube([0, 2.18, 5.9], [0, 2.34, 5.9], 0.24, 0.24, BLACK, 12);
  tank(-5.35, 1.75, 1.2);
  box(0, 2.25, -5.6, 1.7, 0.4, 2.2, [0.012, 0.012, 0.012]); // coal
  s.wheel([0, 1.55, 7], [0, 0, 1], 0.14, 0.12, [2.2, 1.9, 1.3]);
  // the boiler and what stands on it
  box(0, 0.95, -0.2, 1.1, 0.24, 6.2, BLACK);
  s.tube([0, 1.85, -1.7], [0, 1.85, 1.75], 0.68, 0.66, RED, 18);
  for (const z of [-1.2, -0.3, 0.6, 1.5]) s.tube([0, 1.85, z - 0.025], [0, 1.85, z + 0.025], 0.692, 0.692, BRASS, 18);
  s.tube([0, 1.85, 1.75], [0, 1.85, 2.6], 0.68, 0.68, BLACK, 18); // the smokebox and its door
  s.wheel([0, 1.85, 2.62], [0, 0, 1], 0.58, 0.06, BLACK);
  s.tube([0, 2.4, 2.15], [0, 2.98, 2.15], 0.2, 0.22, BLACK, 12);
  s.tube([0, 2.94, 2.15], [0, 3.05, 2.15], 0.27, 0.27, BRASS, 12);
  s.tube([0, 2.4, 0.55], [0, 2.82, 0.55], 0.27, 0.25, BRASS, 12);
  s.wheel([0, 2.84, 0.55], [0, 1, 0], 0.22, 0.1, BRASS);
  box(0, 2.6, -0.6, 0.6, 0.3, 0.7, BLACK);
  for (const x of [-0.72, 0.72]) s.beam([x, 2.1, -1.7], [x, 2.1, 2.5], 0.04, 0.04, BRASS);
  // the cab
  box(0, 0.95, -2.65, 2.1, 0.12, 1.95, BLACK);
  for (const x of [-1.03, 1.03]) {
    box(x, 1.5, -2.65, 0.06, 1.1, 1.9, RED);
    box(x, 2.72, -2.65, 0.06, 0.24, 1.9, RED);
    for (const z of [-3.52, -2.65, -1.78]) box(x, 2.35, z, 0.07, 0.75, 0.16, RED);
  }
  for (const z of [-3.58, -1.72]) {
    box(0, 1.5, z, 2.06, 1.1, 0.06, RED);
    box(0, 2.72, z, 2.06, 0.3, 0.06, RED);
    for (const x of [-0.95, 0, 0.95]) box(x, 2.3, z, 0.14, 0.6, 0.06, RED);
  }
  for (const [x, w, y] of [[-0.8, 0.65, 2.88], [0, 1.1, 2.98], [0.8, 0.65, 2.88]]) box(x, y, -2.65, w, 0.07, 2.3, BLACK); // prettier-ignore
  s.tube([0.98, 1.6, -2.3], [1.0, 2.2, -2.25], 0.18, 0.14, [0.03, 0.045, 0.09], 8);
  s.tube([1.02, 2.2, -2.23], [1.03, 2.46, -2.22], 0.09, 0.1, [0.42, 0.26, 0.19], 8);
  s.tube([1.03, 2.43, -2.22], [1.03, 2.52, -2.22], 0.12, 0.11, BLACK, 8);
  return s;
}
function coach(H) {
  const s = new Solid(),
    box = (x, y, z, w, h, l, c, kind) => s.beam([x, y, z - l / 2], [x, y, z + l / 2], w, h, c, [1, 0, 0], kind);
  s.piece([[-0.95, 0.02, -H], [0.95, 0.02, -H], [0.95, 0.02, H], [-0.95, 0.02, H]], [0.004, 0.004, 0.005], { n: [0, 1, 0] }); // prettier-ignore
  box(0, 0.62, 0, 1.6, 0.22, 2 * H - 0.3, BLACK);
  for (const m of [-H + 1.9, H - 1.9])
    for (const x of [-0.5, 0.5]) {
      box(x * 1.25, 0.42, m, 0.1, 0.2, 1.9, BLACK);
      for (const z of [-0.62, 0.62]) s.wheel([x, 0.29, m + z], [1, 0, 0], 0.29, 0.11, BLACK);
    }
  s.hull(
    [
      [0.7, 1.02, H, RED],
      [1.52, 1.08, H, CREAM],
      [1.6, 1.08, H, BLACK, GLASS],
      [2.36, 1.06, H, CREAM],
      [2.62, 1.02, H, [0.3, 0.29, 0.27]],
      [2.8, 0.78, H - 0.05, [0.3, 0.29, 0.27]],
      [2.9, 0.4, H - 0.1, [0.34, 0.33, 0.3]],
    ],
    0.16,
  );
  for (const x of [-1.075, 1.075]) for (let z = -H + 0.35; z <= H; z += (2 * H - 0.7) / 8) box(x, 1.98, z, 0.05, 0.82, 0.13, CREAM); // prettier-ignore
  for (const x of [-1.06, 1.06]) for (let z = -H + 0.35 + (2 * H - 0.7) / 16; z < H; z += (2 * H - 0.7) / 8) box(x, 1.1, z, 0.03, 0.78, 0.03, [0.16, 0.01, 0.01]); // prettier-ignore
  for (const z of [-H - 0.01, H + 0.01]) for (const x of [-0.98, -0.33, 0.33, 0.98]) box(x, 1.98, z, 0.1, 0.8, 0.05, CREAM);
  for (const x of [-0.7, 0.7]) s.wheel([x, 0.95, H + 0.04], [0, 0, 1], 0.12, 0.1, [2.2, 1.9, 1.3]);
  return s;
}
const M = new THREE.Matrix4(),
  [A, B, F, U, X] = Array.from({ length: 5 }, () => new V3());
// ---- steam ---- each puff lives a few seconds and is worked out from the time alone
const PUFFS = 34,
  LIFE = 6;
const STEAM_V = /* glsl */ `attribute vec4 puff; uniform float uPx; varying float vA; varying vec3 vW; varying float vR; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; float l=length(p.xyz-cameraPosition); vA=puff.y*smoothstep(1.5,7.,l); vR=puff.z; gl_Position=projectionMatrix*viewMatrix*p; gl_PointSize=min(900.,puff.x/(l*uPx)); }`;
const STEAM_F =
  COMMON +
  /* glsl */ `uniform vec3 uZen,uHz; varying float vA; varying vec3 vW; varying float vR; void main(){ vec2 q=(gl_PointCoord-.5)*2.; float r=length(q), a=atan(q.y,q.x); r*=1.+.16*sin(a*3.+vR*40.)+.09*sin(a*7.-vR*70.); float d=1.-smoothstep(.15,1.,r); if(d*vA<.004) discard;
  vec3 c=sunColor()*.335*(.62-.22*q.y)+(uZen*1.4+uHz*.5)*.6; gl_FragColor=vec4(aerial(c*.82,cameraPosition,vW),d*vA); }`;
function steamInit(n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * PUFFS * 3), 3));
  g.setAttribute('puff', new THREE.BufferAttribute(new Float32Array(n * PUFFS * 4), 4));
  const k = ['uSun', 'uSunC', 'uTime', 'uZen', 'uHz'];
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      vertexShader: STEAM_V,
      fragmentShader: STEAM_F,
      uniforms: { uPx: { value: 0.001 }, ...Object.fromEntries(k.map(k => [k, terr.uniforms[k]])) },
      transparent: true,
      depthWrite: false,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 7;
  scene.add(m);
  return m;
}
const rnd = i => (Math.sin(i * 127.1) * 43758.5453) % 1;

// one railway
function lay(R) {
  let line, // when the trains run
    clock = 0,
    going = 1, // 0: they stand and wait for him
    trains = [],
    steam;
  const pieces = [];
  const K = KINDS[R.kind];
  // ---- the line ----
  // a place on a track: [x, y, z]. side: which of the second tracks to take where there is one, or -1
  function spot(s, side = -1, o = [0, 0, 0]) {
    const q = R.side[side],
      [a, f, n] = q ? [q.at, ((s - q.a) / (q.b - q.a)) * (q.at.length / 3 - 1), q.at.length / 3] : [R.at, s / R.step, R.at.length / 3],
      i = clamp(Math.floor(f), 0, n - 2),
      t = clamp(f - i, 0, 1),
      k = i * 3;
    o[0] = a[k] + (a[k + 3] - a[k]) * t;
    o[1] = a[k + 2] + (a[k + 5] - a[k + 2]) * t;
    o[2] = a[k + 1] + (a[k + 4] - a[k + 1]) * t;
    return o;
  }
  // which way it runs there, level: [x, z]
  const way = (s, side) => {
    const a = spot(s - 1.5, side),
      b = spot(s + 1.5, side),
      l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    return [(b[0] - a[0]) / l, (b[2] - a[2]) / l];
  };
  // a place beside it: so far to the right, and so far above the rails
  const by = (s, r, u = 0, side) => {
    const p = spot(s, side),
      d = way(s, side);
    return [p[0] - d[1] * r, p[1] + u, p[2] + d[0] * r];
  };
  const second = (s, first) => (first ? -1 : R.side.findIndex(q => s >= q.a && s <= q.b));
  const tracks = () => [[0, R.long, -1], ...R.side.map((q, i) => [q.a, q.b, i])];

  function bed([from, to, side]) {
    for (let a = from; a < to - 0.01; a += 200) {
      const b = Math.min(to, a + 200),
        n = Math.ceil((b - a) / R.step),
        m = spot((a + b) / 2, side),
        s = new Solid(m);
      for (let i = 0; i < n; i++) {
        const p = a + ((b - a) * i) / n,
          q = a + ((b - a) * (i + 1)) / n,
          X = 0.4 / K.gauge,
          [W, u] = side < 0 ? [1.5, -0.1] : [1.45, -0.115];
        s.piece([by(p, -W, u, side), by(p, W, u, side), by(q, W, u, side), by(q, -W, u, side)], [0.2, 0.19, 0.18], {
          kind: K.teeth ? TRACK : PLAINTRACK,
          n: [0, 1, 0],
          uv: [[-W * X, p], [W * X, p], [W * X, q], [-W * X, q]], // prettier-ignore
        });
      }
      s.stand();
    }
  }
  // two rails, and on a rack railway the toothed one the engines climb by
  function rails(a, b, side) {
    const s = new Solid(spot((a + b) / 2, side));
    for (let p = a; p < b - 0.01; p += R.step) {
      const q = Math.min(b, p + R.step);
      for (const [r, w, u, c] of [
        [-K.gauge, 0.035, 0, STEEL],
        [K.gauge, 0.035, 0, STEEL],
        ...(K.teeth ? [[-0.035, 0.013, 0.05, RUST], [0.035, 0.013, 0.05, RUST]] : []), // prettier-ignore
      ]) {
        // prettier-ignore
        const e = (z, k, y) => by(z, r + k * w, y, side);
        s.piece([e(p, -1, u), e(p, 1, u), e(q, 1, u), e(q, -1, u)], c, { n: [0, 1, 0] });
        s.piece([e(p, -1, -0.1), e(q, -1, -0.1), e(q, -1, u), e(p, -1, u)], c.map(v => v * 0.6)); // prettier-ignore
        s.piece([e(p, 1, -0.1), e(q, 1, -0.1), e(q, 1, u), e(p, 1, u)], c.map(v => v * 0.6)); // prettier-ignore
      }
    }
    return s.stand();
  }

  // ---- bridges ----
  const blocks = []; // what he can run into: [x, y, z, radius]
  // where the ground falls away under the rails, and where it is back, so far to the right of the middle
  function gap(a, b, r = 0) {
    const low = s => {
      const p = by(s, r);
      return height(p[0], p[2], 1) < p[1] - GAP;
    };
    let i = a - 4,
      j = b + 4;
    while (i < b && !low(i)) i += 0.25;
    while (j > a && !low(j)) j -= 0.25;
    return i < j ? [i, j] : null;
  }
  // the end of a bridge: a stone wall the deck lies on, behind the edge of the gap and along it, for a way goes under at any angle
  function wall(s, a, b, dir) {
    const back = dir * 0.75,
    [p, q] = [by(a + back, -1.75, -0.25), by(b + back, 1.75, -0.25)],
    m = p.map((v, k) => (v + q[k]) / 2),
    side = [q[0] - p[0], 0, q[2] - p[2]],
    long = Math.hypot(...side),
    y = Math.min(...[-1.5, 0, 1.5].map(r => { const p = by((a + b) / 2 - dir * 0.6, r); return height(p[0], p[2], 1); })) - 1.2; // prettier-ignore
    s.beam([m[0], y, m[2]], m, long, 1.1, GREY, side, STONE);
    for (let t = 0; t <= 1.01; t += 0.2)
      for (let h = y + 1.6; h < m[1]; h += 1) blocks.push([p[0] + side[0] * t, h, p[2] + side[2] * t, 0.55]);
  }
  function girders([a, b]) {
    const g = gap(a, b);
    if (!g) return;
    const [l, r] = [gap(a, b, -1.75) ?? g, gap(a, b, 1.75) ?? g];
    const s = new Solid(spot((a + b) / 2)),
      [i, j] = [Math.min(g[0], l[0], r[0]), Math.max(g[1], l[1], r[1])],
      n = Math.max(1, Math.ceil((j - i + 2) / 4)),
      c = [0.05, 0.075, 0.07];
    wall(s, l[0], r[0], -1);
    wall(s, l[1], r[1], 1);
    for (let k = 0; k < n; k++) {
      const p = i - 1 + ((j - i + 2) * k) / n,
        q = i - 1 + ((j - i + 2) * (k + 1)) / n,
        d = way((p + q) / 2),
        side = [-d[1], 0, d[0]];
      for (const r of [-1.45, 1.45]) {
        s.beam(by(p, r, -0.05), by(q, r, -0.05), 0.14, 0.62, c, side);
        s.beam(by(p, r, 0.27), by(q, r, 0.27), 0.3, 0.05, c, side);
        s.beam(by(p, r, 0.31), by(q, r, 0.31), 0.26, 0.05, [1, 1, 1], side, SNOW);
      }
      s.beam(by(p, 0, -0.26), by(q, 0, -0.26), 2.8, 0.16, [0.06, 0.055, 0.05], side);
    }
    s.stand();
  }
  function arches([a, b, n]) {
    const w = (b - a) / n,
      pier = 0.7, // half as thick as one is
      r = w / 2 - pier,
      crown = -0.95,
      W = 1.75;
    for (let k = 0; k < n; k++) {
      const s = new Solid(by(a + (k + 0.5) * w, 0)),
        m = a + (k + 0.5) * w,
        // the arch and what it carries, in ten slices, with its springing level
        y0 = spot(m)[1] + crown - r,
        N = 10,
        e = i => m - r * Math.cos((i / N) * Math.PI),
        u = i => y0 + r * Math.sin((i / N) * Math.PI),
        at = (s, r, y) => { const p = by(s, r); return [p[0], y, p[2]]; }, // prettier-ignore
        top = s => spot(s)[1] - 0.12,
        face = (p, q, lo, hi, side) =>
          s.piece([at(p, side, lo[0]), at(q, side, lo[1]), at(q, side, hi[1]), at(p, side, hi[0])], GREY, {
            kind: STONE,
            uv: [[p, lo[0]], [q, lo[1]], [q, hi[1]], [p, hi[0]]], // prettier-ignore
          });
      for (let i = 0; i < N; i++) {
        for (const side of [-W, W]) face(e(i), e(i + 1), [u(i), u(i + 1)], [top(e(i)), top(e(i + 1))], side);
        s.piece([at(e(i), -W, u(i)), at(e(i + 1), -W, u(i + 1)), at(e(i + 1), W, u(i + 1)), at(e(i), W, u(i))], [0.22, 0.215, 0.2], { kind: STONE, uv: [[-W, i], [-W, i + 1], [W, i + 1], [W, i]] }); // prettier-ignore
      }
      // the piers, a half on each side of the arch
      for (const [p, q, face0] of [
        [m - w / 2, m - r, 1],
        [m + r, m + w / 2, 0],
      ]) {
        // prettier-ignore
        const mid = at((p + q) / 2, 0, 0),
        g = height(mid[0], mid[2], 1) - 1.5;
        for (const side of [-W, W]) face(p, q, [g, g], [top(p), top(q)], side);
        const f = face0 ? q : p;
        if (g < y0) s.piece([at(f, -W, g), at(f, W, g), at(f, W, y0), at(f, -W, y0)], [0.25, 0.245, 0.23], { kind: STONE, uv: [[-W, g], [W, g], [W, y0], [-W, y0]] }); // prettier-ignore
        for (let r = -1.2; r <= 1.3; r += 1.2) for (let h = g + 1.8; h < g + 5; h += 1) blocks.push([at((p + q) / 2, r, 0)[0], h, at((p + q) / 2, r, 0)[2], 0.9]); // prettier-ignore
      }
      // a low wall along each edge, with snow on it
      const d = way(m);
      for (const side of [-W, W]) {
        s.beam(by(m - w / 2, side, 0.2), by(m + w / 2, side, 0.2), 0.35, 0.75, GREY, [-d[1], 0, d[0]], STONE);
        s.beam(by(m - w / 2, side, 0.62), by(m + w / 2, side, 0.62), 0.42, 0.12, [1, 1, 1], [-d[1], 0, d[0]], SNOW);
      }
      s.stand();
    }
  }
  // a stone edge to step down on, where trains stop
  function platform([s, on, long = 16]) {
    const other = R.side.find(q => s >= q.a && s <= q.b),
      d = way(s),
      p = spot(s),
      o = other ? spot(s, R.side.indexOf(other)) : null,
      side = on || (o && (o[0] - p[0]) * -d[1] + (o[2] - p[2]) * d[0] > 0 ? -1 : 1), // away from the second track
      m = new Solid(p);
    for (let k = -long / 2; k < long / 2 - 1; k += 4) {
      const a = by(s + k, side * 2.35),
        g = Math.min(height(a[0], a[2], 1), p[1]) - 1;
      m.beam([...a.with(1, spot(s + k)[1] - 0.35)], [...by(s + k + 4, side * 2.35, -0.35)], 1.9, 1.1 + Math.max(0, a[1] - g - 1.6), GREY, [-d[1], 0, d[0]], CONCRETE); // prettier-ignore
      m.beam(by(s + k, side * 2.4, 0.24), by(s + k + 4, side * 2.4, 0.24), 1.7, 0.12, [1, 1, 1], [-d[1], 0, d[0]], SNOW);
    }
    m.stand();
  }

  // one vehicle, standing on the rails at both ends
  function put(m, i, s, half, side, o) {
    A.set(...spot(s - half, side(s - half)));
    B.set(...spot(s + half, side(s + half)));
    F.subVectors(B, A).normalize();
    X.set(F.z, 0, -F.x).normalize();
    U.crossVectors(F, X);
    A.add(B).multiplyScalar(0.5);
    M.makeBasis(X, U, F).setPosition(A.x - o[0], A.y - o[1], A.z - o[2]);
    m.setMatrixAt(i, M);
  }

  function puffs(t, h) {
    const P = steam.geometry.attributes.position,
      Q = steam.geometry.attributes.puff,
      near = trains.filter(q => q.far < 1600);
    steam.visible = near.length > 0;
    if (!steam.visible) return;
    steam.material.uniforms.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h;
    const o = near.reduce((a, b) => (b.far < a.far ? b : a)).p;
    steam.position.copy(o); // so that small numbers will do
    let n = 0;
    for (const q of near) {
      const s = q.s + K.chimney[0] * (K.turns && !q.up ? -1 : 1),
        top = by(s, 0, K.chimney[1], q.side(s)),
        d = way(s, q.side(s)),
        hard = q.v > 0.1 ? (q.up ? 1 : 0.3) : 0.22,
        run = (q.up ? 1 : -1) * q.v * going;
      for (let i = 0; i < PUFFS; i++) {
        const f = t / LIFE + i / PUFFS,
          a = f % 1,
          r = rnd(Math.floor(f) * PUFFS + i),
          e = 1 - Math.exp(-a * 3),
          back = run * a * LIFE,
          u = r * 2;
        P.setXYZ(
        n,
        top[0] - d[0] * back + MOUNTAIN.wind[0] * a * a * 9 + u * a * 0.9 - o.x,
        top[1] + e * (2.6 + 2.2 * hard) + a * 1.2 - o.y - (back * 0.12),
        top[2] - d[1] * back + MOUNTAIN.wind[1] * a * a * 9 + rnd(i + 9) * a * 1.4 - o.z,
      ); // prettier-ignore
        Q.setXYZW(n++, 0.5 + 4.2 * Math.sqrt(a) * (0.55 + 0.45 * hard), 0.62 * hard * Math.min(1, a * 25) * (1 - a) ** 1.4, Math.abs(r), 0);
      }
    }
    steam.geometry.setDrawRange(0, n);
    P.needsUpdate = Q.needsUpdate = true;
  }

  // ---- him ----
  // where he is seen from a train: metres ahead of its middle (up the line), to the right of it, and above the rails
  function seen(q, p) {
    let s = q.s,
      a;
    for (let i = 0; i < 4; i++) {
      a = spot(s, q.side(s));
      const d = way(s, q.side(s)),
        e = (p.x - a[0]) * d[0] + (p.z - a[2]) * d[1];
      s = clamp(s + e, 1, R.long - 1);
      if (Math.abs(e) < 0.05) break;
    }
    a = spot(s, q.side(s));
    const d = way(s, q.side(s)),
      x = p.x - a[0],
      z = p.z - a[2];
    return { e: s - q.s, r: z * d[0] - x * d[1], along: x * d[0] + z * d[1], u: p.y - a[1] };
  }
  const BRAKE = 14, // metres ahead of a train: nearer than this it stops for him
    WARN = 95;
  function meet(dt) {
    const s = G.skier;
    let hold = false;
    for (const q of trains) {
      if (G.state !== 'play' || off(q, s.p) > 140) continue;
      const h = seen(q, s.p),
        ahead = h.e * (q.up ? 1 : -1) - K.long,
        inWay = Math.abs(h.r) < 2 && Math.abs(h.along) < 2 && h.u > -1.6 && h.u < 4;
      q.quiet = Math.max(0, (q.quiet || 0) - dt);
      if (inWay && ahead > -1 && ahead < WARN && q.v > 0) {
        if (!q.quiet) {
          whistle(q, 1);
          q.quiet = 4.5;
        }
        if (ahead < BRAKE) hold = true;
      }
      // into the side of it, or onto it
      const v = s.v,
        hit = Math.abs(h.r) < K.wide + 0.4 && Math.abs(h.e) < K.long + 0.4 && Math.abs(h.along) < 1 && h.u > -1.2 && h.u < K.tall;
      if (hit && !s.fall && !s.lost && !s.taken && !s.over) {
        const fast = v.length();
        s.crash('You hit a train', fast > 10);
        const d = way(q.s, -1),
          k = Math.sign(h.r) || 1;
        s.v.multiplyScalar(0.25).add(new V3(-d[1] * k * 2.5, 0.8, d[0] * k * 2.5)); // back off it
        whistle(q, 1);
        q.quiet = 6;
      }
    }
    going = clamp(going + (hold ? -dt / 2.5 : dt / 4), 0, 1);
  }
  const loud = q => clamp(26 / (q.far + 8), 0, 1),
    pan = q =>
      clamp(((q.p.x - cam.position.x) * Math.cos(G.skier.yaw) + (q.p.z - cam.position.z) * Math.sin(G.skier.yaw)) / (q.far + 6), -0.8, 0.8);
  const whistle = (q, v) => q.far < 900 && snd.odd('whistle', v * clamp(110 / (q.far + 60), 0.12, 0.9), pan(q), 0.98 + 0.04 * luck());
  function sounds(dt) {
    for (const q of trains) {
      if (q.far > 260) continue;
      q.beat = (q.beat || 0) + dt * (q.v > 0.15 ? K.beat * q.v * going : 0.12);
      if (q.beat < 1) continue;
      q.beat = 0;
      const v = loud(q) * (q.up ? 1 : 0.4);
      if (v > 0.02) snd.odd(q.v > 0.15 && going > 0.2 ? 'chuff' : 'hiss', v, pan(q), 0.94 + luck() * 0.1);
    }
  }

  // ---- where they are ----
  function place(time) {
    for (const [k, q] of trains.entries()) {
      Object.assign(q, line.at(k, time));
      q.side = s =>
        R.side.length ? second(s, q.stop === line.top || q.stop === 0 || s < R.side[0].b || s > R.side.at(-1).a ? k % 2 : q.up) : -1;
      q.p.set(...spot(q.s, q.side(q.s)));
    }
  }
  // from there to the nearest part of a train
  const off = (q, to) =>
    Math.min(...K.look.map(e => Math.hypot(...spot(clamp(q.s + e, 0, R.long), q.side(q.s)).map((v, i) => v - to.getComponent(i)))));
  // ---- every picture ----
  function show(t, h) {
    place(clock - G.behind * going);
    for (const [k, q] of trains.entries()) {
      q.far = off(q, cam.position);
      cars.forEach(({ m, at, half }) =>
        at.forEach((e, i) => put(m, k * at.length + i, q.s + (K.turns && !q.up ? -e : e), half, q.side, m.position.toArray())),
      );
    }
    for (const { m } of cars) m.instanceMatrix.needsUpdate = true;
    puffs(t, h);
  }
  // at the start of a run the clock is set so that he will meet as many of them as he can on his way down. from, to: how far down he starts and stops
  const best = new Map();
  function reset(from, to) {
    going = 1;
    if (K.turns) return void (clock = Math.max(0, due(from)));
    const k = `${Math.round(from)} ${Math.round(to)}`;
    if (!best.has(k)) best.set(k, meetings(from, Math.min(to, T.line.len)));
    clock = best.get(k);
    going = 1;
  }
  // the train in the valley waits out of sight until he is so far down that both of them get to the station at once
  const due = d => {
    const l = stops[1][0] - stops[0][0];
    return l / R.speed + 12 - (T.line.len - d) / 7.5;
  };
  function meetings(from, to) {
    const way = [];
    for (let d = from; d < to; d += 20) way.push(along(d));
    let most = -1,
      when = 0;
    for (let c = 0; c < 2; c += 0.04) {
      let n = 0;
      for (const v of [7, 10])
        for (let k = 0; k < line.trains; k++) {
          let near = 1e9;
          way.forEach(([x, z], i) => {
            const q = line.at(k, c * line.stroke + (i * 20) / v);
            if (!q.v) return;
            const j = Math.min(R.at.length / 3 - 1, Math.round(q.s / R.step)) * 3;
            near = Math.min(near, Math.hypot(R.at[j] - x, R.at[j + 1] - z));
          });
          n += near < 45 ? 1 : near < 150 ? 0.4 : 0;
        }
      if (n > most) [most, when] = [n, c * line.stroke];
    }
    return when;
  }
  // a step of the run. Nothing in it goes by where the camera is but how loud they are
  function go(dt) {
    if (K.turns && !clock && G.state === 'play') clock = Math.max(0, due(progress(G.skier.p.x, G.skier.p.z).d));
    else if (!K.turns || clock) clock += dt * going;
    place(clock);
    meet(dt);
    for (const q of trains) {
      if (q.was === 0 && q.v > 0 && G.state === 'play') whistle(q, 0.7); // it sets off
      q.was = q.v;
    }
    if (G.state === 'play') sounds(dt);
  }
  function step(dt, t, h) {
    if (dt) go(dt);
    show(t, h);
    let made = 0;
    for (const q of pieces) {
      const l = Math.hypot(q.m[0] - cam.position.x, q.m[1] - cam.position.y, q.m[2] - cam.position.z);
      if (!q.mesh && l < NEAR && made < 2) {
        q.mesh = rails(q.a, q.b, q.side);
        made++;
      } else if (q.mesh && l > NEAR * 1.7) {
        scene.remove(q.mesh);
        q.mesh.geometry.dispose();
        q.mesh = null;
      }
    }
  }

  // ---- set up ----
  const ends = [32, R.long - 12],
    stops = R.stops ?? [ends[0], ...R.side.slice(1, -1).map(q => Math.round((q.a + q.b) / 2)), ends[1]].map(s => [s]);
  line = timetable({ stops: stops.map(s => s[0]), speed: R.speed, trains: R.stops ? 1 : 0 });
  line.top = stops.length - 1;
  for (const t of tracks()) {
    bed(t);
    for (let a = t[0]; a < t[1] - 0.01; a += PIECE) {
      const b = Math.min(t[1], a + PIECE);
      pieces.push({ a, b, side: t[2], m: spot((a + b) / 2, t[2]), mesh: null });
    }
  }
  for (const b of R.over) b[2] ? arches(b) : girders(b);
  for (const s of stops) if (s[1] !== 0) platform(s);
  const o = spot(R.long / 2),
    cars = K.cars.map(c => ({ ...c, m: c.make().many(line.trains * c.at.length, o) }));
  trains = Array.from({ length: line.trains }, () => ({ p: new V3(1e9, 0, 1e9), v: 0, far: 1e9 }));
  steam = steamInit(line.trains);
  const was = built.near,
    grid = new Map();
  for (const [x, y, z, r] of blocks) {
    const k = Math.round(x / 8) + '/' + Math.round(z / 8);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push({ x, y, z, r, name: 'You hit a bridge' });
  }
  const c = [0, 0, 0];
  built.near = (p, d) => {
    const out = was(p, d),
      I = Math.round(p.x / 8),
      J = Math.round(p.z / 8),
      take = b => Math.abs(b.x - p.x) < d + b.r && Math.abs(b.z - p.z) < d + b.r && Math.abs(b.y - p.y) < d + b.r + 0.6 && out.push(b);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) grid.get(I + i + '/' + (J + j))?.forEach(take);
    for (const q of trains) {
      if (Math.abs(q.p.x - p.x) > K.long + 5 || Math.abs(q.p.z - p.z) > K.long + 5) continue;
      for (let e = -K.long + 0.8; e < K.long; e += 1.1) {
        spot(q.s + e, q.side(q.s + e), c);
        for (const u of [0.9, 2.1]) take({ x: c[0], y: c[1] + u, z: c[2], r: K.wide, name: 'You hit a train' });
      }
    }
    return out;
  };
  reset(0, 1e9);
  return { R, line, blocks, spot, reset, go, step, hold: v => (clock = v), clock: () => clock, get trains() { return trains; }, get going() { return going; } }; // prettier-ignore
}
export const railways = [];
export const railway = {}; // the first of them, for the tests
export function railwayInit() {
  for (const R of T.built?.rails ?? []) if (!R.on || R.on === DAY.k) railways.push(lay(R));
  if (railways.length) Object.defineProperties(railway, Object.getOwnPropertyDescriptors(railways[0]));
}
export const railwayReset = (from = 0, to = 1e9) => railways.forEach(r => r.reset(from, to));
export const railwayGo = dt => railways.forEach(r => r.go(dt));
// for each picture. dt: what has gone by, unless the run has taken it there step by step (railwayGo)
export function railwayStep(dt, t, h) {
  if (G.state !== 'pause') for (const r of railways) r.step(dt, t, h);
}
