// The summit ridge in detail: snow curling out over the east side (cornices), and the trodden trench. Shapes measured from drone film; see tools/ridge.py.
import * as THREE from 'three';
import { T, height, ridgeRock, hollowAt, vn, ss } from './core.js';
import { Cornice } from './cornice.js';

const OUT = [
  [-3, 0],
  [-2.1, 0.01],
  [-1.3, 0.02],
  [-0.7, 0.03],
  [-0.2, 0.03],
]; // the part that lies on the snow; the rest hangs in the air
// how far out (in overhangs) and how far down (in thicknesses) each point of the curl sits
const CURL = [
  [0.4, 0.04],
  [0.7, -0.05],
  [0.9, -0.2],
  [1, -0.4],
  [0.98, -0.58],
  [0.84, -0.74],
  [0.62, -0.9],
  [0.38, -0.98],
  [0.12, -1.15],
  [-0.1, -1.7],
  [-0.45, -2.5],
];
const mesh = (P, w, h, mat, hollow, rock, flip, on) => {
  const g = new THREE.BufferGeometry(),
    n = w * h,
    rk = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    rk[i * 3] = 1;
    rk[i * 3 + 1] = rock ? rock(i) : 0;
    rk[i * 3 + 2] = hollow ? hollow(i) : 0;
  }
  const quads = (st, i0, i1, j0, j1) => {
    const I = [];
    for (let j = j0; j < j1; j += st)
      for (let i = i0; i < i1; i += st) {
        const a = j * w + i,
          u = Math.min(st, w - 1 - i),
          v = Math.min(st, h - 1 - j) * w;
        if (on && !(on[a] && on[a + u] && on[a + v] && on[a + u + v])) continue;
        if (flip) I.push(a, a + u, a + v, a + u, a + u + v, a + v);
        else I.push(a, a + v, a + u, a + u, a + v, a + u + v);
      }
    return I;
  };
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('carve', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('rk', new THREE.BufferAttribute(rk, 3));
  g.setIndex(quads(1, 0, w - 1, 0, h - 1));
  g.computeVertexNormals();
  return {
    g,
    cut: (cell, tw, th, name, scene, mat) => {
      for (let j = 0; j < h - 1; j += th)
        for (let i = 0; i < w - 1; i += tw)
          piece(
            g,
            [1, 2, 4, 8, 16].map(st => [quads(st, i, Math.min(w - 1, i + tw), j, Math.min(h - 1, j + th)), cell * st]),
            name,
            scene,
            mat,
          );
    },
  };
};
// Each surface is drawn in pieces, so what is out of sight is left out, and every second, fourth... point is enough once the steps between them are finer than the screen can show
const PIECES = [];
function piece(g, L, name, scene, mat) {
  if (!L[0][0].length) return;
  const p = g.attributes.position,
    box = new THREE.Box3(),
    v = new THREE.Vector3();
  for (const i of L[0][0]) box.expandByPoint(v.fromBufferAttribute(p, i));
  const ball = box.getBoundingSphere(new THREE.Sphere());
  const lod = L.map(([I, cell]) => {
      const q = new THREE.BufferGeometry();
      q.attributes = g.attributes;
      q.setIndex(I);
      q.boundingSphere = ball;
      return { q, cell, n: I.length };
    }),
    m = new THREE.Mesh(lod[0].q, mat);
  m.matrixAutoUpdate = false;
  m.name = name;
  scene.add(m);
  PIECES.push({ m, lod, ball });
}
function step(eye, px) {
  let D = 1e9;
  for (const q of PIECES) D = Math.min(D, (q.d = Math.max(0, q.ball.distanceToPoint(eye))));
  for (const { m, lod, d } of PIECES) {
    let k = 0;
    while (k < lod.length - 1 && lod[k + 1].cell * px < d) k++;
    m.geometry = lod[k].q;
    m.visible = lod[k].n > 0 && d < 1500; // from further off the shaded undersides of the cornices showed through the ridge, and the rest is too small to miss
    m.near = D - 5 + d * 1e-4;
  }
} // all in one go, before the ground beneath them
// draw every version of every piece once while loading, so none has to be sent to the graphics card in the middle of a run
step.warm = draw => {
  for (let k = 0; k < 5; k++) {
    for (const { m, lod } of PIECES) {
      m.geometry = lod[Math.min(k, lod.length - 1)].q;
      m.visible = true;
      m.frustumCulled = false;
    }
    draw();
  }
  for (const { m } of PIECES) m.frustumCulled = true;
};
const walk = (L, step) => {
  const o = [];
  let d = 0,
    next = 0;
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1],
      b = L[i],
      l = Math.hypot(b[0] - a[0], b.at(-1) - a.at(-1)) || 1e-6;
    while (next <= d + l) {
      const u = (next - d) / l;
      o.push(a.map((v, k) => v + (b[k] - v) * u));
      next += step;
    }
    d += l;
  }
  return o;
};

