import * as THREE from 'three';
import { ridgeInit } from './ridge.js';
import { DAY, DESCENTS, dateText } from './day.js';
import {
  T,
  NEAR,
  FAR,
  height,
  floor,
  base,
  normal,
  out,
  progress,
  along,
  hudAlt,
  sunDir,
  ss,
  cwmAt,
  WIND,
  rockAt,
  ridgeRock,
  hollowAt,
  sinkAt,
  ownAt,
} from './core.js';
import * as S from './shaders.js';
import { loadGround } from './helper.js';
import { Centre, Tilt, Drone, Course } from './view.js';
import { Skier, wrap } from './skier.js';
import { Sound } from './audio.js';
import { Radio } from './radio.js';
import { People, bootTrack, tents } from './people.js';
import { Boulders } from './ragdoll.js';
const $ = i => document.getElementById(i),
  V3 = THREE.Vector3,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  lerp = (a, b, t) => a + (b - a) * t;
const dbg = location.hash === '#debug';

// ---- places on the route: they belong to the descent ------
const PLACES = DAY.places,
  END = PLACES[PLACES.length - 1],
  SOUTH = DESCENTS[0].places,
  south = DAY === DESCENTS[0],
  place = k => PLACES.find(p => p.k === k),
  ROPE = PLACES.find(p => p.rope);
const clockOf = o => Object.entries(o || {}).map(([k, h]) => [place(k), h]),
  MORNING = DAY.morning || {},
  CLOCK = { day: clockOf(DAY.times), morning: clockOf(MORNING) }; // when he is where, that day and the morning after
const START = Object.fromEntries(PLACES.filter(p => p.grade).map(p => [p.k, MORNING[p.k] ?? DAY.times[p.k]])),
  GRADES = { green: 'Easiest', red: 'Hard', black: 'Very hard' };
const CAMS = ['Helmet', 'Follow', 'Drone'];

// ---- renderer --------------------------------------------------------------
const cv = $('view');
let R;
try {
  const o = {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: dbg,
    },
    context = cv.getContext('webgl2', o);
  if (!context) throw new Error('no WebGL 2');
  R = new THREE.WebGLRenderer({
    canvas: cv,
    context,
    ...o,
  }); /* see-through canvases and a second depth buffer cost phones time and are not used */
} catch (e) {
  $('msg').textContent = 'This browser could not start 3D graphics (WebGL 2). Try Chrome, Edge or Safari with hardware acceleration on.';
  throw e;
}
// wide-colour screens (most recent phones) get the wider range, which makes strong colours stronger
try {
  const gl = R.getContext();
  if ('drawingBufferColorSpace' in gl && matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3';
} catch {}
// solid things first, then the ground from near to far, so that ground hidden behind other ground is never coloured in
R.setOpaqueSort(
  (a, b) =>
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    (a.object.near ?? -1e9) - (b.object.near ?? -1e9) ||
    a.material.id - b.material.id ||
    a.z - b.z ||
    a.id - b.id,
);
R.autoClear = false;
R.debug.checkShaderErrors = dbg;
/* asking makes the game stop and wait each time something new comes into view */ R.setPixelRatio(1);
const HF = THREE.HalfFloatType;
// lines on the map: hidden behind mountains, but let through a little so that the snow they lie on does not swallow them; thinner as you zoom in
const lineS = { value: 1 },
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
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(60, 1, 0.25, 95000),
  quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const qs = new THREE.Scene();
qs.add(quad);
const U = { uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new V3() }, uTime: { value: 0 } },
  UL = { uZen: { value: new V3() }, uHz: { value: new V3() }, uAmb: { value: new V3() } };
// sky and sunlight in the few fixed directions the shaders ask for, once a frame: the same sums as skyColor in shaders.js
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function skyC(x, y, z, alt) {
  const l = Math.hypot(x, y, z),
    s = U.uSun.value,
    mu = (x * s.x + y * s.y + z * s.z) / l,
    day = ss(-0.12, 0.25, s.y),
    up = Math.max(y / l, 0),
    thin = clamp((alt - 3000) / 7000, 0, 1),
    low = 1 - ss(0.02, 0.42, s.y),
    p = clamp(mu, 0, 1),
    c = U.uSunC.value;
  const zen = mix3([0.075, 0.19, 0.54], [0.007, 0.03, 0.135], thin).map(v => v * lerp(0.12, 1, day));
  let hor = mix3([0.5, 0.67, 0.92], [0.27, 0.5, 0.86], thin).map(v => v * lerp(0.16, 1, day));
  hor = mix3(
    hor,
    [1, 0.6, 0.36].map(v => v * lerp(0.35, 1, day)),
    low * (0.07 + 0.8 * clamp(mu * 0.5 + 0.5, 0, 1) ** 4),
  );
  hor = mix3(
    hor,
    [0.5, 0.46, 0.66].map(v => v * lerp(0.3, 0.9, day)),
    low * 0.3 * clamp(-mu * 0.5 + 0.5, 0, 1) ** 3,
  );
  const g = 0.05 * p ** 24 + 0.16 * p ** 260;
  return mix3(zen, hor, Math.exp(-up * lerp(4.5, 8.5, thin))).map((v, i) => v + c.getComponent(i) * g);
}
function lightC() {
  const s = U.uSun.value,
    e = s.y,
    k = 4.6 * ss(-0.06, 0.12, e);
  U.uSunC.value.set(...mix3([1, 0.36, 0.12], mix3([1, 0.76, 0.52], [1, 0.95, 0.88], ss(0.1, 0.42, e)), ss(-0.02, 0.16, e)).map(v => v * k));
  UL.uZen.value.set(...skyC(-s.x * 0.4, 1, -s.z * 0.4, 6000));
  UL.uHz.value.set(...skyC(s.x, 0.12, s.z, 6000));
  const b = skyC(-s.x, 0.1, -s.z, 5000);
  UL.uAmb.value.set(...skyC(0, 1, 0, 4500).map((v, i) => v * 1.6 + b[i] * 0.55));
}
const WX = DAY.weather,
  BAND = WX.between?.map(place);
const G = (window.__g = {
  state: 'load',
  cam: 1,
  scale: 1,
  steps: 20,
  hours: 15,
  night: false,
  bank: 0,
  bankT: 0,
  stats: {},
  manual: false,
  wands: true,
  opt: { lean: false, half: true, samples: 0 },
});

let glow,
  glowM,
  soft,
  softM,
  mist,
  mistM,
  rt,
  cl = [],
  shN,
  shF,
  clouds,
  final,
  terr,
  terrT,
  sky,
  skier,
  snd = new Sound(),
  sunL,
  hemi,
  hN,
  hF;
// phones draw in small tiles and copy each to and from main memory: tell them which pictures need not be fetched or kept
const GL = R.getContext(),
  forget = (t, ...a) => GL.invalidateFramebuffer(t, a);
