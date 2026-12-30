// The overhanging snow along the summit ridge, as something to stand on. The ground is a height map, which has one height for each place, so it cannot hang over anything:
// this says where the drawn snow is, out to its edge. Too far out it cracks, breaks off and goes down the east face, with him on it.
import * as THREE from 'three';
import { height, vn } from './core.js';
import { clamp } from './math.js';
import { dice, range } from './chance.js';
const V3 = THREE.Vector3,
  luck = dice('cornice'),
  rnd = range(luck),
  REACH = 9,
  CELL = 4,
  N = 220;

export class Cornice {
  // L: points along the edge, every .8 m; dir: which way is out; P: the drawn points, w to a row, of which the ones from `first` on hang in the air
  constructor(L, dir, P, w, first, g, scene, mat) {
    Object.assign(this, { L, dir, P, w, first, g, scene, mat });
    const n = (this.n = L.length);
    this.off = new Uint8Array(n);
    this.A = new Float32Array(n * w);
    this.reach = new Float32Array(n);
    this.cells = new Map();
    this.puffs = [];
    this.fx = [];
    this.blocks = [];
    this.strain = 0;
    this.cracked = false;
    this.broke = false;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < w; k++) {
        const q = (i * w + k) * 3,
          a = (this.A[i * w + k] = (P[q] - L[i][0]) * dir[i][0] + (P[q + 2] - L[i][2]) * dir[i][1]);
        this.reach[i] = Math.max(this.reach[i], a);
      }
      for (let a = -REACH; a <= REACH; a += CELL)
        for (let b = -REACH; b <= REACH; b += CELL) {
          const k = this.key(L[i][0] + a, L[i][2] + b);
          let c = this.cells.get(k);
          if (!c) this.cells.set(k, (c = []));
          if (c[c.length - 1] !== i) c.push(i);
        }
    }
    this.P0 = P.slice();
    this.N0 = g.attributes.normal.array.slice();
    this.R0 = g.attributes.rk.array.slice();
    // the lumps it breaks into: boxes with their corners knocked about, all in one shape that is written anew each frame
    this.forms = Array.from({ length: 5 }, (_, f) => {
      const c = Array.from({ length: 8 }, (_, i) => {
          const j = q => 0.62 + 0.75 * vn(i * 3.7 + f * 11.3, q * 5.1 + 2);
          return new V3((i & 1 ? 1 : -1) * j(1) * 1.15, (i & 2 ? 1 : -1) * j(2) * 0.7, (i & 4 ? 1 : -1) * j(3));
        }),
        o = [];
      for (const [a, b, d, e] of [
        [0, 1, 3, 2],
        [4, 6, 7, 5],
        [0, 4, 5, 1],
        [2, 3, 7, 6],
        [0, 2, 6, 4],
        [1, 5, 7, 3],
      ])
        for (const t of [
          [a, d, b],
          [a, e, d],
        ]) {
          const [x, y, z] = t.map(q => c[q]),
            m = y.clone().sub(x).cross(z.clone().sub(x)).normalize();
          if (m.dot(x) < 0) m.negate();
          for (const p of [x, y, z]) o.push(p.x, p.y, p.z, m.x, m.y, m.z);
        }
      return o;
    });
    const lg = new THREE.BufferGeometry(),
      rk = new Float32Array(N * 108);
    for (let i = 0; i < rk.length; i += 3) {
      rk[i] = 1;
      rk[i + 2] = 0.12;
    }
    for (const k of ['position', 'normal']) lg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 108), 3));
    lg.setAttribute('carve', new THREE.BufferAttribute(new Float32Array(N * 36), 1));
    lg.setAttribute('rk', new THREE.BufferAttribute(rk, 3));
    this.lumps = new THREE.Mesh(lg, mat);
    this.lumps.visible = this.lumps.frustumCulled = false;
    this.lumps.matrixAutoUpdate = false;
    scene.add(this.lumps);
    this.bits = [];
  }
  key(x, z) {
    return Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  }
  // the nearest stretch of edge: i its row, t how far to the next, a how far out over the drop (below 0: still on the ridge)
  near(x, z) {
    const c = this.cells.get(this.key(x, z));
    if (!c) return null;
    let best = REACH * REACH,
      i = -1,
      t = 0,
      past = 0;
    for (const k of c) {
      if (k > this.n - 2) continue;
      const p = this.L[k],
        q = this.L[k + 1],
        dx = q[0] - p[0],
        dz = q[2] - p[2],
        r = ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz),
        u = clamp(r, 0, 1),
        e = x - p[0] - u * dx,
        f = z - p[2] - u * dz,
        d = e * e + f * f;
      if (d < best) {
        best = d;
        i = k;
        t = u;
        past = (k === 0 && r < 0) || (k === this.n - 2 && r > 1);
      }
    }
    if (i < 0) return null;
    const p = this.L[i],
      q = this.L[i + 1],
      nx = this.dir[i][0] * (1 - t) + this.dir[i + 1][0] * t,
      nz = this.dir[i][1] * (1 - t) + this.dir[i + 1][1] * t;
    return {
      i,
      t,
      past,
      a: (x - p[0] - t * (q[0] - p[0])) * nx + (z - p[2] - t * (q[2] - p[2])) * nz,
      reach: this.reach[i] * (1 - t) + this.reach[i + 1] * t,
    };
  }
  // the top and the underside of the drawn snow at a place, or null where there is none
  at(x, z) {
    const h = this.near(x, z);
    if (
      !h ||
      h.past /* beyond its end there is no snow to stand on */ ||
      h.a > h.reach ||
      h.a < -3 ||
      (h.a > 0.1 && (this.off[h.i] || this.off[h.i + 1]))
    )
      return null;
    const { A, P, w } = this,
      a = h.i * w,
      b = a + w,
      t = h.t;
    let top = -1e9,
      under = 1e9,
      a0 = 0,
      y0 = 0;
    for (let k = 0; k < w; k++) {
      const a1 = A[a + k] * (1 - t) + A[b + k] * t,
        y1 = P[(a + k) * 3 + 1] * (1 - t) + P[(b + k) * 3 + 1] * t;
      if (k && (h.a - a0) * (h.a - a1) <= 0) {
        const y = y0 + (y1 - y0) * (a1 === a0 ? 0 : (h.a - a0) / (a1 - a0));
        if (y > top) top = y;
        if (y < under) under = y;
      }
      a0 = a1;
      y0 = y1;
    }
    if (top < 0) return null;
    h.top = top;
    h.under = h.a > 0.3 && under < top - 0.1 ? under : -1e9;
    return h;
  }
  // he stands on it: f is how far out, 0 at the root and 1 at the edge. Every stretch has its own strength
  load(dt, row, f, hit = 0) {
    const weak = vn((row * 0.8) / 7, 13.5),
      rate = this.reach[row] < 0.55 ? 0 : f * 1.7 - 0.2 - weak * 0.9;
    this.strain = clamp(this.strain + (rate > 0 ? rate * 1.1 : -0.4) * dt + (rate > -0.3 ? hit * 0.05 : 0), 0, 2);
    if (this.strain > 1) {
      this.strain = 0;
      this.cracked = false;
      this.snap(row);
      return 'broke';
    }
    if (this.strain > 0.4 && !this.cracked) {
      this.cracked = true;
      return 'cracked';
    }
    if (this.strain < 0.1) this.cracked = false;
    return '';
  }
  ease(dt) {
    this.strain = Math.max(0, this.strain - dt * 0.4);
    if (this.strain < 0.1) this.cracked = false;
  }
  snap(row) {
    // a stretch of it comes off as blocks, leaving a fresh face
    let i0 = row,
      i1 = row + 1;
    const a = row - Math.round(rnd(3, 6)),
      b = row + 1 + Math.round(rnd(3, 6)),
      ok = i => i >= 0 && i < this.n && this.reach[i] > 0.3 && !this.off[i];
    while (i0 > a && ok(i0 - 1)) i0--;
    while (i1 < b && ok(i1 + 1)) i1++;
    const { P, w, first, L, dir } = this,
      rk = this.g.attributes.rk.array;
    for (let i = i0; i < i1;) {
      let j = Math.min(i1, i + 1 + Math.floor(rnd(1, 3.2)));
      if (i1 - j === 1) j = i1;
      this.block(i, j, (i + j) / 2 - row);
      i = j;
    }
    for (let i = i0; i <= i1; i++) {
      this.off[i] = 1;
      const top = P[(i * w + first - 1) * 3 + 1],
        low = P[(i * w + w - 1) * 3 + 1];
      for (let k = first; k < w - 1; k++) {
        const q = (i * w + k) * 3,
          u = (k - first) / (w - 1 - first),
          o = 0.06 + 0.22 * vn(i * 0.9 + 3, k * 0.8);
        P[q] = L[i][0] + dir[i][0] * o;
        P[q + 1] = top + (low - top) * u;
        P[q + 2] = L[i][2] + dir[i][1] * o;
        rk[q + 2] = 0.15;
      }
      rk[(i * w + w - 1) * 3 + 2] = 0.3;
    }
    this.broke = this.gone = true;
    this.fresh();
  }
  fresh() {
    const a = this.g.attributes;
    if (this.broke) {
      const I = this.g.index,
        all = [];
      for (let j = 0; j < this.n - 1; j++)
        for (let i = 0; i < this.w - 1; i++) {
          const q = j * this.w + i;
          all.push(q, q + this.w, q + 1, q + 1, q + this.w, q + this.w + 1);
        }
      this.g.setIndex(all);
      this.g.computeVertexNormals();
      this.g.setIndex(I);
    }
    a.position.needsUpdate = a.normal.needsUpdate = a.rk.needsUpdate = true;
  }
  block(i0, i1, side) {
    const { P, w, first, L, dir } = this,
      rows = [];
    for (let i = i0; i <= i1; i++) {
      const r = [],
        q = (i * w + first - 1) * 3,
        last = (i * w + first + 8) * 3;
      r.push(new V3(L[i][0] + dir[i][0] * 0.1, P[q + 1], L[i][2] + dir[i][1] * 0.1));
      for (let k = first; k < first + 9; k++) r.push(new V3().fromArray(P, (i * w + k) * 3));
      r.push(new V3(L[i][0] + dir[i][0] * 0.1, P[last + 1] - 0.1, L[i][2] + dir[i][1] * 0.1));
      rows.push(r);
    }
    const c = new V3();
    let n = 0;
    for (const r of rows)
      for (const p of r) {
        c.add(p);
        n++;
      }
    c.divideScalar(n);
    const tri = [],
      m = rows[0].length,
      put = (...v) => tri.push(...v);
    for (let j = 0; j < rows.length - 1; j++)
      for (let k = 0; k < m; k++) {
        const a = rows[j][k],
          b = rows[j][(k + 1) % m],
          d = rows[j + 1][k],
          e = rows[j + 1][(k + 1) % m];
        put(a, d, b, b, d, e);
      }
    for (const r of [rows[0], rows[rows.length - 1]]) {
      const mid = r.reduce((s, p) => s.add(p), new V3()).divideScalar(m);
      for (let k = 0; k < m; k++) r === rows[0] ? put(mid, r[k], r[(k + 1) % m]) : put(mid, r[(k + 1) % m], r[k]);
    }
    const pos = new Float32Array(tri.length * 3);
    tri.forEach((p, i) =>
      p
        .clone()
        .sub(c)
        .toArray(pos, i * 3),
    );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeVertexNormals();
    const nor = g.attributes.normal.array.slice(),
      rk = new Float32Array(pos.length);
    for (let i = 0; i < rk.length; i += 3) rk[i] = 1;
    g.setAttribute('carve', new THREE.BufferAttribute(new Float32Array(tri.length), 1));
    g.setAttribute('rk', new THREE.BufferAttribute(rk, 3));
    g.attributes.position = new THREE.BufferAttribute(new Float32Array(pos), 3);
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const d = dir[i0],
      size = Math.cbrt((i1 - i0) * 0.8 * this.reach[i0] * 1.2);
    this.blocks.push({
      mesh,
      pos,
      nor,
      p: c,
      q: new THREE.Quaternion(),
      v: new V3(d[0] * rnd(0.2, 0.7), -rnd(0, 0.5), d[1] * rnd(0.2, 0.7)),
      ax: new V3(-d[1], rnd(-0.25, 0.25), d[0]).normalize().multiplyScalar(-rnd(0.5, 1.3)),
      size,
      wait: Math.abs(side) * rnd(0.02, 0.05),
    });
    this.lay(this.blocks[this.blocks.length - 1]);
    this.puffs.push({ p: rows[0][0].clone().lerp(rows[rows.length - 1][0], 0.5), v: new V3(d[0], 0.6, d[1]), n: 14, wide: 1.2 });
  }
  lay(b) {
    const { mesh, pos, nor, p, q } = b,
      A = mesh.geometry.attributes,
      v = new V3();
    for (let i = 0; i < pos.length; i += 3) {
      v.fromArray(pos, i).applyQuaternion(q).add(p).toArray(A.position.array, i);
      v.fromArray(nor, i).applyQuaternion(q).toArray(A.normal.array, i);
    }
    A.position.needsUpdate = A.normal.needsUpdate = true;
  } // kept in world places, as the snow's shading goes by those
  step(dt) {
    if (!this.blocks.length && !this.bits.length) return;
    const G = 9.81;
    this.blocks = this.blocks.filter(b => {
      if ((b.wait -= dt) > 0) return true;
      b.v.y -= G * dt;
      b.p.addScaledVector(b.v, dt);
      const l = b.ax.length();
      b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(b.ax.clone().divideScalar(l), l * dt));
      const y = height(b.p.x, b.p.z, 1);
      if (b.p.y > y + b.size * 0.45) {
        this.lay(b);
        return true;
      }
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      this.puffs.push({ p: b.p.clone(), v: b.v.clone().multiplyScalar(0.25), n: 34, wide: b.size });
      this.fx.push(['thud', clamp(b.size * 0.4, 0.2, 0.9)]);
      for (let i = 0; i < 14 + b.size * 9; i++)
        this.bits.push({
          p: b.p.clone().add(new V3(rnd(-1, 1), rnd(-0.2, 0.8), rnd(-1, 1)).multiplyScalar(b.size * 0.5)),
          v: b.v
            .clone()
            .multiplyScalar(rnd(0.35, 0.8))
            .add(new V3(rnd(-2, 2), rnd(0, 3), rnd(-2, 2))),
          r: rnd(0.06, 0.15) + b.size * 0.17 * luck() ** 3,
          f: Math.floor(luck() * 5),
          a: new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(),
          h: 0,
          t: rnd(3.5, 6),
        });
      return false;
    });
    if (this.bits.length > N) this.bits.splice(0, this.bits.length - N);
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s = new V3(),
      A = this.lumps.geometry.attributes,
      Q = A.position.array,
      M = A.normal.array;
    this.bits = this.bits.filter(b => (b.t -= dt) > 0);
    this.bits.forEach((b, i) => {
      b.v.y -= G * dt;
      b.p.addScaledVector(b.v, dt);
      const y = height(b.p.x, b.p.z, 1) + b.r * 0.5;
      if (b.p.y < y) {
        const v = b.v.length();
        b.p.y = y;
        const e = 1,
          nx = height(b.p.x - e, b.p.z, 1) - height(b.p.x + e, b.p.z, 1),
          nz = height(b.p.x, b.p.z - e, 1) - height(b.p.x, b.p.z + e, 1),
          n = s.set(nx, 2 * e, nz).normalize(),
          k = -b.v.dot(n);
        if (k > 0) b.v.addScaledVector(n, k * (k > 2 ? 1.3 : 1));
        b.v.multiplyScalar(Math.max(0, 1 - (0.62 * G * dt * n.y) / (v + 0.01)));
      }
      b.h += (b.v.length() / (b.r + 0.2)) * dt;
      const e = m.makeRotationFromQuaternion(q.setFromAxisAngle(b.a, b.h)).elements,
        r = b.r * Math.min(1, b.t),
        f = this.forms[b.f];
      for (let j = 0, o = i * 108; j < f.length; j += 6, o += 3)
        for (let c = 0; c < 3; c++) {
          Q[o + c] = b.p.getComponent(c) + r * (e[c] * f[j] + e[c + 4] * f[j + 1] + e[c + 8] * f[j + 2]);
          M[o + c] = e[c] * f[j + 3] + e[c + 4] * f[j + 4] + e[c + 8] * f[j + 5];
        }
    });
    const n = this.bits.length;
    this.lumps.visible = n > 0;
    if (!n) return;
    this.lumps.geometry.setDrawRange(0, n * 36);
    for (const a of [A.position, A.normal]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 108);
      a.needsUpdate = true;
    }
  }
  reset() {
    // a new run: the snow has built up again
    for (const b of this.blocks) {
      this.scene.remove(b.mesh);
      b.mesh.geometry.dispose();
    }
    this.blocks = [];
    this.bits = [];
    this.lumps.visible = false;
    this.strain = 0;
    this.cracked = false;
    this.puffs.length = this.fx.length = 0;
    if (!this.broke) return;
    this.broke = false;
    this.off.fill(0);
    this.P.set(this.P0);
    this.g.attributes.normal.array.set(this.N0);
    this.g.attributes.rk.array.set(this.R0);
    this.fresh();
  }
}
