// The ground as it is drawn: a quadtree of tiles of 32 by 32 squares, 1 m squares by the skier and larger ones further off.
import * as THREE from 'three';
import { clamp } from './math.js';
import { R, GL, scene, cam, V3, mk, val, tex } from './render.js';
import { T, height, sinkAt, out, ridgeRock, ownAt, hollowAt, FAR, NEAR } from './core.js';
import { G } from './state.js';
import { FAR_HALF } from './map.js';
import { TERR_V, TERR_F, TILE_V } from './shaders.js';
import { U, UL, shadows } from './light.js';

export const N = 32,
  M = N + 3,
  chunks = new Map(),
  queue = [];
export let frameNo = 0,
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
// Each square is two triangles, cut from corner to corner. Always cut the same way, an edge that runs the other way comes out as a row of teeth: so where there are crevasses each square is cut along its flatter diagonal
const cut = new Uint16Array((M - 1) * (M - 1) * 6);
function along() {
  let n = 0;
  for (let j = 0; j < M - 1; j++)
    for (let i = 0; i < M - 1; i++) {
      const k = j * M + i,
        y = q => tY[q * 2],
        flip = Math.abs(y(k) - y(k + M + 1)) < Math.abs(y(k + 1) - y(k + M));
      for (const q of flip ? [0, M, M + 1, 0, M + 1, 1] : [0, M, 1, 1, M, M + 1]) cut[n++] = k + q;
    }
  return cut;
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
  let { lo, hi, ex } = job,
    open = false;
  const deep = T.ridge && c.x < T.ridge.x + T.ridge.w && c.x + c.s > T.ridge.x; // the ground under the measured surfaces is drawn lower
  for (; job.j < M; job.j++) {
    if (job.j % 4 === 0 && performance.now() > stop) {
      Object.assign(job, { lo, hi, ex });
      return false;
    }
    for (let j = job.j, i = 0, k = j * M; i < M; i++, k++) {
      let h = height(c.x + (i - 1) * q, c.z + (j - 1) * q, q);
      if (deep) h -= sinkAt(c.x + (i - 1) * q, c.z + (j - 1) * q) * (2.3 + q * 0.2);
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
  for (let k = 0; k < M * M && !open; k++) open = cb[k] > 0;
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
  c.i = open ? GL.createBuffer() : null;
  GL.bindBuffer(GL.ELEMENT_ARRAY_BUFFER, c.i ?? tb.ix);
  if (open) GL.bufferData(GL.ELEMENT_ARRAY_BUFFER, along(), GL.STATIC_DRAW);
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
  if (c.i) GL.deleteBuffer(c.i);
  c.m = null;
}
// three.js sets the ground's shader up as for anything else and draws one empty triangle; then the tiles that are in view follow, nearest first
const fru = new THREE.Frustum();
const frM = new THREE.Matrix4();
let ground;
function groundInit(mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  ground = new THREE.Mesh(g, mat);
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
    c = { x, z, s, k, y: 5500, hy: 2500 }; // y and hy: a guess at its heights, until it is built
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
export function terrain(budget, calm) {
  // calm: while skiing, choosing the tiles afresh every third frame is plenty; the building goes on in between
  frameNo++;
  if (!calm || frameNo % 3 === 0 || walked.distanceToSquared(cam.position) > 4) {
    walked.copy(cam.position);
    live = [];
    queue.length = 0;
    const s = FAR.size / 3;
    roots ??= Array.from({ length: 9 }, (_, i) => chunk(-FAR_HALF + (i % 3) * s, -FAR_HALF + ((i / 3) | 0) * s, s));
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
      if (c.s < FAR.size / 3 && frameNo - c.f > 600) {
        c.gone = 1;
        drop(c);
        chunks.delete(k);
      }
  return queue.reduce((n, q) => n + (q[0] < 999), n - ahead);
}
export function settle(max = 60) {
  for (let i = 0; i < max; i++) if (terrain(500) <= 0) break;
}

// the look of the ground, for the tiles and for the ridge
export let terr;
export function groundLook() {
  terr = mk(TERR_V, TERR_F, {
    ...U,
    uZen: UL.uZen,
    uHz: UL.uHz,
    ...val({
      uLamp: new THREE.Vector4(),
      uLampD: new V3(0, 0, -1),
      tNM: tex(T.nm, NEAR.n, NEAR.n),
      tFM: tex(T.fm, FAR.n, FAR.n),
      tNC: tex(T.nc, 512, 512),
      tNN: null,
      tFN: null,
      tSh: shadows.near,
      tShF: shadows.far,
      tD: null,
      tIce: null,
      tFI: null,
      tP0: null,
      tP1: null,
      uP: [0, 1].map(i => {
        const l = T.low[i];
        return l ? new THREE.Vector4(l.x - l.step / 2, l.z - l.step / 2, l.w * l.step, l.h * l.step) : new THREE.Vector4(1e6, 1e6, 1, 1);
      }),
      uCap: Array.from({ length: 6 }, () => new THREE.Vector4()),
      uCloudSh: 0.4,
      uDrift: new THREE.Vector4(),
      tBu: null,
      uBu: new THREE.Vector4(0, 0, 1, 1),
    }),
  });
  makeIndex();
  groundInit(mk(TILE_V, TERR_F, terr.uniforms));
}
// the maps from the second thread
export function groundMaps(m) {
  const u = terr.uniforms,
    patch = i => (m['p' + i] ? tex(m['p' + i], T.low[i].w, T.low[i].h) : null);
  u.tNN.value = tex(m.nn, NEAR.n, NEAR.n, THREE.RGFormat);
  u.tFN.value = tex(m.fn, FAR.n, FAR.n, THREE.RGFormat);
  u.tD.value = tex(m.detail, 512, 512, undefined, undefined, true, true);
  u.tIce.value = tex(m.ice, 1024, 1024, undefined, undefined, true, true);
  u.tFI.value = m.farIce ? tex(m.farIce, NEAR.n, NEAR.n, THREE.RedFormat) : tex(new Uint8Array(4), 1, 1);
  u.tP0.value = patch(0) ?? tex(new Uint8Array(4), 1, 1); // with no patches nothing ever looks here, but the shader wants a picture
  u.tP1.value = patch(1) ?? u.tP0.value;
}