function forgetMSAA() {
  const b = R.properties.get(rt).__webglMultisampledFramebuffer;
  if (!b) return;
  R.state.bindFramebuffer(GL.READ_FRAMEBUFFER, b);
  forget(GL.READ_FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.DEPTH_ATTACHMENT);
  R.state.bindFramebuffer(GL.READ_FRAMEBUFFER, null);
}
function pass(mat, target, sc) {
  quad.material = mat;
  if (sc) {
    target.scissor.set(...sc);
    target.scissorTest = true;
  }
  R.setRenderTarget(target);
  /* reads the scissor, so that comes first */ if (target && !sc)
    forget(GL.FRAMEBUFFER, ...target.textures.map((t, i) => GL.COLOR_ATTACHMENT0 + i));
  R.render(qs, quadCam);
  if (sc) target.scissorTest = false;
}
function resize() {
  const w = innerWidth,
    h = innerHeight,
    dp = devicePixelRatio || 1,
    full = Math.min(dp, 1.75),
    fine = Math.max(1, G.scale);
  G.most = clamp(
    Math.min(dp / full, Math.sqrt(4e6 / (w * h)) / full),
    1,
    1.6,
  ); /* the finest worth drawing: one for each dot of the screen, up to 4 million */
  const d = full * Math.min(G.scale, G.most),
    W = Math.max(2, Math.round(w * d)),
    Hh = Math.max(2, Math.round(h * d));
  R.setSize(W, Hh, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  G.W = W;
  G.H = Hh;
  if (!terr) return;
  rt && (rt.depthTexture.dispose(), rt.dispose());
  cl.forEach(c => c.dispose());
  rt = new THREE.WebGLRenderTarget(W, Hh, {
    type: HF,
    samples: G.opt.samples || (G.scale > 0.7 ? 4 : 2),
    depthTexture: new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType),
  });
  if (G.opt.lean) Object.assign(rt.texture, { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }); // half the memory of the usual kind, and a phone has to move it all twice a frame
  const k = G.scale > 0.8 ? 2.5 * fine : 3.2,
    gw = 4 * fine;
  /* clouds and glow are soft, so they gain nothing from the finest sizes */ glow?.dispose();
  glow = new THREE.WebGLRenderTarget(Math.ceil(W / gw), Math.ceil(Hh / gw), {
    type: HF,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  soft?.dispose();
  soft = new THREE.WebGLRenderTarget(glow.width, glow.height, { type: HF, depthBuffer: false });
  cl = [0, 1].map(() => {
    const t = new THREE.WebGLRenderTarget(Math.ceil(W / k), Math.ceil(Hh / k), { type: HF, depthBuffer: false, count: 2 });
    Object.assign(t.textures[1], { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    return t;
  });
  mist?.dispose();
  mist = new THREE.WebGLRenderTarget(cl[0].width, cl[0].height, { type: HF, depthBuffer: false, count: 2 });
  Object.assign(mist.textures[1], { format: THREE.RedFormat, type: THREE.UnsignedByteType });
  mistM.uniforms.uCell.value = k;
  G.cut = 2;
}

// ---- GPU data ----------------------------------------------------------------
const tex = (d, w, h, f = THREE.RGBAFormat, t = THREE.UnsignedByteType, mip = true, rep = false) => {
  const x = new THREE.DataTexture(d, w, h, f, t);
  x.magFilter = THREE.LinearFilter;
  x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  x.generateMipmaps = mip;
  x.anisotropy = mip ? 8 : 1;
  if (rep) x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.needsUpdate = true;
  return x;
};

// ---- terrain chunks: a quadtree of 32x32 tiles, 1 m quads by the skier --------------
const N = 32,
  M = N + 3,
  chunks = new Map(),
  queue = [];
let frameNo = 0,
  live = []; // holds only the tiles in use
// Every tile has the same flat grid. Only its heights and the way it faces are its own: 8 bytes a point (a few tiles by the ridge and the crevasses carry 16 more).
// The tiles are drawn here in one tight loop, not as 200 separate things for three.js to look after, which cost more time than all the rest of a frame.
const tb = {};
function makeIndex() {
  const a = [],
    xz = new Int8Array(M * M * 2);
  for (let j = 0; j < M - 1; j++)
    for (let i = 0; i < M - 1; i++) {
      const k = j * M + i;
      a.push(k, k + M, k + 1, k + 1, k + M, k + M + 1);
    }
  for (let k = 0; k < M * M; k++) {
    xz[k * 2] = clamp(k % M, 1, N + 1) - 1;
    xz[k * 2 + 1] = clamp((k / M) | 0, 1, N + 1) - 1;
  }
  R.state.reset();
  GL.bindVertexArray(null);
  tb.n = a.length;
  GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, (tb.ix = GL.createBuffer()));
  GL.bufferData(GL.ELEMENT_ARRAY_BUFFER, new Uint16Array(a), GL.STATIC_DRAW);
  GL.bindBuffer(GL.ARRAY_BUFFER, (tb.xz = GL.createBuffer()));
  GL.bufferData(GL.ARRAY_BUFFER, xz, GL.STATIC_DRAW);
  GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, null);
}
const hb = new Float32Array(M * M),
  cb = new Float32Array(M * M),
  tP = new ArrayBuffer(M * M * 8),
  tY = new Float32Array(tP),
  tN2 = new Int16Array(tP),
  tE = new Float32Array(M * M * 4);
let job;
function build(c, stop = Infinity) {
  // a tile can be made a few rows at a time: false means there is more to do
  if (job?.c !== c) job = { c, j: 0, lo: 1e9, hi: -1e9, ex: 0 };
  const q = c.s / N;
  let { lo, hi, ex } = job;
  for (; job.j < M; job.j++) {
    if (job.j % 4 === 0 && performance.now() > stop) {
      Object.assign(job, { lo, hi, ex });
      return false;
    }
    for (let j = job.j, i = 0, k = j * M; i < M; i++, k++) {
      let h = height(c.x + (i - 1) * q, c.z + (j - 1) * q, q);
      if (c.x < 2090 && c.x + c.s > 1830) h -= sinkAt(c.x + (i - 1) * q, c.z + (j - 1) * q) * (2.3 + q * 0.2);
      hb[k] = h;
      if ((cb[k] = q < 9 ? out.carve : 0)) ex = 1;
      if (h < lo) lo = h;
      if (h > hi) hi = h;
    }
  }
  if (performance.now() > stop) {
    Object.assign(job, { lo, hi, ex });
    return false;
  }
  job = null;
  for (let j = 0, k = 0; j < M; j++)
    for (let i = 0; i < M; i++, k++) {
      const a = clamp(i, 1, N + 1),
        b = clamp(j, 1, N + 1),
        e = b * M + a,
        sk = a !== i || b !== j;
      tY[k * 2] = hb[e] - (sk ? q * 1.6 + 1 : 0);
      const u = hb[e - 1] - hb[e + 1],
        v = hb[e - M] - hb[e + M],
        l = Math.sqrt(u * u + 4 * q * q + v * v);
      tN2[k * 4 + 2] = Math.round((u / l) * 32767);
      tN2[k * 4 + 3] = Math.round((v / l) * 32767);
      tE[k * 4] = cb[e];
      tE[k * 4 + 1] = tE[k * 4 + 2] = tE[k * 4 + 3] = 0;
      const X = c.x + (a - 1) * q,
        Z = c.z + (b - 1) * q,
        rr = ridgeRock(X, Z);
      if (rr >= 0) {
        ex = 1;
        tE[k * 4 + 1] = ownAt(X, Z);
        tE[k * 4 + 2] = rr;
        if (q < 5) tE[k * 4 + 3] = hollowAt(X, Z);
      }
    }
  c.y = (lo + hi) / 2;
  c.hy = (hi - lo) / 2;
  c.r = Math.hypot(c.s * 0.71, c.hy + q * 2);
  const was = GL.getParameter(GL.VERTEX_ARRAY_BINDING),
    put = (l, n, t, nz, st, at) => {
      GL.enableVertexAttribArray(l);
      GL.vertexAttribPointer(l, n, t, nz, st, at);
    };
  c.m = GL.createVertexArray();
  GL.bindVertexArray(c.m);
  GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, tb.ix);
  GL.bindBuffer(GL.ARRAY_BUFFER, tb.xz);
  put(0, 2, GL.BYTE, false, 0, 0);
  GL.bindBuffer(GL.ARRAY_BUFFER, (c.b = GL.createBuffer()));
  GL.bufferData(GL.ARRAY_BUFFER, tP, GL.STATIC_DRAW);
  put(1, 1, GL.FLOAT, false, 8, 0);
  put(2, 2, GL.SHORT, true, 8, 4);
  c.e = null;
  if (ex) {
    GL.bindBuffer(GL.ARRAY_BUFFER, (c.e = GL.createBuffer()));
    GL.bufferData(GL.ARRAY_BUFFER, tE, GL.STATIC_DRAW);
    put(3, 4, GL.FLOAT, false, 0, 0);
  }
  GL.bindVertexArray(was);
  return true;
}
function drop(c) {
  if (!c.m) return;
  GL.deleteVertexArray(c.m);
  GL.deleteBuffer(c.b);
  if (c.e) GL.deleteBuffer(c.e);
  c.m = null;
}
// three.js sets the ground's shader up as for anything else and draws one empty triangle; then the tiles that are in view follow, nearest first
const fru = new THREE.Frustum(),
  frM = new THREE.Matrix4();
let ground;
function groundInit() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  ground = new THREE.Mesh(g, terrT);
  ground.frustumCulled = false;
  ground.matrixAutoUpdate = false;
  ground.near = 40;
  scene.add(ground);
  ground.onAfterRender = () => {
    const P = fru.setFromProjectionMatrix(frM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes,
      was = GL.getParameter(GL.VERTEX_ARRAY_BINDING);
    GL.vertexAttrib4f(3, 0, 0, 0, 0);
    for (const c of live) {
      const x = c.x + c.s / 2,
        z = c.z + c.s / 2;
      let on = true;
      for (let i = 0; i < 6; i++) {
        const p = P[i],
          n = p.normal;
        if (n.x * x + n.y * c.y + n.z * z + p.constant < -c.r) {
          on = false;
          break;
        }
      }
      if (!on) continue;
      GL.bindVertexArray(c.m);
      GL.vertexAttrib3f(4, c.x, c.z, c.s / N);
      GL.drawElements(GL.TRIANGLES, tb.n, GL.UNSIGNED_SHORT, 0);
    }
    GL.bindVertexArray(was);
  };
}
function chunk(x, z, s) {
  const k = s + '/' + x + '/' + z;
  let c = chunks.get(k);
  if (!c) {
    c = { x, z, s, k, y: 5500, hy: 2500 };
    chunks.set(k, c);
  }
  return c;
}
const kids = c => {
  const h = c.s / 2;
  return (c.kids = [chunk(c.x, c.z, h), chunk(c.x + h, c.z, h), chunk(c.x, c.z + h, h), chunk(c.x + h, c.z + h, h)]);
};
let roots;
function visit(c, cp) {
  c.f = frameNo;
  const dx = Math.max(0, Math.abs(cp.x - c.x - c.s / 2) - c.s / 2),
    dz = Math.max(0, Math.abs(cp.z - c.z - c.s / 2) - c.s / 2),
    dy = Math.max(0, Math.abs(cp.y - c.y) - c.hy),
    d = Math.hypot(dx, dy, dz);
  if (!c.m) {
    queue.push([d / c.s, c]);
    return false;
  }
  if (c.s > 32 && d < c.s * G.lod) {
    const h = c.s / 2,
      k = c.kids && !c.kids[0].gone && !c.kids[1].gone && !c.kids[2].gone && !c.kids[3].gone ? c.kids : kids(c);
    let ok = true;
    for (const q of k) {
      q.f = frameNo;
      if (!q.m) {
        queue.push([d / h, q]);
        ok = false;
      }
    }
    if (ok) {
      for (const q of k) visit(q, cp);
      return true;
    }
  } else if (c.s > 32 && d < c.s * G.lod * 1.2)
    for (const q of c.kids && !c.kids.some(q => q.gone) ? c.kids : kids(c)) {
      q.f = frameNo;
      if (!q.m) queue.push([1e3 + d / c.s, q]);
    } // soon to be wanted: made a few at a time, so that skiing along never brings a lot of work at once
  c.near = d + Math.hypot(cp.x - c.x - c.s / 2, cp.y - c.y, cp.z - c.z - c.s / 2) * 0.001;
  live.push(c);
  return true;
}
G.lod = matchMedia('(pointer:coarse)').matches ? 1.7 : 2.1;
const walked = new V3(1e9);
function terrain(budget, calm) {
  // calm: while skiing, choosing the tiles afresh every third frame is plenty; the building goes on in between
  frameNo++;
  if (!calm || frameNo % 3 === 0 || walked.distanceToSquared(cam.position) > 4) {
    walked.copy(cam.position);
    live = [];
    queue.length = 0;
    const s = 32768;
    roots ??= Array.from({ length: 9 }, (_, i) => chunk(-49152 + (i % 3) * s, -49152 + ((i / 3) | 0) * s, s));
    for (const c of roots) visit(c, cam.position);
    live.sort((a, b) => a.near - b.near);
    queue.sort((a, b) => a[0] - b[0]);
  }
  const t = performance.now();
  let n = 0,
    ahead = 0;
  if (job?.c.gone) job = null;
  if (job && calm) {
    const i = queue.findIndex(q => q[1] === job.c);
    if (i > 0) queue.unshift(...queue.splice(i, 1));
  } // finish the one begun first
  for (const [w, c] of queue) {
    const soon = w > 999,
      left = t + (soon ? 1 : budget);
    if (performance.now() > left && (n || soon)) break;
    if (!build(c, calm ? left : Infinity)) break;
    n++;
    ahead += soon;
  }
  queue.splice(0, n);
  if (chunks.size > 1500 && frameNo % 60 === 0)
    for (const [k, c] of chunks)
      if (c.s < 32768 && frameNo - c.f > 600) {
        c.gone = 1;
        drop(c);
        chunks.delete(k);
      }
  return queue.reduce((n, q) => n + (q[0] < 999), n - ahead);
}
function settle(max = 60) {
  for (let i = 0; i < max; i++) if (terrain(500) <= 0) break;
}

// ---- props -------------------------------------------------------------------
let crew;
const std = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide });
const still = new THREE.Group(); // things that never move are put here first, then joined into one shape for each camp and finish, so a camp is two draws and not a hundred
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
      b.P.push(v.x - X, v.y - 6000, v.z - Z);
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
  canvas = mats[0.55] = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.55,
    side: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveIntensity: lampK * 0.24,
  });
  canvas.onBeforeCompile = s => {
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
    m.position.set(b.X, 6000, b.Z);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    scene.add(m);
  }
}
function props() {
  // tents stand beside the line down, in sight of it: a point `d` metres along from the camp and `s` to the side
  const camp = (k, d, s) => {
    const p = SOUTH.find(q => q.k === k),
      R = T.routes[0],
      pd = progress(p.x, p.z, R).d,
      a = along(pd + d, R),
      b = along(pd + d + 6, R),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    p.tx = a[0] - ((b[1] - a[1]) / l) * s;
    p.tz = a[1] + ((b[0] - a[0]) / l) * s;
  };
  for (const q of DESCENTS)
    for (const p of q.places) {
      p.tx = p.x;
      p.tz = p.z;
    }
  for (const [i, p] of DESCENTS.map((q, i) => [i, q.places[q.places.length - 1]])) {
    [p.tx, p.tz] = p.stop;
    const a = along(1e9, T.routes[i ? 2 : 0]),
      l = Math.hypot(p.tx - a[0], p.tz - a[1]);
    p.ux = (p.tx - a[0]) / l;
    p.uz = (p.tz - a[1]) / l;
  }
  /* he stops here, among the tents, just past the end of the film line */ camp('col', 26, 12);
  camp('camp1', 34, 10);
  const C4 = SOUTH[4],
    C1 = SOUTH[7];
  const dome = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
    tent = (x, z, s, c, ry = 0) => {
      const m = new THREE.Mesh(dome, std(c, 0.55));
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
    };
  for (const [a, b, c, r] of [
    [14, 6, 0xc8261c, 0.4],
    [19, 10, 0xd4301f, 1.2],
    [24, 5, 0xb8231b, 2],
  ])
    tent(C4.tx + a - 18, C4.tz + b - 7, 1, c, r);
  for (let i = 0; i < 9; i++)
    tent(-611 + (i % 3) * 6.5 + 12, 1528 - 24 - ((i / 3) | 0) * 7, 1 + (i % 4 === 0) * 0.8, i % 4 ? 0xe2a81f : 0xd5dde2, i);
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      r = 14 + i * 5.2;
    tent(
      -5505 + Math.cos(a) * r * 0.55,
      -470 + Math.sin(a) * r,
      1 + (i % 7 === 0) * 1.1,
      [0xe8a21c, 0xe8a21c, 0xe06a1e, 0xd8dee2, 0x2f74b8][i % 5],
      a,
    );
  }
  const flags = (a, b, hgt, k) => {
    const cols = [0x2a62c9, 0xf2f2ee, 0xd02c2c, 0x2f9a4a, 0xf0c22a],
      P = [],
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
      c.set(cols[i % 5]);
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
  };
  flags([1951.2, 797.6], [1945.4, 796.8], 0.7, 16);
  flags([1951.2, 797.6], [1951.3, 792.6], 0.7, 14);
  for (const q of DESCENTS) {
    const b = q.places[q.places.length - 1],
      at = (a, s) => [b.tx + b.ux * a - b.uz * s, b.tz + b.uz * a + b.ux * s];
    for (const s of [-5.4, 5.4]) {
      flags(at(-30, s * 1.25), at(-11, s), 2.6, 30);
      flags(at(-11, s), at(6, s), 2.6, 27);
      for (const q of [at(-30, s * 1.25), at(-11, s), at(6, s)]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 3, 6), std(0x8b6a48));
        m.position.set(q[0], height(q[0], q[1], 1) + 1.15, q[1]);
        still.add(m);
      }
    }
  }
  flags([-5490, -480], [-5470, -430], 3.4, 60);
  flags([-5490, -480], [-5530, -440], 3.4, 60);
  flags([-600, 1500], [-585, 1518], 2.4, 34);
  // Camp 1, Camp 3 dug into the Lhotse Face, and the mess tent at Camp 2
  for (const [a, b, c, r] of [
    [14, 6, 0xe8a21c, 0.3],
    [20, 5, 0xe8a21c, 0.9],
    [26, 9, 0xe06a1e, 1.7],
    [18, 17, 0xe8a21c, 2.4],
    [27, 17, 0xd8dee2, 0],
  ])
    tent(C1.tx + a - 20, C1.tz + b - 10, 1, c, r);
  for (const [a, b, r] of [
    [0, 0, 0.2],
    [5, 4, 0.9],
    [-6, 3, 1.4],
  ])
    tent(1224 + a, 2934 + b, 0.95, 0xe06a1e, r);
  {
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
    g.position.set(-593, height(-593, 1505, 1) - 0.15, 1505);
    g.rotation.y = 0.5;
    still.add(g);
    tents.push([-593, 1505, 2.6]);
  }
  {
    const b = DESCENTS[1].places.at(-1);
    for (const [a, s, c, r] of [
      [-9, -9, 0xe8a21c, 0.4],
      [-13, 10, 0xe06a1e, 1.3],
      [-19, -11, 0xe8a21c, 2.2],
      [-24, 9, 0xd8dee2, 0.1],
      [-31, -8, 0xe8a21c, 1.8],
    ])
      tent(b.tx + b.ux * a - b.uz * s, b.tz + b.uz * a + b.ux * s, 1, c, r);
  }
  join();
  crew = G.crew = new People(
    scene,
    SOUTH,
    DESCENTS.map(q => q.places[q.places.length - 1]),
  );
  G.boots = bootTrack(scene, crew.D.col - 20, crew);
  // bamboo wands beside the film line
  const pts = [];
  for (let d = 45; d < T.line.len - 60; d += 62) {
    const a = along(d),
      b = along(d + 4),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      s = (pts.length % 2 ? 1 : -1) * 2.6;
    const x = a[0] - ((b[1] - a[1]) / l) * s,
      z = a[1] + ((b[0] - a[0]) / l) * s;
    if (cwmAt(x, z) > 0.5 && pts.length % 2) {
      pts.push(null);
      continue;
    }
    pts.push([x, height(x, z, 1), z]);
  }
  const w = pts.filter(Boolean);
  const st = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.018, 1.9, 5), std(0xc9a35a), w.length),
    fl = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.26).translate(0.22, 0, 0), std(0xff4a1c), w.length),
    m = new THREE.Matrix4();
  w.forEach((p, i) => {
    st.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 0.8, p[2]));
    fl.setMatrixAt(i, m.makeRotationY(i * 1.3 + 0.5).setPosition(p[0], p[1] + 1.55, p[2]));
  });
  st.frustumCulled = fl.frustumCulled = false;
  G.wandM = [st, fl];
  scene.add(st, fl);
  const tube = (l, c, r, y) => {
    const v = [];
    for (let d = 0; d < l.len; d += 60) {
      const p = along(d, l);
      v.push(new V3(p[0], base(p[0], p[1]) + y, p[1]));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v), v.length * 2, r, 5), lineMat(c, r));
    m.renderOrder = 5;
    m.visible = false;
    scene.add(m);
    return m;
  };
  G.routeM = [tube(T.routes[1], new THREE.Color(0.75, 0.85, 1), 7, 14), tube(T.line, new THREE.Color(0.62, 0.012, 0.004), 13, 22)];
}
// ski track
const TR = (G.track = { n: 5000, v: 12, /* corners in each piece */ i: 0, all: 0, last: null, g: null });
function trackInit() {
  const g = (TR.g = new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 2), 2).setUsage(THREE.DynamicDrawUsage)); // uv holds metres across from the middle, and how much he was skidding
  g.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 4), 4).setUsage(THREE.DynamicDrawUsage)); // the way across the track, x and z, how deep it is in metres, and how much of it is broken crust
  // It only darkens or lightens the snow already there, so it looks right in sun and in shade. In firm snow: two grooves, and a scrape where he skids. In deep snow it is a trench: each spot is moved along the line of sight to where the bottom would be seen,
  // and shaded by which way the side of the trench there faces the sun
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.MultiplyBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
      uniforms: { uSun: U.uSun, tD: terr.uniforms.tD },
      vertexShader:
        'attribute vec4 cut; varying vec2 u; varying float d,h,b; varying vec3 w,sd; void main(){u=uv;h=cut.z;b=cut.w;sd=vec3(cut.x,0.,cut.y);w=position;vec4 p=viewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform vec3 uSun; uniform sampler2D tD; varying vec2 u; varying float d,h,b; varying vec3 w,sd;
    vec2 hs(vec2 p){ p=mod(p,411.); return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    vec4 slab(vec2 p){ vec2 c=floor(p),f=fract(p),at=vec2(0.),v; float a=9.,b=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=vec2(float(i),float(j)); v=q+hs(c+q)*.9-f; float l=dot(v,v); if(l<a){ b=a; a=l; at=c+q; } else if(l<b) b=l; } return vec4(hs(at+3.7)-.5,sqrt(b)-sqrt(a),hs(at+9.1).x); } // broken into plates: which way each leans, how far from its edge, and a number of its own
    float bump(float x,float r){ x/=r; return exp(-x*x*x*x); }
    float dug(float x,float s,float n){ float a=abs(x)+n*.05, W=.085+h*.10+s*.34, g=max(bump(a-.175,W),bump(a,W)*smoothstep(.05,.3,h+s*.3)); float lip=exp(-pow((a-.175-W-.085)/.075,2.)); return -g*(1.-.35*s-n*.25)+lip*(.34+clamp(n,-.3,.6)*.8); } // 1 is as deep as the skis went; the snow pushed out lies along both sides
    void main(){ float x=abs(u.x),f=max(fwidth(u.x),.004),q=abs(x-.175),W=.29+u.y*.5;
    float gr=smoothstep(.045+f,.045-min(f,.03),q)*min(1.,.07/f), rim=smoothstep(.03+f,.0,abs(q-.066))*min(1.,.03/f);
    float sk=smoothstep(.06,.5,u.y), scr=smoothstep(W,W*.55,x)*sk*(.8+.2*sin(u.x*55.));
    vec3 c=vec3(1.)-vec3(.30,.27,.21)*max(gr*(1.-sk*.6),scr*.5)+vec3(.09)*rim*(1.-sk);
    float k=smoothstep(.02,.07,h); if(k>0.){ float h1=h*(1.-.5*sk); /* a skid spreads the snow wider and shallower */
      vec3 N=normalize(cross(dFdx(w),dFdy(w))); if(N.y<0.) N=-N; vec3 S=normalize(sd-N*dot(sd,N)), V=normalize(cameraPosition-w), L=normalize(uSun); float vn=max(dot(V,N),.42);
      vec4 t1=texture2D(tD,w.xz/4.3+w.y*.09), t2=texture2D(tD,w.xz/1.6+w.y*.21); float fine=1.-smoothstep(.01,.05,f), n=(t1.g-.5)*1.7+(t2.g-.5)*1.1*fine, e=max(f*.8,.02), y=dug(u.x,sk,n); y=dug(u.x-dot(V,S)/vn*y*h1*.8,sk,n); float x1=u.x-dot(V,S)/vn*min(y,0.)*h1*.8;
      float sl=(dug(x1+e,sk,n)-dug(x1-e,sk,n))/(2.*e)*h1; vec3 M=normalize(N-S*sl*1.1+vec3(t2.b-.5,0.,t2.a-.5)*(.35+.65*fine)*1.0*smoothstep(.05,.4,abs(y)));
      float l0=dot(N,L), ls=clamp(l0*4.,0.,1.), a=max(dot(M,L),0.)*.84+.10, b=max(l0,0.)*.84+.10, deep=max(-y,0.); // ls: is the snow here in the sun at all
      float far=dot(L,S)/max(l0,.08), sh=smoothstep(.0,.10,(dug(x1+sign(far)*min(abs(far)*h1*.6,.22),sk,n)-y)*h1-abs(1./max(abs(far),.05))*.04)*step(.25,abs(far)); // the near side throws its shadow across
      float r=mix(1.-.16*deep*min(1.,h*5.)-.10*abs(sl)*.5,mix(1.,clamp(a/b,.45,1.22),smoothstep(.0,.35,b))*(1.-.40*sh*deep)*(1.-.10*deep),ls); vec3 z=vec3(r)*mix(vec3(1.),vec3(.93,.98,1.07),clamp(1.-r,0.,1.)*1.6);
      float edge=1.-smoothstep(.75,1.,abs(u.x)/(W+.42)), br=b*(1.-smoothstep(.05,.18,f)); z=mix(vec3(1.),z,edge);
      if(br>.01){ vec2 p=(w.xz+(t1.rg-.5)*.16)*4.6; vec4 q=slab(p); float in_=1.-smoothstep(.62,.72,abs(u.x)/(W+.42)+(q.w-.5)*.55), gap=(1.-smoothstep(.03,.03+f*7.+.05,q.z))*(1.-smoothstep(.03,.12,f)*.6); // whole plates lie in the track and along its edges, so the edge is jagged
        float lit=clamp(.84+(q.x*L.x+q.y*L.z)*1.3*ls+(q.w-.5)*.30,.48,1.1); vec3 y3=z*mix(vec3(1.),vec3(lit)*mix(vec3(1.),vec3(.94,.98,1.05),clamp(1.-lit,0.,1.)*2.),.85)*(1.-gap*.55); z=mix(z,y3,in_*br); }
      c=mix(c,z,k); }
    gl_FragColor=vec4(mix(vec3(1.),c,1.-smoothstep(mix(30.,90.,k),mix(150.,420.,k),d)),1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  g.setDrawRange(0, 0);
  scene.add(m);
}
// rub out the tracks, and the line on the map, made after a mark; each safe spot carries the mark from when it was saved
function trackBack(m) {
  const a = TR.g.attributes.position;
  for (let k = Math.max(m.seg, TR.all - TR.n + 1); k <= TR.all; k++) a.array.fill(0, (k % TR.n) * TR.v * 3, ((k % TR.n) + 1) * TR.v * 3);
  TR.all = m.seg;
  TR.i = m.seg % TR.n;
  TR.last = null;
  a.clearUpdateRanges();
  a.addUpdateRange(0, a.array.length);
  a.needsUpdate = true;
  TR.g.setDrawRange(0, Math.min(TR.all, TR.n) * TR.v);
  if (G.path) G.path.length = Math.min(G.path.length, m.path);
  skier.mark = m;
}
function trackAdd() {
  track1();
  TR.g.setDrawRange(0, Math.min(TR.all + (TR.last ? 1 : 0), TR.n) * TR.v);
  skier.mark = { seg: TR.all, path: G.path.length };
}
function trackEnd() {
  if (!TR.all) return;
  const a = TR.g.attributes.cut,
    k = ((TR.all - 1) % TR.n) * TR.v;
  for (const q of [2, 4, 5, 8, 10, 11]) a.array[(k + q) * 4 + 2] = 0;
  a.addUpdateRange(k * 4, TR.v * 4);
  a.needsUpdate = true;
} // a trench runs out where he leaves the snow, and is not cut off square
function track1() {
  const s = skier,
    p = s.p;
  if (s.air || s.fall || s.held || s.climb || s.stony > 0.5 || s.slick > 0.6) {
    if (!s.held && TR.last) {
      trackEnd();
      TR.last = null;
    }
    return;
  }
  const far = TR.last ? Math.hypot(p.x - TR.last.x, p.z - TR.last.z) : 9;
  if (far < 0.02) return;
  const L = s.speed || 1,
    vx = s.v.x / L,
    vz = s.v.z / L,
    sl = clamp(Math.abs(s.slip) / L, 0, 1),
    h = Math.min(s.sink * 1.15, TR.last ? Math.max(TR.last.h, 0) + far * 0.12 : 0),
    w = 0.29 + sl * 0.5,
    wd = w + 0.42 * ss(0.01, 0.03, h),
    n = s.n;
  // left edge, middle, right edge. Each lies on the snow, but never far from the slope he is on: beside a sharp edge the ground may drop straight away
  const e = [-wd, 0, wd].map(q => {
      const x = p.x + vz * q,
        z = p.z - vx * q,
        y = p.y - (n.x * (x - p.x) + n.z * (z - p.z)) / n.y;
      return [x, clamp(floor(x, z, p.y + 0.3), y - 0.22, y + 0.22) + 0.035, z];
    }),
    c = { x: p.x, z: p.z, e, w: wd, sl, h, k: [vz, -vx, h, s.crust * (h > 0.02 ? 1 : 0)] };
  if (TR.last && far < 6) {
    const g = TR.g.attributes,
      o = TR.last,
      l = o.e,
      V = TR.v,
      put = (a, k, v) => {
        a.array.set(v, TR.i * V * k);
        a.addUpdateRange(TR.i * V * k, V * k);
        a.needsUpdate = true;
      },
      U0 = [
        [-o.w, o.sl],
        [0, o.sl],
        [o.w, o.sl],
      ],
      U1 = [
        [-wd, sl],
        [0, sl],
        [wd, sl],
      ],
      quad = (A, B) => [0, 1].flatMap(i => [...A[i], ...A[i + 1], ...B[i + 1], ...A[i], ...B[i + 1], ...B[i]]),
      K0 = [o.k, o.k, o.k],
      K1 = [c.k, c.k, c.k];
    put(g.position, 3, quad(l, e));
    put(g.uv, 2, quad(U0, U1));
    put(g.cut, 4, quad(K0, K1));
    if (far < 0.55) return;
    /* the newest piece grows with him until it is long enough */ TR.i = ++TR.all % TR.n;
  }
  TR.last = c;
  const g = G.path;
  if (!g.length || Math.hypot(g[g.length - 1][0] - p.x, g[g.length - 1][1] - p.z) > 25) g.push([p.x, p.z]);
}
// blown snow around the camera, and spray from the skis
// snow streaming off the high ridges. Finds the crests that stand across the wind by itself, plus one great plume from the summit
let plume;
function plumes(mk) {
  const [wx, wz] = WIND,
    c = [];
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = -7000; x < 7600; x += 56)
    for (let z = -7000; z < 7600; z += 56) {
      const y = base(x, z);
      if (y < 7000) continue;
      const d = Math.min(y - base(x + wx * 80, z + wz * 80), y - base(x - wx * 80, z - wz * 80));
      if (d > 26 && y - base(x + wx * 260, z + wz * 260) > 90 && y - base(x - wx * 260, z - wz * 260) > 90)
        c.push([x, y, z, Math.min(1, d / 70) * ss(6900, 8000, y) + rnd() * 0.35]);
    }
  c.sort((a, b) => b[3] - a[3]);
  const pick = [];
  for (const q of c) {
    if (pick.length >= 75) break;
    if (pick.every(o => Math.hypot(o[0] - q[0], o[2] - q[2]) > 120)) pick.push(q);
  }
  const O = [],
    A = [];
  for (const q of pick)
    for (let i = 0; i < 5; i++) {
      const k = ss(6900, 8500, q[1]),
        j = (rnd() - 0.5) * 70;
      O.push(q[0] - wz * j, q[1] - 14, q[2] + wx * j, (i + rnd()) / 5);
      A.push(300 + 600 * k * (0.6 + 0.7 * rnd()), 120 + 170 * k, 0.13 + 0.12 * k);
    }
  for (let i = 0; i < 40; i++) {
    const t = rnd() * 260,
      x = 1953 + t * 0.15,
      z = 810 + t;
    O.push(x, base(x, z) - 3, z, rnd());
    A.push(1500 + rnd() * 900, 300 + rnd() * 160, 0.62);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 4));
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(A), 3));
  g.instanceCount = O.length / 4;
  plume = new THREE.Mesh(
    g,
    mk(S.PLUME_V, S.PLUME_F, { ...U, tD: terr.uniforms.tD, uBlow: { value: 1 } }, { transparent: true, depthWrite: false }),
  );
  plume.frustumCulled = false;
  plume.renderOrder = 2;
  scene.add(plume);
  G.plume = plume;
}
// wisps of snow in the air: each hugs the ground, and where the ground drops away it carries straight on, spreads and thins out
const WN = 64,
  WS = 14;