export function ridgeInit(scene, terr) {
  const R = T.ridge,
    mat = new THREE.ShaderMaterial({
      vertexShader: terr.vertexShader,
      fragmentShader: terr.fragmentShader,
      uniforms: terr.uniforms,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1.5,
      polygonOffsetUnits: -2,
    }),
    // Drawn a hair nearer than it is, to win where it lies on the ground. No more than that: a pull that grows with the slant, as the others have, would draw it over his skis
    flush = mat.clone(),
    h = (x, z) => height(x, z, 1);
  flush.uniforms = mat.uniforms;
  flush.polygonOffsetFactor = 0;
  for (const q of T.walls) {
    // Where the ground is gentle enough to stand on, these surfaces follow it, or he would stand under them, or above them
    for (let k = 0; k < q.w * q.h; k++) {
      if (!q.on[k]) continue;
      const x = q.p[k * 3],
        z = q.p[k * 3 + 2],
        off = q.p[k * 3 + 1] - h(x, z);
      if (Math.abs(off) > 3) continue;
      const steep = Math.hypot(h(x + 2, z) - h(x - 2, z), h(x, z + 2) - h(x, z - 2)) / 4;
      const w = (1 - ss(0.75, 1.3, steep)) * (1 - ss(2.3, 3, Math.abs(off)));
      q.p[k * 3 + 1] -= off * w;
      q.rock[k] += (Math.max(0, ridgeRock(x, z)) - q.rock[k]) * w; // and look like it, so that the seam does not show
      q.hol[k] += (hollowAt(x, z) - q.hol[k]) * w;
    }
    // the steep side by the Hillary Step, every .3 m, the face below it, every .6 m, and the east face
    mesh(
      q.p,
      q.w,
      q.h,
      flush,
      i => q.hol[i],
      i => q.rock[i],
      q.side > 0,
      q.on,
    ).cut(Math.max(q.step, q.down), 160, 160, q.side < 0 ? 'east' : q.step < 0.5 ? 'wall' : 'face', scene, flush);
  }
  if (!R) return step;
  {
    // cornices. The fine grain of the snow is laid on from above, which draws it out into stripes on anything upright, so here it is laid on aslant
    const slant = 'vW.xz+vW.y*vec2(.83,.57)',
      F = [
        ['vW.xz/7.3', `(${slant})/7.3`],
        ['vW.xz/1.7', `(${slant})/1.7`],
        ['vec2(wp.x/9.,wp.y/2.9', 'vec2((wp.x+vW.y*.9)/9.,(wp.y+vW.y*.6)/2.9'],
      ].reduce((s, [a, b]) => s.replace(a, b), terr.fragmentShader),
      mat = new THREE.ShaderMaterial({
        vertexShader: terr.vertexShader,
        fragmentShader: F,
        uniforms: terr.uniforms,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1.5,
        polygonOffsetUnits: -2,
      });
    const L = walk(
        R.lip.map(p => [p[0], p[3], p[2]]),
        0.8,
      ),
      n = L.length,
      w = OUT.length + CURL.length,
      P = new Float32Array(n * w * 3);
    let Y = [],
      sl = [];
    const dir = L.map((p, i) => {
      const a = L[Math.max(0, i - 3)],
        b = L[Math.min(n - 1, i + 3)],
        l = Math.hypot(b[0] - a[0], b[2] - a[2]);
      return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l];
    }); // points east, away from the slope he skis
    L.forEach((p, i) => {
      const [nx, nz] = dir[i],
        a = h(p[0] - nx * 1.6, p[2] - nz * 1.6),
        b = h(p[0] - nx * 3.6, p[2] - nz * 3.6),
        s = Math.max(-0.1, Math.min(0.7, (a - b) / 2));
      Y.push(Math.max(a + s * 1.6, h(p[0] - nx * 0.9, p[2] - nz * 0.9) + s * 0.9, h(p[0] - nx * 0.3, p[2] - nz * 0.3)) + 0.05);
      sl.push(s);
    });
    const Y0 = Y;
    for (let k = 0; k < 3; k++) {
      Y = Y.map((v, i) => (Y[Math.max(0, i - 1)] + 2 * v + Y[Math.min(n - 1, i + 1)]) / 4);
      sl = sl.map((v, i) => (sl[Math.max(0, i - 1)] + 2 * v + sl[Math.min(n - 1, i + 1)]) / 4);
    }
    Y = Y.map((v, i) => Math.max(v, Y0[i]));
    {
      const M = Y.map((v, i) => Math.max(...Y.slice(Math.max(0, i - 2), i + 3))),
        A = M.map((v, i) => {
          const q = M.slice(Math.max(0, i - 2), i + 3);
          return q.reduce((s, u) => s + u, 0) / q.length;
        });
      Y = Y.map((v, i) => {
        const k = 1 - ss(...R.slant, L[i][2]);
        return v + (Math.max(v, A[i] + 0.15) - v) * k;
      });
    } // above this line (z) the edge runs slantwise over the 1 m grid: cover the steps
    L.forEach((p, i) => {
      let dp = 9;
      for (const q of R.path.slice(R.top || 0)) dp = Math.min(dp, Math.hypot(q[0] - p[0], q[1] - p[2]));
      const inn = Math.max(0.12, Math.min(1, (dp - 0.75) / 3)); // it must not lie over the footpath
      const [nx, nz] = dir[i],
        d = i * 0.8,
        o = p[1] * (0.55 + 0.75 * vn(d / 5.5, 3.3) + 0.25 * vn(d / 1.9, 8.1)),
        th = (0.9 + 0.62 * o) * (0.75 + 0.5 * vn(d / 7, 21)),
        on = ss(0.15, 0.9, p[1]);
      for (let k = 0; k < w; k++) {
        let a, y;
        const q = (i * w + k) * 3;
        if (k < OUT.length) {
          a = OUT[k][0] * inn;
          y = Math.max(Y[i] + sl[i] * a, h(p[0] + nx * a, p[2] + nz * a) + 0.03) + OUT[k][1];
          if (!k) y = h(p[0] + nx * a, p[2] + nz * a) - 0.06;
        } else {
          const c = CURL[k - OUT.length],
            u = k - OUT.length;
          a = c[0] * o;
          y = Y[i] + sl[i] * Math.max(0, Math.min(a, 1.2)) + c[1] * th * on - (1 - on) * (0.3 + u * 0.4);
          if (u > 1) {
            const r = (vn(d / 2.3, u / 1.7 + 40) - 0.5) * 0.8 + (vn(d / 0.9, u * 1.3 + 70) - 0.5) * 0.35;
            a += r * Math.min(1, o / 2.5) * (u < 9 ? 1 : 0.4);
            y += r * 0.35 * on;
          }
        }
        P[q] = p[0] + nx * a;
        P[q + 1] = y;
        P[q + 2] = p[2] + nz * a;
      }
    });
    const M = mesh(P, w, n, mat, i => {
      const u = (i % w) - OUT.length;
      return u < 3 ? 0 : 1 + Math.min(1, (u - 2) * 0.14);
    });
    M.cut(0.8, w, 160, 'cornice', scene, mat);
    T.corn = new Cornice(L, dir, P, w, OUT.length, M.g, scene, mat);
  }
  {
    // the trench: boots have broken the snow into a trough with loose lumps along both sides
    const L = walk(R.path, 0.17),
      n = L.length,
      X = [-1.9, -1.45, -1.12, -0.88, -0.68, -0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5, 0.68, 0.88, 1.12, 1.45, 1.9],
      w = X.length,
      P = new Float32Array(n * w * 3);
    R.tread = []; // the bottom of it, for the people who walk there
    L.forEach((p, i) => {
      const a = L[Math.max(0, i - 3)],
        b = L[Math.min(n - 1, i + 3)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l,
        d = i * 0.17,
        end = ss(0, 4, Math.min(d, (n - 1 - i) * 0.17));
      const e0 = h(p[0] - nx * 1.9, p[1] - nz * 1.9),
        e1 = h(p[0] + nx * 1.9, p[1] + nz * 1.9),
        step = Math.floor(d / 0.42),
        side = step % 2 ? 1 : -1,
        f = d / 0.42 - step,
        wob = (vn(d / 2.1, 5) - 0.5) * 0.5;
      X.forEach((x, k) => {
        const c = x * 0.78 + wob * (Math.abs(x) < 1 ? 1 : 0),
          m = Math.abs(x),
          g0 = e0 + ((e1 - e0) * (c + 1.9)) / 3.8,
          g = m > 0.9 ? h(p[0] + nx * c, p[1] + nz * c) : g0,
          q = (i * w + k) * 3;
        const bl = ss(0.5, 0.6, vn(d / 0.42, k * 1.37 + 60)),
          fine = vn(d / 0.2, k * 2.7 + 11); // blocks of kicked-out snow, with sharp sides
        let y =
          m > 1.7
            ? -0.05
            : m > 1.3
              ? 0.01 + 0.1 * bl * ss(0.5, 0.7, vn(d / 1.7, k + 5))
              : m > 0.8
                ? 0.03 + 0.24 * bl + 0.05 * fine
                : m > 0.4
                  ? 0.05 + 0.3 * bl + 0.07 * fine
                  : -0.12 + 0.2 * bl * ss(0.35, 0.6, vn(d / 1.3, 91)) + 0.11 * fine;
        if (m < 0.4 && x * side > 0.1) y -= 0.13 * Math.sin(Math.PI * f); // boot holes, left and right in turn
        P[q] = p[0] + nx * c;
        P[q + 1] = m > 0.9 ? g + y * end : Math.max(g + y * end, h(p[0] + nx * c, p[1] + nz * c) + 0.04);
        P[q + 2] = p[1] + nz * c;
      });
      const q = (i * w + 8) * 3;
      R.tread.push([P[q], P[q + 1], P[q + 2]]);
    });
    mesh(P, w, n, mat, i => {
      const x = Math.abs(X[i % w]);
      return x < 0.3 ? 0.16 : x < 0.45 ? 0.08 : x < 1.2 ? -0.3 : 0;
    }).cut(0.3, w - 1, 800, 'trench', scene, mat);
    // loose chunks of snow kicked out along both sides
    let sd = 7;
    const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
      V = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ],
      F = [
        [0, 2, 4],
        [4, 2, 1],
        [1, 2, 5],
        [5, 2, 0],
        [4, 3, 0],
        [1, 3, 4],
        [5, 3, 1],
        [0, 3, 5],
      ],
      C = [],
      K = [],
      q = new THREE.Vector3(),
      rot = new THREE.Matrix4(),
      eu = new THREE.Euler();
    L.forEach((p, i) => {
      const a = L[Math.max(0, i - 3)],
        b = L[Math.min(n - 1, i + 3)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l,
        many = 0.8 + 5.5 * vn((i * 0.17) / 3.1, 77);
      for (let c = rnd() * many; c > 0.55; c -= 0.55) {
        const s = rnd() < 0.5 ? -1 : 1,
          off = s * (0.12 + 0.95 * rnd() ** 1.3),
          r = 0.045 + 0.15 * rnd() ** 2.6,
          x = p[0] + nx * off,
          z = p[1] + nz * off,
          y = h(x, z) + (Math.abs(off) < 0.9 ? 0.13 : 0.03) + r * 0.3,
          o = C.length / 3;
        rot.makeRotationFromEuler(eu.set(rnd() * 6, rnd() * 6, rnd() * 6));
        for (const v of V) {
          q.set(v[0] * (0.7 + 0.6 * rnd()), v[1] * (0.7 + 0.6 * rnd()), v[2] * (0.7 + 0.6 * rnd())).applyMatrix4(rot);
          C.push(x + q.x * r, y + q.y * r * 0.8, z + q.z * r);
        }
        for (const f of F) K.push(o + f[0], o + f[1], o + f[2]);
      }
    });
    const g = new THREE.BufferGeometry(),
      N = C.length / 3,
      rk = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      rk[i * 3] = 1;
      rk[i * 3 + 2] = -0.35;
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(C), 3));
    g.setAttribute('carve', new THREE.BufferAttribute(new Float32Array(N), 1));
    g.setAttribute('rk', new THREE.BufferAttribute(rk, 3));
    g.setIndex(K);
    g.computeVertexNormals();
    {
      const v = g.attributes.normal;
      for (let i = 0; i < N; i++) {
        q.set(v.getX(i), v.getY(i) + 1.1, v.getZ(i)).normalize();
        v.setXYZ(i, q.x, q.y, q.z);
      }
    } // softened: light passes through small lumps of snow
    for (let i = 0; i < K.length; i += 24 * 1200)
      piece(
        g,
        [
          [K.slice(i, i + 24 * 1200), 0.2],
          [[], 0.4],
        ],
        'chunks',
        scene,
        mat,
      );
  }
  return step;
}