let wisps;
const WP = [];
function wispInit(mk) {
  const g = new THREE.BufferGeometry(),
    nv = WN * WS * 2,
    ix = [];
  for (const [k, n] of [
    ['position', 3],
    ['aT', 3],
    ['aA', 3],
    ['aB', 3],
  ])
    g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(nv * n), n).setUsage(THREE.DynamicDrawUsage));
  for (let w = 0; w < WN; w++) {
    WP.push({ t: 1, T: 0, wait: Math.random() * 3 });
    for (let i = 0; i < WS - 1; i++) {
      const a = (w * WS + i) * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setIndex(ix);
  wisps = new THREE.Mesh(
    g,
    mk(
      S.WISP_V,
      S.WISP_F,
      { ...U, tD: terr.uniforms.tD, uShade: { value: 1 } },
      { transparent: true, depthWrite: false, side: THREE.DoubleSide },
    ),
  );
  wisps.frustumCulled = false;
  wisps.renderOrder = 3;
  scene.add(wisps);
  G.wisps = wisps;
  G.WP = WP;
}
function wispStart(w) {
  // look for ground that falls away downwind first: that is where it shows best
  const [wx, wz] = WIND,
    f = cam.getWorldDirection(new V3()),
    a = Math.atan2(f.x, -f.z);
  let best = null,
    bs = -1e9;
  for (let k = 0; k < 4; k++) {
    const b = a + (Math.random() - 0.5) * 1.7,
      r = 10 + 75 * Math.random() ** 1.3,
      x = cam.position.x + Math.sin(b) * r,
      z = cam.position.z - Math.cos(b) * r,
      h = height(x, z, 4);
    if (rockAt(x, z) > 0.4) continue;
    const s = Math.min(9, h * 2 - height(x + wx * 16, z + wz * 16, 4) - height(x - wx * 12, z - wz * 12, 4)) + Math.random() * 7;
    if (s > bs) {
      bs = s;
      best = [x, z];
    }
  }
  if (!best) return false;
  const L = 9 + 36 * Math.random() ** 1.6,
    st = L / (WS - 1),
    sw = (Math.random() - 0.5) * 0.45,
    fat = 0.65 + Math.random(),
    dx = wx - wz * sw,
    dz = wz + wx * sw,
    x0 = best[0] - dx * L * 0.4,
    z0 = best[1] - dz * L * 0.4;
  let y = height(x0, z0, 2) + 0.12,
    vy = 0,
    off = 0;
  w.p = [];
  for (let i = 0; i < WS; i++) {
    const x = x0 + dx * st * i,
      z = z0 + dz * st * i,
      h = height(x, z, 2) + 0.12 + i * 0.012;
    if (i) {
      const free = y + vy - st * 0.05;
      if (free > h + 0.05) {
        off += st;
        vy = vy * 0.9 - st * 0.012;
        y = free;
      } else {
        vy = clamp(h - y, -st * 0.5, st * 0.4);
        y = h;
      }
    }
    w.p.push([x, y, z, st * i, fat * (0.16 + 0.22 * (i / WS)) + Math.min(1.1, off * 0.075), Math.exp(-off * 0.06)]);
  }
  w.L = L;
  w.t = 0;
  w.T = (L * 1.7) / (9 + 8 * G.gust);
  w.r = Math.random();
  w.k = 0.24 + 0.32 * Math.random();
  w.new = true;
  return true;
}
function wispStep(dt) {
  const A = wisps.geometry.attributes,
    on = lerp(0.1, 1, ss(6000, 8300, cam.position.y)) * ss(0.25, 0.85, G.gust);
  wisps.visible = ['play', 'scout', 'intro'].includes(G.state);
  if (!wisps.visible) return;
  wisps.material.uniforms.uShade.value = litS;
  WP.forEach((w, j) => {
    const o = j * WS * 2;
    if (w.t >= 1) {
      if ((w.wait -= dt) > 0) return;
      if (Math.random() > on || !wispStart(w)) {
        w.wait = 0.4 + Math.random();
        return;
      }
    }
    w.t = Math.min(1, w.t + dt / w.T);
    if (w.t >= 1) w.wait = Math.random() * 1.5;
    const head = w.t * 1.7; // a stretch of snow runs along the path from end to end
    for (let i = 0; i < WS; i++) {
      const p = w.p[i],
        u = i / (WS - 1),
        q = head - u,
        al = ss(0, 0.28, q) * (1 - ss(0.32, 0.7, q)) * ss(0, 0.15, u) * (1 - ss(0.72, 1, u)) * p[5] * w.k * (w.t >= 1 ? 0 : 1);
      for (let s = 0; s < 2; s++) {
        const v = o + i * 2 + s;
        if (w.new) {
          const n = w.p[Math.min(WS - 1, i + 1)],
            m = w.p[Math.max(0, i - 1)];
          A.position.setXYZ(v, p[0], p[1], p[2]);
          A.aT.setXYZ(v, n[0] - m[0], n[1] - m[1], n[2] - m[2]);
          A.aA.setXYZ(v, p[3], s * 2 - 1, p[4]);
        }
        A.aB.setXYZ(v, w.t, w.r, al);
      }
    }
    if (w.new) {
      w.new = false;
      for (const k of ['position', 'aT', 'aA']) A[k].needsUpdate = true;
    }
  });
  A.aB.needsUpdate = true;
}
// the wind: one gust drives what you hear and what you see
const day0 = Math.random() * 1e4,
  chance = i => {
    const q = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return q - Math.floor(q);
  },
  puff = t => {
    const i = Math.floor(t),
      f = t - i;
    return lerp(chance(i), chance(i + 1), f * f * (3 - 2 * f));
  };
const breeze = t =>
  clamp(
    0.5 + ((puff(day0 + t / 6.1) - 0.5) * 0.62 + (puff(day0 * 2 + t / 2.3) - 0.5) * 0.28 + (puff(day0 * 3 + t / 0.8) - 0.5) * 0.1) * 1.7,
    0,
    1,
  ); // by chance, never in a beat
let blown = 0;
function windStep(dt) {
  const t = U.uTime.value,
    y = cam.position.y;
  G.gust = breeze(t);
  blown += dt * (7 + 13 * G.gust);
  if (blown > 3e4 && G.gust < 0.05) blown = 0;
  terr.uniforms.uDrift.value.set(blown, G.gust, 0, lerp(0.12, 1, ss(5900, 8300, y)) * (0.45 + 0.75 * G.gust));
  plume.material.uniforms.uBlow.value = 0.65 + 0.5 * G.gust;
  wispStep(dt);
}
let flakes, spray;
const SP = { n: 1100, i: 0, c: [], p: [], v: [], l: [] };
function particles() {
  const n = 2600,
    a = new Float32Array(n * 3).map(() => Math.random());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  flakes = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...U,
        uOff: { value: new V3() },
        uA: { value: 0.5 },
        uC: { value: new V3() },
        uPx: { value: 1 },
        uL: { value: new V3() },
      },
      vertexShader:
        'uniform vec3 uOff,uC;uniform float uPx;varying float a;void main(){vec3 B=vec3(26.,16.,26.);vec3 p=(fract(position+(uOff-uC)/B)-.5)*B+uC;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;a=smoothstep(.6,2.5,d)*(1.-smoothstep(8.,13.,d))*(.35+.65*position.x);gl_Position=projectionMatrix*v;gl_PointSize=uPx*(.010+.018*position.z)/max(d,.3);}',
      fragmentShader:
        'uniform float uA;uniform vec3 uL;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(uL,smoothstep(.5,.1,r)*a*uA);}',
    }),
  );
  flakes.frustumCulled = false;
  flakes.renderOrder = 6;
  scene.add(flakes);
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP.n * 3), 3));
  h.setAttribute(
    'kind',
    new THREE.BufferAttribute(
      new Float32Array(SP.n).map((_, i) => (i % 3 ? 0 : 1)),
      1,
    ),
  );
  h.setAttribute('life', new THREE.BufferAttribute(new Float32Array(SP.n), 1));
  for (let i = 0; i < SP.n; i++) {
    SP.p.push(new V3(0, -99, 0));
    SP.v.push(new V3());
    SP.l.push(0);
  }
  // one in three is a drifting puff, the rest are grains; the underside is blue with shade so it shows against white snow
  spray = new THREE.Points(
    h,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPx: flakes.material.uniforms.uPx, uL: flakes.material.uniforms.uL },
      vertexShader:
        'attribute float life,kind;uniform float uPx;varying float a,k;void main(){vec4 v=viewMatrix*vec4(position,1.);a=clamp(life,0.,1.);k=kind;gl_Position=projectionMatrix*v;gl_PointSize=life<=0.?0.:k<-1.5?uPx*(.10+.15*fract(position.x*7.3))/max(-v.z,.4):k<-.5?uPx*(.035+.075*fract(position.x*7.3)*fract(position.z*5.1))/max(-v.z,.4):k>1.5?uPx*(.03+.07*fract(position.x*7.3))/max(-v.z,.4):uPx*mix(.018+.035*fract(position.x*7.3),.22+1.05*(1.-a),k)/max(-v.z,.4);}',
      fragmentShader:
        'uniform vec3 uL;varying float a,k;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(k<-1.5){float t=a*9.;q=mat2(cos(t),sin(t),-sin(t),cos(t))*q;q.y*=1.4+1.2*abs(sin(a*7.));if(max(abs(q.x+q.y*.4),abs(q.y-q.x*.25)*1.2)>.36||q.x+q.y>.44)discard;gl_FragColor=vec4(uL*mix(vec3(.62,.70,.86),vec3(1.12,1.11,1.08),.5+.5*sin(a*7.+1.)),1.);return;}if(k>1.5){if(abs(q.x)+abs(q.y)*.7>.42)discard;gl_FragColor=vec4(uL*.13,1.);return;}if(k<-.5){if(max(abs(q.x)+abs(q.y)*.6,abs(q.y)+abs(q.x)*.3)>.44)discard;gl_FragColor=vec4(uL*mix(vec3(1.1,1.09,1.06),vec3(.55,.66,.88),smoothstep(-.25,.3,q.y+q.x*.4)),1.);return;}float t=smoothstep(-.32,.30,q.y+q.x*.25);vec3 c=uL*mix(vec3(1.12,1.10,1.06),vec3(.50,.62,.88),t*mix(.75,1.,k));gl_FragColor=vec4(c,smoothstep(.5,mix(.25,.0,k),r)*mix(min(1.,a*2.2)*.95,a*(1.-a*.4)*.62,k));}',
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 7;
  scene.add(spray);
}
function sprayStep(dt) {
  {
    const c = T.corn;
    c.step(dt);
    for (const q of c.puffs)
      for (let k = 0; k < q.n; k++) {
        const i = (SP.i = (SP.i + 1) % SP.n),
          r = () => Math.random() - 0.5;
        SP.c[i] = 0;
        SP.p[i].copy(q.p).add(v3.set(r(), r() * 0.6, r()).multiplyScalar(q.wide * 1.6));
        SP.v[i].copy(q.v).add(v3.set(r() * 5, Math.random() * 2.5, r() * 5));
        SP.l[i] = 0.8 + Math.random() * 0.5;
      }
    c.puffs.length = 0;
    if (c.gone) {
      c.gone = false;
      const a = TR.g.attributes.position,
        A = a.array;
      for (let k = 0; k < Math.min(TR.all, TR.n); k++) {
        const o = k * TR.v * 3,
          h = c.near(A[o + 3], A[o + 5]);
        if (h && h.a > 0.1 && (c.off[h.i] || c.off[h.i + 1])) {
          A.fill(0, o, o + TR.v * 3);
          a.addUpdateRange(o, TR.v * 3);
          a.needsUpdate = true;
        }
      }
      TR.last = null;
    }
    for (const [k, f] of c.fx) skier.fx.push([k, f]);
    c.fx.length = 0;
  } // the overhang breaking up
  const s = skier;
  let k = 0;
  if (!s.held && !s.air)
    k = (Math.abs(s.slip) * 0.9 + s.edge * 0.5 + Math.abs(s.lean) * s.speed * 0.12) * s.speed * dt * 4.5 + s.speed * dt * 0.8;
  const puff = s.puff > 2;
  if (s.puff) {
    k += s.puff * 5;
    s.puff = 0;
  }
  const so = s.air ? 0 : s.soft * ss(0.8, 5, s.speed);
  k *= (1 - 0.8 * s.stony) * (1 + so * 1.1) * (1 - 0.88 * s.slick);
  if (s.fall)
    k = s.rag ? (s.rag.touch ? k + 3 + s.speed * 0.25 : k * 0) : Math.min(9, s.speed * 0.9) + (s.thump === true && k > 20 ? 18 : 0);
  k = Math.min(s.fall || s.thump === true || puff ? 44 : (420 + 260 * so) * dt, k * 2.6);
  /* a plume, but never so thick that it hides him */ const side = Math.sign(Math.abs(s.slip) > 0.4 ? s.slip : s.lean) || 1,
    rx = Math.cos(s.yaw),
    rz = Math.sin(s.yaw);
  let c = Math.floor(k + Math.random());
  while (c-- > 0) {
    const i = (SP.i = (SP.i + 1) % SP.n),
      a = Math.random() - 0.5;
    SP.c[i] = 0;
    SP.p[i]
      .copy(s.p)
      .add(new V3(Math.sin(s.yaw) * a * 1.5 + (Math.random() - 0.5) * 0.3, 0.05, -Math.cos(s.yaw) * a * 1.5 + (Math.random() - 0.5) * 0.3));
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.2 + Math.random() * 0.5)
      .addScaledVector(s.n, 0.5 + Math.random() * (1 + s.speed * 0.12));
    const out = side * Math.random() * Math.min(3.2, 0.4 + Math.abs(s.slip) * 0.5 + Math.abs(s.lean) * s.speed * 0.28);
    SP.v[i].x += rx * out;
    SP.v[i].z += rz * out;
    SP.l[i] = 0.7 + Math.random() * 0.3;
    if (so > 0.1 && !s.fall) {
      const r = Math.random();
      if (r < so * 0.3) {
        SP.c[i] = SP.new = 2;
        SP.v[i].addScaledVector(s.n, r * 5);
      } /* clods */ else SP.l[i] += so * 0.5;
    }
  }
  for (let c = s.chips || 0; c-- > 0;) {
    const i = (SP.i = (SP.i + 1) % SP.n);
    SP.c[i] = SP.new = 1;
    SP.p[i].copy(s.p);
    const q = s.rag ? 1 : 0.35;
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.35)
      .addScaledVector(s.n, (1 + Math.random() * 5) * q)
      .add(new V3((Math.random() - 0.5) * 7, Math.random() * 2, (Math.random() - 0.5) * 7).multiplyScalar(q));
    SP.l[i] = 1;
  }
  s.chips = 0; // splinters of rock
  for (let c = s.plates || 0; c-- > 0;) {
    const i = (SP.i = (SP.i + 1) % SP.n),
      r = () => Math.random() - 0.5;
    SP.c[i] = SP.new = 3;
    SP.p[i].copy(s.p).add(v3.set(r() * 1.1, 0.05, r() * 1.1));
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.35 + Math.random() * 0.4)
      .addScaledVector(s.n, 0.6 + Math.random() * (0.8 + s.speed * 0.12))
      .add(v3.set(r() * 3, 0, r() * 3));
    SP.l[i] = 0.8 + Math.random() * 0.4;
  }
  s.plates = 0; // slabs of crust
  const was = spray.visible;
  spray.visible = SP.l.some(l => l > 0);
  if (!was && !spray.visible) return;
  const P = spray.geometry.attributes.position.array,
    L = spray.geometry.attributes.life.array,
    K = spray.geometry.attributes.kind.array;
  for (let i = 0; i < SP.n; i++) {
    if (SP.l[i] > 0) {
      SP.l[i] -= dt * (i % 3 ? 1.1 : 0.8);
      SP.v[i].y -= 4.2 * dt;
      SP.v[i].x += 1.8 * dt;
      SP.v[i].multiplyScalar(1 - 1.2 * dt);
      SP.p[i].addScaledVector(SP.v[i], dt);
    }
    P[i * 3] = SP.p[i].x;
    P[i * 3 + 1] = SP.p[i].y;
    P[i * 3 + 2] = SP.p[i].z;
    L[i] = SP.l[i];
    K[i] = SP.c[i] === 3 ? -2 : SP.c[i] === 2 ? -1 : SP.c[i] ? 2 : i % 3 ? 0 : 1;
  }
  const A = spray.geometry.attributes;
  A.position.needsUpdate = A.life.needsUpdate = true;
  if (SP.new) {
    A.kind.needsUpdate = true;
    SP.new = SP.l.some((l, i) => l > 0 && SP.c[i]);
  } // which are rock and which are snow
}

// ---- light and shadow ---------------------------------------------------------------
// the shadow map is slow to draw, so in play it is renewed a thin strip at a time, and only once the sun has moved about a degree. High up that is every five seconds or so, so the strips are thin enough never to be felt
const SH_N = 256,
  SH_F = 64,
  SH_ALL = SH_N + SH_F;
let shSun = new V3(),
  shStrip = 999,
  shMat;
function sunStep(force) {
  const d = sunDir(['map', 'done', 'menu'].includes(G.state) ? VIEW.hours : G.hours);
  U.uSun.value.set(...d).normalize();
  lightC();
  const u = shMat.uniforms;
  if (force) shStrip = 999;
  if (shStrip >= SH_ALL && (force || shSun.distanceTo(U.uSun.value) > 0.015)) {
    shSun.copy(U.uSun.value);
    shStrip = 0;
  }
  do {
    if (shStrip >= SH_ALL) break;
    u.uSun.value.copy(shSun);
    u.uSun.value.y = Math.max(0.004, u.uSun.value.y);
    const far = shStrip >= SH_N,
      t = far ? shF : shN,
      n = force ? (far ? 2 : 8) : far ? SH_F : SH_N,
      k = force ? (far ? shStrip - SH_N : shStrip) / 32 : far ? shStrip - SH_N : shStrip;
    u.tH.value = far ? hF : hN;
    u.uN.value = far ? FAR.n : NEAR.n;
    u.uSize.value = far ? FAR.size : NEAR.size;
    u.uRes.value = far ? 64 : 8;
    u.uReach.value = far ? 22000 : 7500;
    pass(shMat, t, [0, (k * t.height) / n, t.width, t.height / n]);
    shStrip += force ? 32 : 1;
  } while (force);
}
let litT = 0,
  lit = 1,
  litS = 1,
  lampK = 0,
  canvas = null;
function lights(dt) {
  // is the skier in the sun?
  const s = U.uSun.value,
    p = G.focus;
  if ((litT -= dt) < 0) {
    litT = 0.15;
    let v = 1;
    const l = Math.hypot(s.x, s.z);
    for (let t = 12; t < 7000 && l > 0.01; t *= 1.16) {
      const y = p.y + 1.5 + (s.y / l) * t;
      if (y > 8900) break;
      if (base(p.x + (s.x / l) * t, p.z + (s.z / l) * t) > y) {
        v = 0;
        break;
      }
    }
    lit = v * (s.y > -0.01 ? 1 : 0);
  }
  litS += (lit - litS) * (1 - Math.exp(-dt * 5));
  const e = s.y,
    warm = clamp(e / 0.4, 0, 1),
    day = ss(-0.14, 0.22, e),
    dim = 1 - G.bank * 0.75;
  sunL.color.setRGB(1, lerp(0.55, 0.95, warm), lerp(0.28, 0.88, warm));
  sunL.intensity = 4.4 * ss(-0.03, 0.15, e) * litS * dim;
  sunL.position.copy(p).addScaledVector(s, 60);
  sunL.target.position.copy(p);
  sunL.target.position.y += 0.8;
  sunL.position.y += 0.8;
  sunL.target.updateMatrixWorld();
  sunL.shadow.autoUpdate = litS > 0.03;
  hemi.intensity = lerp(0.45, 2.3, day);
  hemi.color.setRGB(0.55, 0.7, 1);
  hemi.groundColor.setRGB(0.75, 0.8, 0.88);
  {
    const k = ['play', 'pause', 'intro'].includes(G.state) ? 1 - ss(-0.11, -0.02, e) : 0,
      q = terr.uniforms,
      y = skier.yaw;
    q.uLamp.value.set(skier.p.x + Math.sin(y) * 0.15, skier.p.y + 1.65, skier.p.z - Math.cos(y) * 0.15, k * 0.42);
    const t = Math.sin(((skier.slope || 0) * Math.PI) / 180) * 0.5 + 0.13;
    q.uLampD.value.set(Math.sin(y), -t, -Math.cos(y)).normalize(); // the headlamp points the way he faces and a little down
    if (Math.abs(k - lampK) > 0.02) {
      lampK = k;
      if (canvas) canvas.emissiveIntensity = k * 0.24;
    }
  } // and there are lights on in the tents
  const f = lerp(0.06, 0.95, day) * (0.45 + 0.55 * litS);
  flakes.material.uniforms.uL.value.set(f * lerp(1.1, 1, warm), f, f * 1.05);
}

// ---- input --------------------------------------------------------------------
const K = {},
  inp = { steer: 0, go: false, back: 0, stop: false };
let lookX = 0,
  lookY = 0,
  lookT = 9,
  drag = null,
  stick = null;
addEventListener('keydown', e => {
  if (e.target.closest?.('input')) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
    if (G.state === 'play' || G.state === 'scout') e.preventDefault();
  }
  if (e.repeat) return;
  K[k] = 1;
  shotSkip();
  if (G.state === 'play') {
    if (k === 'c') setCam((G.cam + 1) % 3);
    if (k >= '1' && k <= '3') setCam(+k - 1);
    if (k === 'f') scout();
    if (k === 'm') map(true);
    if (k === 'r') radio.again(skier);
    if (k === 'backspace') recover();
    if (k === 'h') document.body.classList.toggle('clean');
    if (k === 'escape' || k === 'p') pause(true);
  } else if (G.state === 'map') {
    if (k === '+' || k === '=') zoomTo -= 0.55;
    if (k === '-') zoomTo += 0.55;
    if (k === 'm' || k === 'escape') map(false);
  } else if (G.state === 'pause') {
    if (k === 'escape' || k === 'p') pause(false);
  }
});
addEventListener('keyup', e => (K[e.key.toLowerCase()] = 0));
addEventListener('blur', () => {
  for (const k in K) K[k] = 0;
});
// two fingers on the map: spread to zoom, move together to slide the map
const pts = new Map(),
  big = () => G.state === 'map' || G.state === 'done' || G.state === 'menu',
  two = () => {
    const [a, b] = [...pts.values()];
    return [Math.hypot(a.x - b.x, a.y - b.y) || 1, (a.x + b.x) / 2, (a.y + b.y) / 2];
  };
let pinch = null;
for (const n of ['pointerup', 'pointercancel'])
  addEventListener(n, e => {
    if (big()) pinchStep();
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
  });
cv.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
const pinchStep = () => {
  if (!pinch || pts.size !== 2) return;
  const q = two();
  if (Math.abs(pinch[0] / q[0] - 1) > 0.004) mapZoom(pinch[0] / q[0], q[1], q[2]);
  else q[0] = pinch[0];
  mapSlide(q[1] - pinch[1], q[2] - pinch[2]);
  pinch = q;
}; // once a frame, when both fingers have reported
addEventListener('pointerup', shotSkip);
const press = e => {
  if (e.pointerType !== 'mouse' && big()) {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size > 1) {
      drag = null;
      pinch = pts.size === 2 ? two() : null;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
      return;
    }
  }
  if (e.pointerType !== 'mouse' && G.state === 'play' && !stick && !drag) {
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp };
    $('stick').style.cssText = `left:${e.clientX}px;top:${e.clientY}px;display:block`;
  } else {
    drag ??= { at: new Map() };
    if (stick && e.timeStamp - stick.t < 250 && Math.hypot(stick.dx, stick.dy) < 0.3) {
      drag.at.set(stick.id, [stick.x + stick.dx * 55, stick.y + stick.dy * 55]);
      noStick();
    }
    /* two fingers together look around; one that joins later looks while the first still steers */ drag.at.set(e.pointerId, [
      e.clientX,
      e.clientY,
    ]);
    drag.t ??= e.timeStamp;
    drag.most = Math.max(drag.most || 0, drag.at.size);
  }
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
};
cv.addEventListener('pointerdown', press);
// the buttons are where a thumb may come down to steer. A tap there presses the button; a drag from there skis
{
  let on = null,
    slid = false;
  $('btns').addEventListener('pointerdown', e => {
    slid = false;
    on = e.pointerType === 'mouse' || G.state !== 'play' ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  $('btns').addEventListener('pointermove', e => {
    if (on?.id !== e.pointerId || Math.hypot(e.clientX - on.x, e.clientY - on.y) < 12) return;
    slid = true;
    press({ pointerType: e.pointerType, pointerId: e.pointerId, clientX: on.x, clientY: on.y, timeStamp: e.timeStamp });
    on = null;
  });
  for (const n of ['pointerup', 'pointercancel']) $('btns').addEventListener(n, () => (on = null));
  $('btns').addEventListener(
    'click',
    e => {
      if (slid) {
        e.stopPropagation();
        e.preventDefault();
        slid = false;
      }
    },
    true,
  );
}

cv.addEventListener('pointermove', e => {
  if (stick?.id === e.pointerId) {
    stick.dx = clamp((e.clientX - stick.x) / 55, -1, 1);
    stick.dy = clamp((e.clientY - stick.y) / 55, -1, 1);
    $('nub').style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)`;
  } else if (drag?.at.has(e.pointerId)) {
    const a = drag.at.get(e.pointerId),
      k = 1 / drag.at.size,
      dx = (e.clientX - a[0]) * k,
      dy = (e.clientY - a[1]) * k,
      fly = G.cam === 2 && G.state === 'play' && !G.home,
      gap = () => {
        const [p, q] = [...drag.at.values()];
        return Math.hypot(p[0] - q[0], p[1] - q[1]) + 20;
      },
      was = drag.at.size === 2 ? gap() : 0;
    a[0] = e.clientX;
    a[1] = e.clientY;
    drag.way = (drag.way || 0) + Math.hypot(dx, dy);
    if (fly) {
      drone.turn(dx * 0.006, dy * 0.0035);
      if (was) drone.zoom(was / gap());
    } else {
      lookX += dx * 0.0045;
      lookY = clamp(lookY + dy * 0.0035, -1.1, 1.1);
      lookT = 0;
    }
  }
});
const noStick = () => {
    stick = null;
    $('stick').style.display = 'none';
    $('nub').style.transform = '';
  },
  up = e => {
    if (stick?.id === e.pointerId) noStick();
    if (drag?.at.delete(e.pointerId) && !drag.at.size) {
      if (e.type === 'pointerup' && drag.most === 2 && e.timeStamp - drag.t < 320 && !(drag.way > 14)) {
        if (e.timeStamp - tapT < 600) droneHome();
        tapT = e.timeStamp;
      }
      drag = null;
    }
  };
let tapT = -1e4;
const droneHome = () => {
  if (G.cam === 2 && G.state === 'play' && !G.home) {
    drone.home();
    toast('Drone back to its own shots');
  }
};
cv.addEventListener('dblclick', droneHome); // two fingers tapped twice, or a double click
// left is always his own left, whichever side the camera is on
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
// A page cannot turn off the phone's back swipe, so a spare history entry soaks it up. While playing: once is ignored, twice quickly pauses. From the pause or menu screen, back leaves as usual.
let backT = -1e9;
const guard = () => {
  try {
    if (!history.state?.ski) history.pushState({ ski: 1 }, '');
  } catch {}
};
for (const t of ['pointerup', 'keydown'])
  addEventListener(
    t,
    () => {
      if (['play', 'map', 'scout'].includes(G.state)) guard();
    },
    true,
  );
addEventListener('popstate', () => {
  if (history.state?.ski) return;
  const twice = performance.now() - backT < 2000;
  backT = performance.now();
  if (G.state === 'intro') {
    shotSkip();
    guard();
  } else if (G.state === 'map') {
    map(false);
    guard();
  } else if (G.state === 'play' || G.state === 'scout') {
    if (twice) {
      pause(true);
      toast('Back again to leave');
    } else {
      guard();
      toast('Swipe back again to pause');
    }
  } else if (G.state === 'pause') toast('Back again to leave');
  else history.back();
});
cv.addEventListener(
  'touchstart',
  e => {
    const x = e.changedTouches[0].clientX;
    if (e.cancelable && (x < 32 || x > innerWidth - 32)) e.preventDefault();
  },
  { passive: false },
); // iPhone Safari: no swipe from the screen edge
cv.addEventListener(
  'wheel',
  e => {
    if (big()) mapZoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY);
    else if (G.cam === 2) drone.zoom(Math.exp(e.deltaY * 0.001));
    else G.zoom = clamp((G.zoom || 1) * Math.exp(e.deltaY * 0.001), 0.6, 1.9);
    e.preventDefault();
  },
  { passive: false },
);
function readInput() {
  let s = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0),
    u = K.arrowup || K.w,
    b = K.arrowdown || K.s ? 1 : 0;
  if (stick) {
    if (Math.abs(stick.dx) > 0.15) s = stick.dx;
    if (stick.dy < -0.45) u = 1;
    b = clamp((stick.dy - 0.25) / 0.75, 0, 1);
  }
  inp.steer += (s - inp.steer) * 0.16;
  if (Math.abs(inp.steer) < 0.01) inp.steer = 0;
  inp.go = !!u;
  inp.back += (b - inp.back) * (b > inp.back ? 0.1 : 0.25);
  if (inp.back < 0.02) inp.back = 0;
  inp.stop = !!K[' '] || G.stopBtn;
}

// ---- cameras -------------------------------------------------------------------------
const cp = new V3(),
  ct = new V3();
const centre = new Centre(),
  tilt = (G.tilt = new Tilt()),
  drone = (G.drone = new Drone());
let falling = false,
  headYaw = 0,
  lookYaw = 0,
  camInit = true,
  roll = 0;
// the drone's planned shot for this part of the way
const SHOTS = (G.SHOTS = []);
let shotI = 0;
const shotList = () =>
  SHOTS.push(
    ...PLACES.flatMap(p => (p.fly ?? []).map(([m, side, high, far]) => ({ d: p.d + m, at: p.k, side: side / 57.29578, high, far }))),
  );
let near = { d: 0, off: 0 },
  course;
function shotAt() {
  const p = (near = progress(skier.p.x, skier.p.z));
  while (shotI < SHOTS.length - 1 && p.d >= SHOTS[shotI + 1].d) shotI++;
  while (shotI > 0 && p.d < SHOTS[shotI].d - 40) shotI--;
  const q = SHOTS[shotI];
  return !q || p.off > 250 ? null : q;
}
// the way down here. Only the mountain decides it, not him. Far from the line it is the fall line of the whole face
function wayDown(p) {
  course ??= new Course(
    Array.from({ length: Math.floor(PLACES[PLACES.length - 1].d / 10) }, (_, i) => along(i * 10)),
    10,
  );
  const w = course.at(near.d),
    k = ss(250, 500, near.off);
  if (!k) return w;
  const r = 120,
    x = base(p.x - r, p.z) - base(p.x + r, p.z),
    z = base(p.x, p.z - r) - base(p.x, p.z + r);
  return w + wrap(Math.atan2(x, -z) - w) * k * ss(0.1, 0.25, Math.hypot(x, z) / 2 / r);
}
function camSign(i) {
  const b = $('bcam');
  b.dataset.v = i;
  b.setAttribute('aria-label', 'Camera: ' + CAMS[i]);
} /* its picture, and which of the three dots is lit */
function setCam(i) {
  if (G.cam === 2 && i !== 2) {
    drone.home();
    tilt.zero();
  }
  /* leaving the drone sends it back to its planned shots */ G.cam = i;
  camInit = true;
  toast(
    i !== 2 || drone.moved
      ? CAMS[i]
      : document.body.classList.contains('touch')
        ? 'Drone: two fingers move it, pinch for distance'
        : 'Drone: drag to move it, scroll for distance',
  );
  camSign(i);
}
function camera(dt) {
  const s = skier,
    p = s.p,
    n = s.n,
    down = Math.atan2(n.x, -n.z),
    steep = clamp((s.slope - 12) / 25, 0, 1);
  let ty = s.speed > 2 ? Math.atan2(s.v.x, -s.v.z) : s.yaw + (Math.abs(wrap(down - s.yaw)) > 1.75 ? 0 : wrap(down - s.yaw) * 0.62 * steep);
  ty = s.yaw + wrap(ty - s.yaw) * 0.8;
  if (camInit) headYaw = ty;
  headYaw = wrap(headYaw + wrap(ty - headYaw) * (1 - Math.exp(-dt * 2.1)));
  const half = Math.atan(Math.tan(cam.fov * 0.00873) * cam.aspect),
    r = 15,
    gx = (base(p.x + r, p.z) - base(p.x - r, p.z)) / 2 / r,
    gz = (base(p.x, p.z + r) - base(p.x, p.z - r)) / 2 / r;
  lookYaw = centre.step(
    dt,
    ty,
    s.speed > 2,
    Math.atan2(-gx, gz),
    Math.hypot(gx, gz),
    G.cam === 2 ? 0.35 : Math.min(0.35, half * 0.5),
    G.cam === 2 ? 1 : clamp(half, 0.3, 1),
    camInit,
  );
  if (G.cam === 0 && !s.rag) lookYaw = wrap(headYaw + wrap(lookYaw - headYaw) * 0.45);
  /* that camera is on his head */ tilt.step(dt, s.speed > 1.5 && !G.home);
  drone.plan(dt, shotAt(), inp.steer);
  if (!drag) {
    lookT += dt;
    if (lookT > 2.5 && s.speed > 1.5) {
      const k = Math.exp(-dt * 1.4);
      lookX *= k;
      lookY *= k;
    }
  }
  const LX = lookX + tilt.x,
    LY = clamp(lookY + tilt.y, -1.1, 1.1),
    Y = lookYaw + LX,
    fly = G.cam === 2 && !G.home;
  s.gaze = [fly ? lookYaw : Y, clamp(Math.atan(Math.sin(Y) * gx - Math.cos(Y) * gz) * 0.55, -0.6, 0.3) - (fly ? 0 : LY * 0.85)];
  /* down the slope ahead of him, and wherever the player looks */ const z = G.zoom || 1,
    dirv = y => new V3(Math.sin(y), 0, -Math.cos(y)),
    tan = dir => -(dir.x * n.x + dir.z * n.z) / n.y;
  let want = new V3(),
    at = new V3(),
    fov = 62,
    lag = 8,
    minH = 0.9;
  if (!!s.rag !== falling) {
    falling = !!s.rag;
    if (G.cam === 0 || !falling) camInit = true;
  }
  if (s.rag && G.cam < 2) {
    const f = dirv(Y + 0.75),
      g = tan(f),
      D = (5.2 + s.speed * 0.05) * z;
    want
      .copy(p)
      .addScaledVector(f, -D)
      .add(new V3(0, -g * D * 0.8 + 1.9 + LY * 4, 0));
    at.copy(p);
    fov = 52;
    lag = 7;
    minH = 1;
  } // a fall is always seen from outside
  else if (G.home) {
    const f = dirv(G.homeA + G.home * 0.11 + LX),
      D = 7.4 - G.home * 0.2;
    want.copy(p).addScaledVector(f, -D);
    want.y = p.y + 2.0 + LY * 5;
    at.copy(p).add(new V3(0, 1.05, 0));
    fov = 46;
    lag = 1.7;
    minH = 1.5;
  } // in among the crowd
  else if (G.cam === 0) {
    const f = dirv(Y),
      g = tan(dirv(lookYaw)),
      hp = s.headPos();
    want
      .copy(hp)
      .addScaledVector(f, -0.5)
      .add(new V3(0, 0.74, 0));
    at.copy(hp)
      .addScaledVector(f, 6)
      .add(new V3(0, clamp(g, -1.1, 0.4) * 3.6 - 2.5 - LY * 6, 0));
    {
      const o = s.v
        .clone()
        .applyAxisAngle(new V3(0, 1, 0), -LX)
        .multiplyScalar(-0.026);
      want.add(o);
      at.add(o);
    }
    /* a little behind at speed, and it turns with his head */ fov = 96;
    lag = 30;
    minH = 1;
  } else if (G.cam === 1) {
    const f = dirv(Y),
      g = tan(f),
      D = (6.4 + s.speed * 0.07) * z;
    want
      .copy(p)
      .addScaledVector(f, -D)
      .add(new V3(0, -g * D * 0.72 + 2.5 + LY * 4 + s.flex * 0.8, 0));
    at.copy(p)
      .addScaledVector(f, 5)
      .add(new V3(0, clamp(g, -1, 0.5) * 4 + 1.1 + s.flex * 0.8, 0));
    /* it goes with his body, not with every bump under his skis */ fov = 60 + s.speed * 0.35;
    lag = 9;
  } else {
    const w = drone.step(
      dt,
      p,
      wayDown(p),
      a => Math.sin(a) * gx - Math.cos(a) * gz,
      (x, z) => height(x, z, 1),
      camInit,
      s.v,
    );
    want.copy(w);
    at.copy(w.at);
    fov = 47;
    lag = 0;
    minH = 1.2;
  }
  if (camInit || !lag) {
    if (camInit) G.cut = 2;
    cp.copy(want);
    ct.copy(at);
    camInit = false;
  } /* the drone does its own easing */ else {
    cp.addScaledVector(s.v, dt);
    const k = 1 - Math.exp(-dt * lag),
      k2 = 1 - Math.exp(-dt * Math.max(5, lag));
    ct.addScaledVector(s.v, dt);
    cp.lerp(want, k);
    ct.lerp(at, k2);
  }
  const h = (T.corn.near(cp.x, cp.z) ? floor(cp.x, cp.z, Math.max(cp.y, p.y + 1)) : height(cp.x, cp.z, 2)) + minH;
  if (cp.y < h) cp.y = h;
  cam.position.copy(cp);
  cam.up.set(0, 1, 0);
  cam.lookAt(ct);
  if (fly) {
    setFov(fov, 0.25);
    cam.rotateX(Math.atan(Math.tan(cam.fov * 0.00873) * 0.74 * Math.tanh(0.55 * drone.sky)));
  }
  /* he is in the lower part of the picture, with the way ahead and the mountains above him. The phone does nothing here: only the player's fingers move it */ roll +=
    ((G.cam < 2 ? -s.lean * 0.14 : 0) + (G.cam ? 0 : -s.lie * s.hs * 0.55) - roll) * Math.min(1, dt * 4);
  cam.rotateZ(roll);
  if (s.speed > 12 && G.cam === 0) {
    const k = (s.speed - 12) * 0.0003;
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k);
  }
  if (G.cam === 0 && !s.rag) {
    cam.rotateX(-s.fold * 0.38);
    cam.rotateZ(-s.sway * 0.5);
  } // the camera is on his head: a hard landing throws it
  if (!fly && s.rattle + s.judder > 0.02 && !s.rag && !s.air) {
    const k = s.rattle * 0.0035 + s.judder * (G.cam ? 0.005 : 0.01);
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k * 0.6);
    cam.rotateZ((Math.random() - 0.5) * k);
  }
  if (!fly && s.shake > 0.02) {
    /* what shakes him does not shake a drone */ const k = s.shake * 0.045;
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k);
    cam.rotateZ((Math.random() - 0.5) * k);
  }
  setFov(fov, 0.25);
}
function setFov(f, near) {
  if (innerWidth < innerHeight) f = Math.min(100, f * 1.25);
  if (Math.abs(cam.fov - f) > 0.05 || cam.near !== near) {
    cam.fov = f;
    cam.near = near;
    cam.updateProjectionMatrix();
  }
}
// path mode: a ribbon laid on the snow from the skier to the film line and on down it
let ribbon;
function ribbonInit() {
  const n = 90,
    g = new THREE.BufferGeometry(),
    uv = [],
    ix = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  for (let i = 0; i < n; i++) {
    uv.push(0, i / (n - 1), 1, i / (n - 1));
    if (i) {
      const k = i * 2;
      ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  ribbon = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float uTime;varying vec2 u;void main(){float e=smoothstep(0.,.18,u.x)*smoothstep(1.,.82,u.x);float k=fract(u.y*30.-abs(u.x-.5)*.9*-1.-uTime*.9);float a=e*(.50+.45*smoothstep(.35,.6,k)*smoothstep(1.,.85,k))*smoothstep(0.,.05,u.y)*smoothstep(1.,.75,u.y);gl_FragColor=vec4(2.2,.20,.05,a);}',
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 3;
  scene.add(ribbon);
}
let rbT = 0;
function ribbonStep(dt) {
  ribbon.visible = G.show && (G.state === 'play' || G.state === 'pause' || G.state === 'scout');
  if (!ribbon.visible || (rbT -= dt) > 0) return;
  rbT = 0.1;
  const s = skier.p,
    pr = progress(s.x, s.z),
    n = 90,
    P = ribbon.geometry.attributes.position.array,
    join = Math.max(25, pr.off * 1.1),
    at = d => {
      const q = along(pr.d + d * (pr.off > 60 ? 0.45 : 1) + 2),
        k = 1 - ss(0, join, d),
        o = along(pr.d);
      return [q[0] + (s.x - o[0]) * k, q[1] + (s.z - o[1]) * k];
    },
    L = 230 + pr.off;
  let a = at(2.5);
  for (let i = 0; i < n; i++) {
    const b = at(2.5 + ((i + 1) / n) * L),
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1,
      w = 1.05;
    for (const [k, sd] of [
      [0, -1],
      [1, 1],
    ]) {
      const x = a[0] - (dz / l) * w * sd,
        z = a[1] + (dx / l) * w * sd,
        j = (i * 2 + k) * 3;
      P[j] = x;
      P[j + 1] = height(x, z, 1) + 0.22;
      P[j + 2] = z;
    }
    a = b;
  }
  ribbon.geometry.attributes.position.needsUpdate = true;
}
G.talk = true;
G.show = false;
/* the two kinds of help: the radio, and the path on the snow. With neither, he finds his own way */ const radio = (G.radio = new Radio(
  snd,
  t => {
    const e = $('cap');
    e.textContent = t;
    e.classList.toggle('on', !!t && $('caps').checked);
  },
));
const arrive = p => {
  {
    const w = G.show && !G.talk;
    note(p.n, w ? p.say : p.alt.toLocaleString('en-GB') + ' m', w ? 9500 : 4500);
  }
  radio.last = radio.t;
  radio.say(['p_' + (p.id || p.k)], true);
};
const VIEW = DAY.view;
let ov = { a: VIEW.from, el: 0.42, r: 11500, t: 0 }; // where the start screen and the map look from
const MAPC = new V3(...VIEW.map),
  mapC = MAPC.clone();
let zoomTo = 0;
const mapHome = () => {
  mapC.copy(MAPC);
  zoomTo = 0;
  G.zoom = 1;
};
// f below 1 zooms in, towards the ground at that spot on the screen, or towards the skier if there is none
function mapZoom(f, x, y) {
  const z0 = G.zoom || 1,
    z = clamp(z0 * f, G.state === 'menu' ? 0.5 : 0.1, 1.7);
  f = z / z0;
  G.zoom = z;
  if (G.state === 'menu') return;
  if (f > 1) {
    mapC
      .sub(MAPC)
      .multiplyScalar(z >= 1 ? 0 : (1 - z) / (1 - z0))
      .add(MAPC);
    return;
  }
  let H = null,
    k = f;
  if (x === undefined) {
    H = skier.p;
    k = f * f;
  } else {
    const d = new V3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(cam).sub(cam.position).normalize(),
      p = new V3();
    for (let t = 80; t < 24000; t *= 1.03) {
      p.copy(cam.position).addScaledVector(d, t);
      if (base(p.x, p.z) > p.y) {
        H = p;
        break;
      }
    }
  }
  if (H) mapC.sub(H).multiplyScalar(k).add(H);
}
function mapSlide(dx, dy) {
  if (G.state === 'menu') return;
  const w = (2 * Math.tan(cam.fov * 0.00873) * cam.position.distanceTo(mapC)) / innerHeight,
    s = Math.sin(ov.a),
    c = Math.cos(ov.a),
    v = (dy * w) / Math.max(0.45, Math.sin(ov.el)),
    h = base(mapC.x, mapC.z),
    k = 1 - Math.min(1, G.zoom);
  mapC.x = clamp(mapC.x - c * dx * w - s * v, -6500, 3500);
  mapC.z = clamp(mapC.z + s * dx * w - c * v, -2500, 4500);
  mapC.y += (base(mapC.x, mapC.z) - h) * k;
}
function overview(dt) {
  ov.t += dt;
  if (!drag) ov.a += dt * 0.022;
  ov.a -= lookX;
  ov.el = clamp(ov.el + lookY * 0.8, 0.12, 1.25);
  lookX = lookY = 0;
  pinchStep();
  if (Math.abs(zoomTo) > 0.01) {
    const k = zoomTo * (1 - Math.exp(-dt * 7));
    zoomTo -= k;
    mapZoom(Math.exp(k));
  }
  lineS.value = clamp((G.zoom || 1) * 1.25, 0.16, 1.25);
  const c = G.state === 'menu' ? new V3(...VIEW.menu) : mapC,
    r = (G.state === 'menu' ? VIEW.far : VIEW.far + 700) * (G.zoom || 1) * (innerWidth < innerHeight ? 1.35 : 1);
  const wide = G.state === 'menu' && innerWidth > 900;
  cam.position.set(c.x + Math.sin(ov.a) * Math.cos(ov.el) * r, c.y + Math.sin(ov.el) * r, c.z + Math.cos(ov.a) * Math.cos(ov.el) * r);
  cam.position.y = Math.max(cam.position.y, base(cam.position.x, cam.position.z) + 60 + 240 * Math.min(1, G.zoom || 1));
  cam.up.set(0, 1, 0);
  cam.lookAt(c);
  if (wide) cam.rotateY(0.17);
  setFov(42, 25);
}
const SC = { d0: 0, t: 0 };
const SCT = 9;
function scout() {
  if (!G.talk && !G.show) return toast('No drone. You are finding your own way');
  if (!skier.held && skier.speed > 0.8) return toast('Stop first, then send the drone');
  G.state = 'scout';
  SC.t = 0;
  const pr = progress(skier.p.x, skier.p.z);
  SC.d0 = pr.d;
  hud();
  note('Drone scouting ahead', 'Shows the next stretch of his line. Press any key to come back.');
}
function scoutCam(dt) {
  SC.t += dt;
  const u = SC.t / SCT,
    e = u < 0.82 ? ss(0, 0.82, u) : 1,
    L = Math.min(620, T.line.len - SC.d0 - 5),
    a = along(SC.d0 + 20 + e * L * 0.85),
    b = along(SC.d0 + 95 + e * L * 0.85),
    hh = height(a[0], a[1], 8),
    w = new V3(a[0], hh + 30, a[1]),
    t = new V3(b[0], height(b[0], b[1], 8) + 2, b[1]);
  if (SC.t <= dt * 1.5) {
    ct.copy(skier.p);
  }
  cp.lerp(w, 1 - Math.exp(-dt * 2.2));
  ct.lerp(t, 1 - Math.exp(-dt * 2.6));
  cp.y = Math.max(cp.y, height(cp.x, cp.z, 8) + 9);
  cam.position.copy(cp);
  cam.up.set(0, 1, 0);
  cam.lookAt(ct);
  setFov(58, 0.25);
  if (SC.t > SCT || (SC.t > 0.6 && Object.values(K).some(Boolean))) {
    G.state = 'play';
    camInit = true;
    note();
    hud();
  }
}

// The opening shot at each start: a drone sweeps round him and swoops in to where your camera sits, so you take over without a cut.
const SHOT = 8.5;
let shot = null;
function shotStart(p) {
  // the end of the shot is wherever the chosen camera would stand
  const c = skier.p.clone();
  c.y += 1;
  const o = cp.clone().sub(c),
    D = o.length(),
    q = p.shot,
    a = Math.atan2(o.x, -o.z);
  shot = {
    t: 0,
    c,
    end: cp.clone(),
    at: G.cam === 2 ? cam.getWorldDirection(new V3()).multiplyScalar(cp.distanceTo(ct)).add(cp) : ct.clone(),
    fov: cam.fov,
    D,
    el: Math.asin(o.y / D),
    a,
    q,
    L: new V3(...q.look),
    lift: 0,
  };
  G.state = 'intro';
  $('tn').textContent = p.n;
  $('th').textContent = p.alt.toLocaleString('en-GB') + ' m';
  hud();
  shotCam(0);
  shot.lift = shot.need;
  shotCam(0);
  return new Promise(r => (shot.done = r));
}
function shotCam(dt) {
  const s = shot,
    u = Math.min(1, (s.t += dt) / SHOT),
    E = 0.5 * u * (1 - u) * (1 - u) + u * u * (3 - 2 * u),
    D = Math.exp(lerp(Math.log(s.q.far), Math.log(s.D), E)),
    el = lerp(s.q.up / 57.3, s.el, E),
    a = s.a + (s.q.turn / 57.3) * (1 - E);
  const p = new V3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)).multiplyScalar(D).add(s.c);
  s.need = 0; // keep clear of the mountain, looking a little ahead so it rises early and gently
  for (let i = 0; i < 6; i++) {
    const A = a - (s.q.turn / 57.3) * i * 0.03 * (1 - E),
      g = height(s.c.x + Math.sin(A) * Math.cos(el) * D, s.c.z - Math.cos(A) * Math.cos(el) * D, 8);
    s.need = Math.max(s.need, g + Math.min(60, D * 0.1) - p.y);
  }
  s.lift += (s.need - s.lift) * (1 - Math.exp(-dt * 2.5));
  p.y += s.lift * (1 - ss(0.9, 1, u));
  p.y = Math.max(p.y, height(p.x, p.z, 4) + Math.min(6, 0.9 + D * 0.03));
  const w = ss(0.12, 0.66, u),
    d0 = s.L.clone().sub(p).normalize(),
    d1 = s.at.clone().sub(p).normalize();
  cam.position.copy(p);
  cam.up.set(0, 1, 0);
  cam.lookAt(d0.lerp(d1, w).normalize().add(p));
  setFov(s.fov && lerp(46, s.fov / (innerWidth < innerHeight ? 1.25 : 1), ss(0.4, 1, u)), 0.25);
  if (u >= 1) s.done?.();
}
function shotSkip() {
  if (G.state === 'intro' && shot && !shot.skip) {
    shot.skip = true;
    fade(0, 160).then(() => shot.done());
  }
}

// ---- game flow --------------------------------------------------------------------------
let toastT, noteT;
function toast(t) {
  const e = $('toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), 1900);
}
function note(h, b, ms = 9500) {
  const e = $('note');
  clearTimeout(noteT);
  if (!h) return e.classList.remove('on');
  $('nh').textContent = h;
  $('nb').textContent = b;
  e.classList.add('on');
  noteT = setTimeout(() => e.classList.remove('on'), ms);
}
function hud() {
  document.body.dataset.state = G.state;
  const own = !G.talk && !G.show;
  document.body.dataset.guide = own ? 'own' : (G.talk ? 'radio ' : '') + (G.show ? 'path' : '');
  if (G.state === 'pause') $('tomenu').before($('help'), $('opts'));
  else if (G.state === 'menu') {
    $('menu').querySelector('.fs').before($('help'));
    $('menu').querySelector('.fs').after($('opts'));
  }
  /* one set of settings, on whichever screen is up */ G.routeM?.forEach(
    m => (m.visible = G.state === 'done' || (!own && (G.state === 'menu' || G.state === 'map'))),
  );
  if (G.boots) G.boots.visible = !own && south;
  if (G.mine) G.mine.visible = G.state === 'map' || G.state === 'done';
  G.wandM?.forEach(m => (m.visible = G.show));
  if (skier) skier.g.visible = G.state !== 'menu';
  G.cut = 2;
}
let fadeN = 0;
const fade = async (to, ms = 700) => {
  const a = G.fade,
    t0 = performance.now();
  await new Promise(r => {
    const me = ++fadeN,
      f = () => {
        if (me !== fadeN) return r();
        /* a newer fade takes over */ const k = Math.min(1, (performance.now() - t0) / ms);
        G.fade = lerp(a, to, k);
        k < 1 ? setTimeout(f, 16) : r();
      };
    f();
  });
};
G.fade = 1;
function clockFor(d) {
  const L = G.morning ? CLOCK.morning : CLOCK.day;
  let h = L[0][1];
  for (let i = 0; i < L.length - 1; i++)
    if (d >= L[i][0].d) h = lerp(L[i][1], L[i + 1][1], clamp((d - L[i][0].d) / (L[i + 1][0].d - L[i][0].d), 0, 1));
  return h;
}
// Looking by moving the phone. Android just sends the readings; an iPhone asks once, and only straight after a tap, so that is when he sets off
const DO = window.DeviceOrientationEvent,
  asks = typeof DO?.requestPermission === 'function';
let tiltOk = !asks;
const tiltShow = () => {
  $('tilt').hidden = !document.body.classList.contains('touch') || !(asks || tilt.seen);
};
if (DO)
  addEventListener('deviceorientation', e => {
    const was = tilt.seen;
    tilt.read(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0, e.timeStamp / 1000);
    if (!was && tilt.seen) tiltShow();
  });
function tiltAsk() {
  if (!asks || tiltOk || tilt.seen || !$('look').checked || $('tilt').hidden) return;
  DO.requestPermission()
    .then(r => {
      tiltOk = r === 'granted';
      if (!tiltOk) throw 0;
    })
    .catch(() => {
      $('look').checked = tilt.on = false;
      toast('Drag with two fingers to look around');
    });
}
async function begin(k) {
  if (G.busy) return;
  G.busy = true;
  guard();
  const p = PLACES.find(q => q.k === k);
  tiltAsk();
  homeOff();
  snd.on ? snd.again() : snd.start();
  await Promise.all([fade(0), Promise.race([snd.c.resume(), new Promise(r => setTimeout(r, 800))])]);
  G.morning = k in MORNING;
  G.maxD = p.d;
  G.hours = START[k];
  trackBack({ seg: 0, path: 0 });
  T.corn.reset();
  const a = along(p.d + (k === 'summit' ? 0.2 : 0)),
    b = along(p.d + 14);
  skier.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  crew.reset(G.morning, progress(p.x, p.z, T.routes[1]).d, south);
  G.path = [];
  G.stats = { t0: 0, max: 0, falls: 0, off: 0, dist: 0, top: skier.p.y };
  G.seen = new Set(PLACES.filter(q => q.d < p.d - 5).map(q => q.k));
  G.focus = skier.p;
  G.state = 'play';
  G.bankT = 0;
  G.top = k === 'summit' ? 1 : 0;
  G.bank = G.top * WX.ridge;
  TR.last = null;
  lookX = lookY = 0;
  tilt.zero();
  G.zoom = 1;
  camInit = true;
  drone.plan(0, shotAt(), 0, true);
  camera(0.016);
  hud();
  sunStep(true);
  settle(60);
  if (G.shots ?? (!G.manual && !matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const s = shotStart(p);
    settle(60);
    fade(1, 1200);
    await s;
    tilt.zero();
    G.state = 'play';
    if (!shot.skip) G.fade = 1;
    else {
      camInit = true;
      settle(20);
    }
    shot = null;
    hud();
  }
  G.busy = false;
  G.keysT = 16;
  radio.reset();
  radio.on = G.talk;
  await fade(1, 1400);
  G.seen.add(k);
  if (G.state === 'play') arrive(k === 'camp2' ? { ...p, n: 'Camp 2, morning' } : p);
}
function recover() {
  if (G.state !== 'play' || G.home) return;
  G.stats.falls += skier.lost ? 1 : 0;
  trackBack(skier.recover());
  camInit = true;
}
async function lost() {
  if (G.busy) return;
  G.busy = true;
  radio.stop();
  const w = skier.rag ? '' : skier.lost;
  await new Promise(r => setTimeout(r, 650));
  await fade(0, 500);
  if (w) {
    $('card').textContent = w + '. Back to your last safe stop.';
    $('card').classList.add('on');
  }
  G.stats.falls++;
  trackBack(skier.recover());
  camInit = true;
  await new Promise(r => setTimeout(r, w ? 1500 : 500));
  $('card').classList.remove('on');
  await fade(1, 700);
  G.busy = false;
}
async function night() {
  G.busy = true;
  radio.stop();
  await fade(0, 1600);
  $('card').textContent = 'Dark falls at Camp 2. The Icefall is only safe in the cold of the morning, so you wait.';
  $('card').classList.add('on');
  G.morning = true;
  G.hours = DAY.morning.camp2;
  crew.reset(true, progress(PLACES[6].x, PLACES[6].z, T.routes[1]).d, true);
  const p = PLACES[6],
    a = along(p.d + 25),
    b = along(p.d + 45);
  skier.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  G.bank = 0;
  G.bankT = 0;
  TR.last = null;
  camInit = true;
  camera(0.016);
  sunStep(true);
  settle(60);
  await new Promise(r => setTimeout(r, 4200));
  $('card').classList.remove('on');
  await fade(1, 2200);
  G.busy = false;
  arrive({ ...PLACES[6], n: 'Camp 2, next morning' });
}
// rock that cannot be skied: skis off, down the rope, and on from the foot of it
async function abseil(q) {
  G.busy = true;
  radio.stop();
  radio.say(['p_' + q.k], true);
  await fade(0, 900);
  $('card').textContent = q.rope.text;
  $('card').classList.add('on');
  const p = place(q.rope.to),
    a = along(p.d + 4),
    b = along(p.d + 18);
  G.maxD = p.d;
  G.hours = DAY.times[p.k];
  skier.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
  TR.last = null;
  camInit = true;
  camera(0.016);
  sunStep(true);
  settle(60);
  await new Promise(r => setTimeout(r, 4600));
  $('card').classList.remove('on');
  await fade(1, 1600);
  G.busy = false;
  G.seen.add(p.k);
  arrive(p);
}
// the last metres: once he reaches the crowd he pulls up by himself, they applaud, and then come the figures
function homeOff() {
  if (G.home) {
    G.cam = G.camWas;
    G.home = 0;
  }
  G.arr = 0;
}
function homeStep(dt) {
  const b = END,
    s = skier,
    near = Math.hypot(s.p.x - b.x, s.p.z - b.z) < 110;
  if (!near && !G.home) {
    G.arr = 0;
    return;
  }
  if (!G.arr && !G.home) radio.say(['p_' + b.k], true);
  G.arr = (G.arr || 0) + dt;
  if (s.fall || s.lost) return;
  if (!G.home) {
    const a = (b.tx - s.p.x) * b.ux + (b.tz - s.p.z) * b.uz,
      d = Math.hypot(b.tx - s.p.x, b.tz - s.p.z);
    if (d < 1.5 + (s.speed * s.speed) / 20 || (a < 0 && d < 30) || (s.held && d < 26 && G.arr > 2) || G.arr > 60) {
      G.home = 0.001;
      G.camWas = G.cam;
      if (!G.cam) camInit = true;
      G.cam = 2;
      G.homeA = Math.atan2(b.ux, -b.uz) + 2.75;
      lookX = lookY = 0;
      camSign(G.camWas);
    }
    return;
  }
  G.home += dt;
  if (G.home > 9 && !G.busy) {
    G.busy = true;
    fade(0, 900).then(() => {
      homeOff();
      finish();
      G.busy = false;
      fade(1, 900);
    });
  }
}
function finish() {
  mapHome();
  G.state = 'done';
  mine();
  const s = G.stats,
    m = Math.floor(s.t0 / 60),
    f = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  $('stats').innerHTML =
    f('Descent', Math.round(hudAlt(s.top) - hudAlt(skier.p.y)).toLocaleString('en-GB') + ' m') +
    f('Skied', (s.dist / 1000).toFixed(1) + ' km') +
    f('Time on skis', m + ' min ' + Math.round(s.t0 % 60) + ' s') +
    f('Top speed', Math.round(s.max * 3.6) + ' km/h') +
    f('Rescues', s.falls) +
    f('Furthest from his line', Math.round(s.off) + ' m');
  hud();
}
function mine() {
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
function map(on) {
  if (on) {
    mine();
    mapHome();
    G.state = 'map';
    lookX = lookY = 0;
  } else {
    G.state = 'play';
    G.zoom = 1;
    lookX = lookY = 0;
    tilt.zero();
    camInit = true;
  }
  hud();
}
function pause(on) {
  radio.stop();
  tilt.zero();
  G.state = on ? 'pause' : 'play';
  on ? snd.pause(true) : snd.on && snd.again();
  hud();
} // going on makes a new way out for the sound, so a pause cures any silence
function menu() {
  radio.stop();
  G.state = 'menu';
  G.zoom = 1;
  G.hours = 16.2;
  G.bank = 0;
  G.focus = new V3(1953, 8850, 810);
  snd.pause(false);
  lookX = lookY = 0;
  note();
  hud();
  sunStep(true);
}

const lab = $('labels'),
  p0 = [];
let labE = [],
  labN = 0;
const seen = v => {
  const c = cam.position,
    L = v.distanceTo(c);
  for (let t = 120; t < L - 60; t += 60 + t * 0.02) {
    const k = 1 - t / L,
      y = v.y + (c.y - v.y) * (1 - k);
    if (base(v.x + (c.x - v.x) * (1 - k), v.z + (c.z - v.z) * (1 - k)) > y + 45) return false;
  }
  return true;
}; // is the mountain in the way? one name is checked each frame
function labels() {
  const on = G.state === 'menu' || G.state === 'map' || G.state === 'done';
  lab.style.display = on ? '' : 'none';
  if (!on) return;
  const L = [
    ...PLACES.filter(p => !p.minor && !p.quiet),
    { n: 'Lhotse', alt: 8516, x: 2669, z: 3699 },
    { n: 'Nuptse', alt: 7864, x: -1810, z: 3099 },
    ...(south ? [] : [{ n: 'Changtse', alt: 7543, x: 824, z: -3220 }]),
  ];
  L.unshift({ n: 'You', x: skier.p.x, z: skier.p.z, you: 1 });
  if (!labE.length)
    labE = L.map(p => {
      const d = document.createElement('div');
      d.innerHTML = `<b></b><i></i>`;
      d.firstChild.textContent = p.map || p.n;
      d.lastChild.textContent = p.you ? '' : p.alt.toLocaleString('en-GB') + ' m';
      if (p.you) d.className = 'you';
      lab.append(d);
      return d;
    });
  const v = new V3(),
    used = [];
  const n0 = labN++ % L.length;
  L.forEach((p, i) => {
    v.set(p.x, base(p.x, p.z) + (p.you ? 5 : 40 * Math.min(1, G.zoom || 1)), p.z);
    if (i === n0 || labN <= L.length) p0[i] = seen(v);
    v.project(cam);
    const x = (v.x * 0.5 + 0.5) * innerWidth;
    let y = (-0.5 * v.y + 0.5) * innerHeight - 12;
    const show = p0[i] && !(p.you && G.state !== 'map') && v.z < 1 && x > 20 && x < innerWidth - 40 && y > 74;
    let n = 0;
    while (used.some(u => Math.abs(u[0] - x) < 96 && Math.abs(u[1] - y) < 34) && n++ < 6) y -= 34;
    if (show) used.push([x, y]);
    labE[i].style.opacity = show ? 1 : 0;
    labE[i].style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
  });
}

let rocks;
const noises = () => {
  for (const [k, f] of skier.fx) snd.hit(k, f);
  skier.fx.length = 0;
};
const pace = dt => {
  if (skier.slow > 0) {
    skier.slow -= dt;
    return dt * 0.28;
  }
  return dt;
}; // slow motion as the first bone goes
let hT = 0;
function game(dt) {
  readInput();
  const n = Math.max(1, Math.ceil(dt / 0.0112));
  if (G.busy && skier.lost) {
    if (skier.rag) {
      for (let i = 0; i < n; i++) skier.ragStep(dt / n);
      sprayStep(dt);
      noises();
    }
    return;
  }
  if (G.home) {
    inp.stop = skier.speed > 0.3;
    inp.steer = inp.back = 0;
    inp.go = false;
  }
  rocks.update(skier.p);
  if (!G.busy) for (let i = 0; i < n; i++) skier.step(dt / n, inp);
  trackAdd();
  sprayStep(dt);
  const s = G.stats;
  if (!skier.held) {
    s.t0 += dt;
    s.dist += skier.speed * dt;
  }
  if (!skier.fall && !skier.air) s.max = Math.max(s.max, skier.speed);
  homeStep(dt);
  if (!G.busy && !G.arr) radio.update(dt, skier, G.bank * (1 - (G.top || 0)), crew);
  noises();
  if (skier.said) {
    toast(skier.said);
    skier.said = null;
  }
  if (skier.lost) return lost();
  if ((hT -= dt) > 0) return;
  hT = 0.12;
  const p = progress(skier.p.x, skier.p.z),
    p2 = progress(skier.p.x, skier.p.z, T.routes[1]),
    off = Math.min(p.off, p2.off);
  if (!G.arr) s.off = Math.max(s.off, p.off);
  if (p.off < 350) G.maxD = Math.max(G.maxD, p.d);
  let g = clockFor(G.maxD);
  G.hours = g > G.hours ? Math.min(g, G.hours + 0.004) : G.hours;
  let near = PLACES[0];
  for (const q of PLACES) if (G.maxD >= q.d - 30) near = q;
  $('alt').textContent = Math.round(hudAlt(skier.p.y)).toLocaleString('en-GB');
  $('spd').textContent = Math.round(skier.speed * 3.6);
  $('spd').style.color = skier.fall || skier.rattle < 0.35 ? '' : skier.rattle < 0.8 ? '#ffc14d' : '#ff6a4d';
  $('slope').textContent = Math.round(skier.slope) + '°';
  {
    const a = Math.min(68, skier.slope) / 57.3,
      l = Math.min(26, 23 / Math.tan(Math.max(0.01, a))),
      h = l * Math.tan(a);
    $('wedge').firstChild.setAttribute('d', `M2 ${(24.5 - h).toFixed(1)}V24.5H${(2 + l).toFixed(1)}Z`);
  }
  /* a small picture of how steep it is */ document.body.toggleAttribute('data-still', !!skier.held || skier.speed < 0.8);
  $('place').textContent = near.n;
  const hh = Math.floor(G.hours),
    mm = Math.floor((G.hours - hh) * 60);
  $('now').textContent = `${near.n}, ${$('alt').textContent} m, ${hh}:${String(mm).padStart(2, '0')}`;
  if (ROPE && !G.busy && !skier.fall && !skier.lost && Math.hypot(ROPE.x - skier.p.x, ROPE.z - skier.p.z) < 260) {
    const a = progress(skier.p.x, skier.p.z),
      f = place(ROPE.rope.to);
    if (a.d > ROPE.d - 12 && a.d < f.d - 15 && a.off < 70) {
      G.seen.add(ROPE.k);
      return abseil(ROPE);
    }
  } // anywhere on the bare rock, however he came to it
  for (const q of PLACES)
    if (!G.seen.has(q.k) && Math.hypot(q.x - skier.p.x, q.z - skier.p.z) < (q.minor ? 70 : 110) && !q.rope) {
      G.seen.add(q.k);
      if (q.k === 'camp2' && !G.morning) return night();
      if (q !== END) arrive(q);
      if (q.k === 'camp1') snd.rumble();
    }
  if (G.show && off > 190 && !G.offSaid) {
    G.offSaid = true;
    note('You are off the known lines', 'Stop with Space and press M for the map, or F to send the drone.');
  }
  if (off < 90) G.offSaid = false;
  $('line').textContent = !G.show || G.arr ? '' : off < 60 ? '' : Math.round(off / 10) * 10 + ' m from a known line';
}
function weather(dt) {
  // clouds roll in and lift again; thickest between the Col and Camp 2
  G.bankT += dt;
  let t = 0,
    y = 7000;
  if (G.state === 'play' || G.state === 'scout' || G.state === 'intro') {
    const d = G.maxD,
      c = (G.bankT % 150) / 150;
    const pulse = ss(0.34, 0.46, c) * (1 - ss(0.62, 0.74, c));
    const mid = BAND ? ss(BAND[0].d + 100, BAND[0].d + 700, d) * (1 - ss(BAND[1].d - 200, BAND[1].d + 900, d)) : 0;
    t = G.morning ? pulse * WX.morning : clamp(pulse * WX.passing + mid * WX.band, 0, 0.84);
    G.top = G.morning ? 0 : (1 - ss(330, 640, d)) * (1 - pulse);
    G.by = lerp(skier.p.y + 40, 7930, G.top);
    t = Math.max(t, WX.ridge * G.top);
  } /* on the summit ridge the cloud lies just below him, as it did that day */ else if (G.state === 'pause') t = G.bank;
  const o = G.bank;
  G.bank += (t - G.bank) * (1 - Math.exp(-dt * 0.5));
  G.reveal = clamp((G.reveal || 0.4) + dt * (o > G.bank && G.bank < 0.5 ? 0.22 : -0.02), 0.15, 1);
  clouds.uniforms.uBank.value = G.bank;
  clouds.uniforms.uBankY.value = G.by || 7000;
  clouds.uniforms.uDark.value = G.top || 0;
  const c = clouds.uniforms,
    o2 = G.state === 'menu' || G.state === 'map' || G.state === 'done';
  c.uSeaOut.value = WX.sea[G.morning ? 1 : 0];
  c.uSeaIn.value = o2 ? 4300 : 4500;
  terr.uniforms.uCloudSh.value = o2 ? 0.35 : clamp(0.35 + G.bank * (1 - (G.top || 0)), 0, 0.9);
}

const PV = new THREE.Matrix4(),
  PP = new THREE.Matrix4(),
  v3 = new V3();
let ci = 0,
  fps = 16;
let ridgeStep;
function draw(dt) {
  const u = clouds.uniforms,
    f = final.uniforms;
  cam.updateMatrixWorld();
  PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  sky.position.copy(cam.position);
  if (skier.g.visible) skier.pose(false);
  skier.show();
  if (skier.g.visible) {
    const c = terr.uniforms.uCap.value,
      up = n => n.getWorldPosition(new V3());
    const a = up(skier.hip),
      h = up(skier.head),
      p = skier.p;
    c[0].set(p.x, p.y + 0.15, p.z, 0.15);
    c[1].set(a.x, a.y, a.z, 0);
    c[2].set(a.x, a.y, a.z, 0.21);
    c[3].set(h.x, h.y, h.z, 0);
    const s = skier.rag
      ? [skier.rag.P[11].p, skier.rag.P[12].p]
      : [new V3(0, 0.05, -0.8), new V3(0, 0.05, 0.8)].map(v => skier.g.localToWorld(v));
    c[4].set(s[0].x, s[0].y, s[0].z, 0.13);
    c[5].set(s[1].x, s[1].y, s[1].z, 0);
  } else terr.uniforms.uCap.value.forEach(c => (c.w = 0));
  const fo = flakes.material.uniforms;
  fo.uC.value.copy(cam.position);
  windStep(dt);
  fo.uOff.value.x += dt * (4 + G.bank * 6 + G.gust * 5);
  fo.uOff.value.y -= dt * 0.8;
  fo.uOff.value.z += dt * (3 + G.gust * 3.7);
  fo.uA.value = clamp((cam.position.y - 6300) / 2600, 0.12, 0.55) + G.bank * 0.4;
  fo.uPx.value = G.H / (2 * Math.tan(cam.fov * 0.00873));
  flakes.visible = ['play', 'scout', 'intro'].includes(G.state);
  ridgeStep(cam.position, fo.uPx.value);
  G.boots?.step(cam.position);
  R.setRenderTarget(rt);
  R.clear();
  R.render(scene, cam);
  forgetMSAA();
  u.tDepth.value = rt.depthTexture;
  u.tHist.value = cl[ci].texture;
  u.tDist.value = cl[ci].textures[1];
  u.uInv.value.copy(PV).invert();
  u.uPrev.value.copy(PP);
  u.uCam.value.copy(cam.position);
  u.uFrame.value = frameNo % 64;
  u.uKeep.value = G.cut > 0 ? 0 : 0.86;
  u.uSteps.value = G.steps;
  u.uHalf.value = G.opt.half ? 1 : 0;
  if (G.cut > 0) G.cut--;
  ci ^= 1;
  pass(clouds, cl[ci]);
  PP.copy(PV);
  v3.copy(cam.position).addScaledVector(U.uSun.value, 9e4).project(cam);
  let vis = 0;
  if (v3.z < 1 && Math.abs(v3.x) < 1.3 && Math.abs(v3.y) < 1.3) {
    vis = 1;
    const s = U.uSun.value,
      l = Math.hypot(s.x, s.z),
      p = cam.position;
    for (let t = 15; t < 9000; t *= 1.25)
      if (base(p.x + (s.x / l) * t, p.z + (s.z / l) * t) > p.y + (s.y / l) * t) {
        vis = 0;
        break;
      }
  }
  G.fl = (G.fl || 0) + (vis - (G.fl || 0)) * Math.min(1, dt * 7);
  f.uSunS.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, G.fl * ss(-0.02, 0.2, U.uSun.value.y) * 2.2);
  f.tC.value = rt.texture;
  f.tCl.value = cl[ci].texture;
  f.tDist.value = cl[ci].textures[1];
  f.tDepth.value = rt.depthTexture;
  {
    const t = Math.tan((cam.fov * Math.PI) / 360);
    f.uEye.value.set(t * cam.aspect, t, cam.near, cam.far);
  }
  f.uPx.value.set(1 / cl[ci].width, 1 / cl[ci].height);
  {
    const m = mistM.uniforms;
    for (const k of ['tCl', 'tDist', 'tDepth', 'uEye', 'uPx']) m[k].value = f[k].value;
    pass(mistM, mist);
    f.tMist.value = mist.texture;
    f.tEdge.value = mist.textures[1];
  }
  f.uFade.value = G.fade;
  f.uExp.value =
    lerp(1.3, 0.84, ss(-0.05, 0.45, U.uSun.value.y)) * lerp(1, 0.5, ss(7900, 8600, cam.position.y) * ss(9400, 9000, cam.position.y));
  /* the camera stops down for sunlit snow and a thin, dark sky */ const hi = skier.g.visible ? clamp((skier.p.y - 7600) / 1200, 0, 1) : 0;
  f.uVig.value = 0.16 + hi * 0.16 + hi * skier.exert * 0.3;
  G.fog = Math.max(0, (G.fog || 0) - dt * 0.7);
  f.uFrost.value = G.cam === 0 && G.state === 'play' ? hi * (0.16 + G.fog * 0.4) : 0;
  f.uTime.value = U.uTime.value % 100;
  const gu = glowM.uniforms;
  gu.tC.value = f.tC.value;
  gu.tCl.value = f.tCl.value;
  gu.uExp.value = f.uExp.value;
  {
    const e = Math.max(1, G.scale);
    gu.uPx.value.set(e / rt.width, e / rt.height);
  }
  pass(glowM, glow);
  const so = softM.uniforms;
  so.tG.value = glow.texture;
  so.uGPx.value.set(1 / glow.width, 1 / glow.height);
  pass(softM, soft);
  f.tG.value = soft.texture;
  pass(final, null);
}
function frame(dt) {
  U.uTime.value += dt;
  radio.tick(dt);
  if (G.state === 'play') {
    const d = pace(dt);
    game(d);
    if (G.state === 'play') camera(d);
  } else if (G.state === 'scout') scoutCam(dt);
  else if (G.state === 'intro')
    shotCam(G.manual ? dt : Math.min(0.25, G.raw || dt)); /* true time, so a slow phone does not get a slow shot */
  else if (G.state !== 'pause') overview(dt);
  const ran = crew.step(dt, skier, cam.position, U.uSun.value, G.state === 'play' && !G.busy);
  for (const v of crew.claps.splice(0)) if (v > 0.02 && G.state !== 'pause') snd.clap(v);
  if (ran && G.state === 'play' && !skier.fall && !skier.lost) skier.crash(ran);
  weather(dt);
  ribbonStep(dt);
  sunStep(false);
  lights(dt);
  terrain(G.state === 'play' ? 3 : 9, G.state === 'play');
  draw(dt);
  labels();
  if (G.keysT > 0 && G.state === 'play') {
    G.keysT -= dt;
    $('keys').classList.toggle('on', G.keysT > 0);
  }
  const s = skier,
    near = G.state === 'menu' ? 0 : G.state === 'intro' && shot ? ss(0.45, 1, shot.t / SHOT) : 1; // how near to him you are: in the opening shot his breath comes up as the camera closes in
  snd.watch(G.state !== 'pause');
  snd.update({
    near,
    breath: s.lost || (s.fall && (s.rag || !s.downT)) ? 0 : near,
    gust: G.gust,
    speed: G.state === 'play' ? s.speed : 0,
    slip: s.slip,
    edge: Math.min(3, s.edge),
    air: s.air > 0.05,
    rock: s.stony,
    soft: s.air || s.fall ? 0 : s.soft,
    under: Math.min(1, s.dive),
    slick: s.air ? 0 : s.slick,
    crust: s.air || s.fall ? 0 : s.crust * (1 - s.gone),
    alt: G.state === 'play' || G.state === 'intro' ? s.p.y : 6800,
    exert: s.exert,
    cloud: G.bank * (1 - (G.top || 0)),
    held: s.held || G.state !== 'play',
    reveal: G.reveal || 0.3,
    inside: G.cam === 0,
    stop: !!inp.stop,
    ice: G.state === 'play' && s.p.y > 5420 && s.p.y < 6060,
  });
}
// How finely it is drawn follows how fast this device can draw it. Too slow: go straight to about the right size, while the opening shot is still running.
// Smooth for a while: try one step finer again, so a busy moment does not leave it soft for good. If that step was too much, wait three times as long before the next try.
// A fast phone goes on past full size, towards one point for each dot of its screen. That is a luxury, so there the rule is strict: late frames put it straight back, and it is a good while before the next try.
const Q = { n: 0, late: 0, calm: 0, more: 3, t: 0, good: 0, wait: 10, up: 99, lod: G.lod, steps: G.steps };
const clock = raw => {
  fps += (Math.min(120, raw) - fps) * 0.04;
};
function tune(dt) {
  if (G.state !== 'play' && G.state !== 'intro') return;
  if (finer(dt)) return;
  Q.up += dt;
  Q.good = fps < 19 ? Q.good + dt : 0;
  if ((Q.t += dt) < 2) return;
  Q.t = 0;
  let k = 0;
  if (fps > 27 && G.scale > 0.46) {
    k = clamp(Math.sqrt(21 / fps), 0.6, 0.9);
    if (Q.up < 12) Q.wait *= 3;
    Q.up = 99;
  } else if (Q.good > Q.wait && G.scale < 1) {
    k = 1.25;
    Q.up = 0;
  }
  if (!k) return;
  G.scale = clamp(G.scale * k, 0.45, 1);
  Q.n = Q.late = Q.calm = 0;
  const e = clamp((1 - G.scale) / 0.33, 0, 1);
  G.steps = Math.round(lerp(Q.steps, 12, e));
  G.lod = lerp(Q.lod, 1.7, e);
  Q.good = 0;
  fps = 18;
  resize();
}
function finer(dt) {
  // true while it is past full size, or has just gone there
  if (G.scale < 1 || G.most < 1.05) return false;
  const past = G.scale > 1;
  if (++Q.n <= 15) return past;
  /* changing size is itself a late frame or two */ const late = dt > 0.021;
  Q.late += late;
  Q.calm += dt;
  if (past && Q.late >= 6 && Q.late > (Q.n - 15) * 0.05) {
    G.scale = Math.max(1, G.scale / 1.2);
    if (G.scale < 1.05) G.scale = 1;
    Q.more = Math.max(45, Q.more * 3);
    Q.n = Q.late = Q.calm = Q.t = Q.good = 0;
    fps = 18;
    resize();
    return true;
  }
  if (Q.calm > Q.more) {
    const ok = Q.late < (Q.n - 15) * 0.02;
    Q.n = 15;
    Q.late = Q.calm = 0;
    if (ok && G.scale < G.most) {
      G.scale *= 1.2;
      if (G.scale > G.most * 0.92) G.scale = G.most;
      Q.n = 0;
      resize();
      return true;
    }
  }
  return past;
}
let last = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (G.manual || document.hidden) {
    last = t;
    return;
  }
  const raw = t - last;
  if (G.state === 'pause' && raw < 45) return;
  /* only the clouds move behind the pause screen */ last = t;
  const dt = Math.min(0.05, raw / 1000);
  G.raw = raw / 1000;
  clock(raw);
  tune(Math.min(0.25, raw / 1000));
  frame(dt);
}
Object.assign(G, {
  THREE,
  readInput,
  camera,
  centre,
  look: (x, y) => {
    if (x !== undefined) {
      lookX = x;
      lookY = y;
    }
    return { x: lookX, y: lookY };
  },
  lamp: () => terr.uniforms.uLamp.value.w,
  tune,
  pace: Q,
  clock,
  weather,
  lights,
  tiles: () => live,
  windStep,
  shotCam,
  shot: () => shot,
  draw,
  sim: dt => {
    U.uTime.value += dt;
    radio.tick(dt);
    if (G.state === 'play') {
      const d = pace(dt);
      game(d);
      if (G.state === 'play') camera(d);
    }
    weather(dt);
  },
  frame,
  settle,
  sunStep,
  begin,
  setCam,
  map,
  scout,
  menu,
  skier: null,
  cam3: cam,
  U,
  PLACES,
  K,
  inp,
  height,
  along,
  progress,
  T,
  resize,
  chunks,
  live: () => live,
  finish,
  clockFor,
  camSnap: () => {
    camInit = true;
  },
});

// ---- boot --------------------------------------------------------------------------------
(async () => {
  let got = 0;
  const total = 7.35e6;
  const rl = Promise.all([radio.load(), snd.load()]);
  const maps = await loadGround(n => {
    got += n;
    $('bar').style.width = Math.min(100, (got / total) * 100) + '%';
    $('msg').textContent = `Loading the mountain, ${(got / 1e6).toFixed(1)} MB`;
  });
  await rl;
  if (radio.failed) {
    const e = document.createElement('p');
    e.className = 'small';
    e.textContent = 'The radio voices could not load in this browser. Captions still work.';
    $('gsay').after(e);
  }
  T.top = height(1950, 800, 1);
  $('msg').textContent = 'Raising the terrain';
  await new Promise(r => setTimeout(r, 30));
  for (const p of PLACES) p.d = progress(p.x, p.z).d;
  shotList();
  if (!south) for (const p of SOUTH) p.d = progress(p.x, p.z, T.routes[0]).d;
  makeIndex();
  const shd = n => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RedFormat });
  shN = shd(2048);
  shF = shd(1024);
  hF = tex(T.far, 1536, 1536, THREE.RedFormat, THREE.FloatType, false);
  hF.minFilter = hF.magFilter = THREE.NearestFilter;
  const mk = (v, f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: u, ...o }),
    val = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
  shMat = mk(S.QUAD_V, S.SHADOW_F, val({ tH: null, uSun: new V3(), uN: 0, uSize: 0, uRes: 0, uReach: 0 }), {
    depthTest: false,
    depthWrite: false,
  });
  terr = mk(S.TERR_V, S.TERR_F, {
    ...U,
    uZen: UL.uZen,
    uHz: UL.uHz,
    ...val({
      uLamp: new THREE.Vector4(),
      uLampD: new V3(0, 0, -1),
      tNM: tex(T.nm, 2048, 2048),
      tFM: tex(T.fm, 1536, 1536),
      tNC: tex(T.nc, 512, 512),
      tNN: null,
      tFN: null,
      tSh: shN.texture,
      tShF: shF.texture,
      tD: null,
      tIce: null,
      tP0: null,
      tP1: null,
      uP: [0, 1].map(i => {
        const l = T.low[i];
        return l ? new THREE.Vector4(l.x - l.step / 2, l.z - l.step / 2, l.w * l.step, l.h * l.step) : new THREE.Vector4(1e6, 1e6, 1, 1);
      }),
      uCap: Array.from({ length: 6 }, () => new THREE.Vector4()),
      uCloudSh: 0.4,
      uDrift: new THREE.Vector4(),
    }),
  });
  terrT = mk(S.TILE_V, S.TERR_F, terr.uniforms);
  groundInit();
  ridgeStep = ridgeInit(scene, terr);
  plumes(mk);
  wispInit(mk);
  sky = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    mk(S.SKY_V, S.SKY_F, U, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  scene.add(sky);
  clouds = mk(
    S.QUAD_V,
    S.CLOUD_F,
    {
      ...U,
      uAmb: UL.uAmb,
      ...val({
        tDepth: null,
        tHist: null,
        tDist: null,
        tN: null,
        uInv: new THREE.Matrix4(),
        uPrev: new THREE.Matrix4(),
        uCam: new V3(),
        uSeaIn: 4500,
        uSeaOut: 6350,
        uBank: 0,
        uBankY: 7000,
        uDark: 0,
        uFrame: 0,
        uKeep: 0,
        uHalf: 0,
        uSteps: 20,
      }),
    },
    { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false },
  );
  glowM = mk(S.QUAD_V, S.GLOW_F, val({ tC: null, tCl: null, uPx: new THREE.Vector2(), uExp: 1 }), {
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  softM = mk(S.QUAD_V, S.SOFT_F, val({ tG: null, uGPx: new THREE.Vector2() }), { depthTest: false, depthWrite: false, toneMapped: false });
  mistM = mk(
    S.QUAD_V,
    S.MIST_F,
    val({ tCl: null, tDepth: null, tDist: null, uEye: new THREE.Vector4(), uPx: new THREE.Vector2(), uCell: 2.5 }),
    { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false },
  );
  final = mk(
    S.FINAL_V,
    S.FINAL_F,
    val({
      tMist: null,
      tEdge: null,
      tG: null,
      tDepth: null,
      tDist: null,
      uEye: new THREE.Vector4(),
      uPop: 1,
      tC: null,
      tCl: null,
      uPx: new THREE.Vector2(),
      uSunS: new V3(),
      uExp: 0.8,
      uFade: 1,
      uVig: 0.4,
      uFrost: 0,
      uTime: 0,
    }),
    { depthTest: false, depthWrite: false, toneMapped: false },
  );
  sunL = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(sunL, sunL.target, hemi);
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  sunL.castShadow = true;
  {
    const n = matchMedia('(pointer:coarse)').matches ? 512 : 1024;
    sunL.shadow.mapSize.set(n, n);
  }
  Object.assign(sunL.shadow.camera, { left: -1.5, right: 1.5, top: 1.7, bottom: -1.3, near: 50, far: 70 });
  sunL.shadow.bias = -0.004;
  sunL.shadow.normalBias = 0.012;
  sunL.shadow.radius = 2.5; // the skier's shadow on himself
  skier = G.skier = new Skier(scene);
  rocks = skier.rocks = new Boulders(scene);
  skier.place(1948.4, 800.8, 2.9);
  particles();
  trackInit();
  ribbonInit();
  props();
  {
    const m = await maps.made,
      u = terr.uniforms;
    T.detail = m.detail;
    const l1 = T.low[1] || T.low[0];
    hN = tex(m.shade, 2048, 2048, THREE.RedFormat, THREE.FloatType, false);
    hN.minFilter = hN.magFilter = THREE.NearestFilter;
    shMat.uniforms.tH.value = hN;
    u.tNN.value = tex(m.nn, 2048, 2048, THREE.RGFormat);
    u.tFN.value = tex(m.fn, 1536, 1536, THREE.RGFormat);
    u.tD.value = tex(m.detail, 512, 512, undefined, undefined, true, true);
    u.tIce.value = tex(m.ice, 1024, 1024, undefined, undefined, true, true);
    u.tP0.value = tex(m.p0, T.low[0].w, T.low[0].h);
    u.tP1.value = m.p1 ? tex(m.p1, l1.w, l1.h) : u.tP0.value;
    const t = new THREE.Data3DTexture(m.noise, 48, 48, 48);
    t.format = THREE.RedFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    clouds.uniforms.tN.value = t;
  }
  resize();
  addEventListener('resize', resize);
  snd.onBreath = () => {
    G.fog = 1;
  };
  $('blurb').textContent = DAY.blurb;
  $('whose').textContent = DAY.line;
  $('end').textContent = DAY.done;
  $('which').innerHTML = DESCENTS.map(
    d =>
      `<label for="d-${d.k}"><input type="radio" name="which" id="d-${d.k}"${d === DAY ? ' checked' : ''}><span><b>${d.route}</b><i>${d.short}</i></span></label>`,
  ).join('');
  for (const d of DESCENTS)
    $('d-' + d.k).onchange = () => {
      $('load').classList.remove('gone');
      $('msg').textContent = 'Going round to the ' + d.route.toLowerCase();
      try {
        history.replaceState(null, '', '#' + d.k);
      } catch {
        location.hash = d.k;
      }
      location.reload();
    }; // each day has its own snow, light and ground, so the mountain is made again
  $('day').textContent = `${DAY.line}, ${dateText(DAY.date)}.`;
  $('basis').textContent = DAY.basis + '.';
  $('picks').innerHTML = PLACES.filter(p => START[p.k])
    .map(
      (p, i) =>
        `<button type="button" id="go-${p.k}" data-k="${p.k}"${i ? '' : ' class="main"'}><b>${i ? p.n.split(',')[0] : 'Ski from the summit'}</b><i>${p.alt.toLocaleString('en-GB')} m<span class="grade ${p.grade}">${GRADES[p.grade]}</span></i></button>`,
    )
    .join('');
  $('picks').onclick = e => {
    const b = e.target.closest('button');
    if (b && !G.busy) {
      b.blur();
      begin(b.dataset.k);
    }
  };
  const click = (i, f) =>
    ($(i).onclick = e => {
      e.currentTarget.blur();
      f();
    });
  click('bcam', () => setCam((G.cam + 1) % 3));
  click('bmap', () => map(G.state !== 'map'));
  click('bscout', scout);
  click('bpause', () => pause(true));
  click('resume', () => {
    pause(false);
    guard();
  });
  click('tomenu', menu);
  click('again', menu);
  click('mapback', () => map(false));
  click('zin', () => (zoomTo -= 0.55));
  click('zout', () => (zoomTo += 0.55));
  click('unstick', () => {
    pause(false);
    recover();
  });
  const sb = $('bstop');
  sb.onpointerdown = () => (G.stopBtn = true);
  sb.onpointerup = sb.onpointerleave = sb.onpointercancel = () => (G.stopBtn = false);
  // full screen, where the browser allows it (not on iPhones, nor inside a page that blocks it); opened from the home screen it already fills the screen
  if (document.fullscreenEnabled && !matchMedia('(display-mode: fullscreen)').matches) {
    const f = document.querySelectorAll('.fs'),
      name = () => f.forEach(b => (b.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'));
    f.forEach(b => {
      b.hidden = false;
      b.onclick = () => {
        b.blur();
        (document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen({ navigationUI: 'hide' })
        ).catch(() => toast('This browser would not go full screen'));
      };
    });
    document.addEventListener('fullscreenchange', name);
  }
  {
    const c = document.createElement('p');
    c.className = 'cred';
    c.textContent = $('credit').textContent;
    $('menu').append(c);
  }
  const help = () => {
    G.talk = $('g1').checked;
    G.show = $('g2').checked;
    if (G.state === 'pause') radio.on = G.talk;
    $('gsay').textContent =
      G.talk && G.show
        ? 'Your crew talk you down, and the way is drawn on the snow.'
        : G.talk
          ? 'Your crew watch from drones and talk you down. Listen, picture it, ski it.'
          : G.show
            ? 'The way is drawn on the snow. Look around and enjoy it.'
            : 'The hard way, for when you know the route. No voice, no markers, no drone, and no line on the map.';
    hud();
  };
  $('g1').onchange = $('g2').onchange = help;
  help();
  click('bradio', () => radio.again(skier));
  $('music').oninput = e => {
    snd.setMusic(+e.target.value);
    if (G.state === 'pause') snd.taste(() => G.state === 'pause');
  };
  if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
  tiltShow();
  $('look').onchange = e => {
    tilt.on = e.target.checked;
    tilt.zero();
    tiltAsk();
  };
  for (const e of ['pointerup', 'touchend', 'keydown'])
    addEventListener(e, () => G.state !== 'pause' && snd.touched(), { capture: true, passive: true });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    if (snd.on && G.state !== 'pause') snd.moved = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.state === 'play') pause(true);
  });
  R.setRenderTarget(rt);
  R.compile(scene, cam);
  ridgeStep.warm(() => R.render(scene, cam));
  R.setRenderTarget(null);
  menu();
  overview(0.016);
  settle(60);
  $('load').classList.add('gone');
  G.ready = true;
  requestAnimationFrame(t => {
    last = t;
    loop(t);
  });
})().catch(e => {
  console.error(e);
  $('msg').textContent = 'The mountain did not load: ' + e.message + '. Reload to try again.';
});
