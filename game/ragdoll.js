// A bad fall: a jointed body thrown down the real terrain, bones that snap, and skis and poles that come off.
import * as THREE from 'three';
import { height, normal, floor, floorNormal, rockAt, softAt, slickAt, bumpAt, routeDist, vn, out } from './core.js';
import { clamp } from './math.js';
import { MOUNTAIN } from './day.js';
import { built } from './lifts.js';
import { RockShade } from './rockshade.js';
import { dice, range } from './chance.js';
const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion,
  UP = new V3(0, 1, 0),
  luck = dice('run'), // the skier's own
  rnd = range(luck),
  { gravity: G, dust: DUST } = MOUNTAIN.world,
  STONE = DUST ? DUST.map(v => 0.05 + v * 0.24) : [0.15, 0.128, 0.112], // bare rock, and what lies on it
  CAP = DUST ?? [0.96, 0.95, 0.95];

// ---- boulders: solid rocks wherever the mountain is rocky, kept off the known lines ----------------
export const hash = (a, b, c) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
export class Boulders {
  constructor(scene) {
    this.list = [];
    this.at = new V3(1e9, 0, 0);
    this.n = 300;
    // cut by a handful of planes, then roughened, so it has broken faces and ledges; snow lies on whatever faces up
    const make = detail => {
        const g = new THREE.IcosahedronGeometry(1, detail),
          a = g.attributes.position,
          v = new V3(),
          cuts = Array.from({ length: 11 }, (_, i) => [
            new V3(hash(i, 1, 1) - 0.5, (hash(i, 2, 1) - 0.5) * 1.2, hash(i, 3, 1) - 0.5).normalize(),
            0.62 + 0.26 * hash(i, 4, 1),
          ]),
          rough = v =>
            0.05 * Math.sin(v.x * 7 + v.y * 5) * Math.sin(v.z * 8 - v.y * 3) +
            0.03 * Math.sin(v.x * 19 + v.z * 13) * Math.sin(v.y * 21 + v.x * 5) -
            0.035 * Math.max(0, Math.sin(v.y * 15 + v.x * 3 + v.z * 2)) ** 3,
          nn = g.attributes.normal,
          E = 0.06;
        const shape = (u, f = 1) => {
            let r = 1.05;
            for (const [n, d] of cuts) {
              const k = u.dot(n);
              if (k > 0) r = Math.min(r, d / k);
            }
            return u.clone().multiplyScalar(r + rough(u) * f);
          },
          t1 = new V3(),
          t2 = new V3();
        const c = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a, i).normalize();
          t1.set(v.z, 0, -v.x);
          if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
          t1.normalize();
          t2.crossVectors(v, t1);
          const p = shape(v),
            n = shape(v.clone().addScaledVector(t1, E).normalize())
              .sub(p)
              .cross(shape(v.clone().addScaledVector(t2, E).normalize()).sub(p))
              .normalize();
          if (n.dot(v) < 0) n.negate();
          a.setXYZ(i, p.x, p.y, p.z);
          nn.setXYZ(i, n.x, n.y, n.z);
          const e = 0.16,
            sm = shape(v.clone().addScaledVector(t1, e).normalize(), 0)
              .sub(shape(v.clone().addScaledVector(t1, -e).normalize(), 0))
              .cross(shape(v.clone().addScaledVector(t2, e).normalize(), 0).sub(shape(v.clone().addScaledVector(t2, -e).normalize(), 0)))
              .normalize(),
            k = clamp((sm.y * Math.sign(sm.dot(v)) - 0.66) * 7, 0, 1),
            s = (0.8 + rough(v) * 5) * (1 + 0.3 * Math.sin(v.y * 9 + v.x * 2));
          c.set(
            STONE.map((v, j) => v * s * (1 - k) + CAP[j] * k),
            i * 3,
          );
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        return g;
      },
      mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    this.mesh = [5, 1].map(k => {
      const m = new THREE.InstancedMesh(make(k), mat, this.n);
      m.frustumCulled = false;
      m.count = 0;
      m.receiveShadow = k > 1;
      scene.add(m);
      return m;
    }); // full shape close by, a plain one further off
    this.shade = new RockShade(scene, this.n);
  }
  update(p) {
    // laying out the rocks around him takes a while, so when he has only skied on a bit it is spread over a tenth of a second
    const far = Math.hypot(p.x - this.at.x, p.z - this.at.z),
      C = 7,
      R = 17;
    if (far > 40) this.job = null;
    if (!this.job) {
      if (far < 18 && !this.shade.stale) return;
      this.at.copy(p);
      this.shade.start();
      this.job = { X: Math.round(p.x / C), Z: Math.round(p.z / C), i: -R, list: [], put: [[], []] };
    }
    const { X, Z, list, put } = this.job,
      to = far > 40 ? R : Math.min(R, this.job.i + 2);
    for (let i = this.job.i; i <= to; i++)
      for (let j = -R; j <= R; j++) {
        const a = X + i,
          b = Z + j,
          x = (a + hash(a, b, 1) - 0.5) * C,
          z = (b + hash(a, b, 2) - 0.5) * C,
          h3 = hash(a, b, 3),
          k = rockAt(x, z),
          lump = hash(Math.floor(a / 3), Math.floor(b / 3), 6) > 0.55;
        if (
          h3 > (k > 0.22 ? 0.18 + k * 0.6 : lump ? 0.3 : 0.03) ||
          list.length >= this.n ||
          routeDist(x, z) < (k > 0.22 ? 14 : 24) ||
          (k <= 0.22 && normal(x, z, 3).y > 0.9)
        )
          continue;
        const r = 0.35 + 1.25 * hash(a, b, 4) ** 2.2,
          y = height(x, z, 1) + r * 0.1;
        if (out.carve > 0.05) continue;
        this.shade.add(x, y, z, r);
        list.push({ x, y, z, r: r * 0.86, d: i * i + j * j });
        put[(i * i + j * j) * C * C < (22 + r * 22) ** 2 ? 0 : 1].push([x, y, z, r, hash(a, b, 5) * 6.28]);
      }
    this.job.i = to + 1;
    if (to < R) return;
    this.job = null;
    this.list = list;
    this.shade.done();
    const m = new THREE.Matrix4(),
      q = new Q4();
    this.mesh.forEach((M, k) => {
      M.count = put[k].length;
      put[k].forEach(([x, y, z, r, a], i) => M.setMatrixAt(i, m.compose(new V3(x, y, z), q.setFromAxisAngle(UP, a), new V3(r, r, r))));
      M.instanceMatrix.needsUpdate = true;
    });
  }
  near(p, d) {
    const near = this.list.filter(b => Math.abs(b.x - p.x) < d + b.r && Math.abs(b.z - p.z) < d + b.r && Math.abs(b.y - p.y) < d + b.r);
    return [...near, ...built.near(p, d)]; // walls and pylons too
  }
}

// ---- the body ---------------------------------------------------------------------------------------
// points: hips 0 1, shoulders 2 3, head 4, elbows 5 6, hands 7 8, knees 9 10, ankles 11 12, soles 13 14; even/odd pairs are left, right
const BONES = [0, 1].flatMap(i => [
  { a: i, b: 9 + i, L: 0.43, set: 'legs', i, k: 0, name: 'leg' },
  { a: 9 + i, b: 11 + i, L: 0.34, set: 'legs', i, k: 1, name: 'leg' },
  { a: 2 + i, b: 5 + i, L: 0.29, set: 'arms', i, k: 0, name: 'arm' },
  { a: 5 + i, b: 7 + i, L: 0.27, set: 'arms', i, k: 1, name: 'arm' },
]);
const basis = (x, y) => {
  const Y = y.clone().normalize(),
    X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize();
  return new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new V3().crossVectors(X, Y)));
};

// How he slides, and what the ground gives back. cloth: his clothes on snow (measured on ski suits, 0.38 to 0.40), ice: on ice, stone: on rock. deep: what ploughing through soft snow adds: most to what goes first, for the rest of him follows in the groove, and that is what swings him round and tips him over. dig: a hand, a knee or a boot that comes down hard digs in for a moment, and he goes over it. back: how much of a knock throws him back, from snow and from rock. lumps: how high they are, m, on ordinary snow vault: how fast it may lift him, off snow and off rock, m/s
const SLIDE = { cloth: 0.4, ice: 0.18, stone: 0.65, deep: 0.4, dig: 0.9, back: [0.06, 0.2], lumps: 0.15, vault: [1.8, 3] };
// The snow under him is never smooth: how much higher or lower it is here, m, and how well it holds him, 0.5 to 1.5. The same spot is always the same
const lump = (x, z, b) => (vn(x / 1.1 + 7, z / 1.1) + 0.4 * vn(x / 0.45, z / 0.45 + 3) - 0.7) * SLIDE.lumps * b,
  patch = (x, z) => 0.5 + vn(x / 1.6 + 19, z / 1.6);

export class Ragdoll {
  // drag: what the air takes off him, 1/m
  constructor(s, rocks, drag) {
    this.s = s;
    this.rocks = rocks;
    this.t = 0;
    this.fx = [];
    this.hurt = new Set();
    this.snapped = 0;
    this.hitT = 0;
    this.drag = drag;
    this.still = 0;
    this.loose = [];
    this.top = s.v.length();
    const { eyes } = s;
    s.eyes = false; // seen through his goggles he carries his hands higher, and that must not change how he falls
    s.pose(false);
    s.eyes = eyes;
    const g = s.g,
      end = (m, L, k) => g.localToWorld(new V3(0, (k * L) / 2, 0).applyQuaternion(m.quaternion).add(m.position)),
      tor = (x, y) => g.localToWorld(new V3(x, y, 0).applyMatrix4(s.torso.matrix));
    const P = [
      end(s.legs[0][0], 0.43, -1),
      end(s.legs[1][0], 0.43, -1),
      tor(-0.215, 0.45),
      tor(0.215, 0.45),
      tor(0, 0.7),
      end(s.arms[0][0], 0.29, 1),
      end(s.arms[1][0], 0.29, 1),
      end(s.arms[0][1], 0.27, 1),
      end(s.arms[1][1], 0.27, 1),
      end(s.legs[0][0], 0.43, 1),
      end(s.legs[1][0], 0.43, 1),
      end(s.legs[0][1], 0.34, 1),
      end(s.legs[1][1], 0.34, 1),
      ...(s.kit ? s.boots : s.skis).map(k => g.localToWorld(new V3(0, 0.02, 0.03).applyQuaternion(k.quaternion).add(k.position))),
    ];
    const trip = rnd(0.35, 0.7); // his feet are held, and the rest of him goes on over them
    this.P = P.map((p, i) => ({
      p,
      q: p.clone(),
      u: new V3(),
      v: s.v.clone().multiplyScalar(i > 10 ? trip : i > 8 ? (1 + trip) / 2 : 1),
      dig: 0,
      w: i < 4 ? 0.4 : 1,
      r: i < 4 ? 0.13 : i === 4 ? 0.15 : i > 12 ? 0.05 : 0.065,
    }));
    const C = (this.C = []),
      j = (a, b, L, min) => C.push({ a, b, L, min });
    j(0, 1, 0.2);
    j(2, 3, 0.43);
    for (const i of [0, 1]) {
      j(i, 2 + i, 0.552);
      j(i, 3 - i, 0.625);
      j(2 + i, 4, 0.33);
      j(i, 4, 0.68, 1);
      j(11 + i, 13 + i, 0.28);
      j(i, 11 + i, 0.3, 1);
      j(i, 13 + i, 0.42, 1);
      j(2 + i, 7 + i, 0.17, 1);
      j(2 + i, 9 + i, 0.3, 1);
      j(1 - i, 9 + i, 0.3, 1);
      j(5 + i, 3 - i, 0.3, 1);
      j(7 + i, 4, 0.22, 1);
      j(5 + i, i, 0.22, 1);
      j(9 + i, 4, 0.3, 1);
    }
    j(9, 10, 0.17, 1);
    j(11, 12, 0.15, 1);
    j(13, 14, 0.12, 1);
    this.B = BONES.map(b => ({ ...b, bend: 0, side: 0 }));
    for (const b of this.B) {
      j(b.a, b.b, b.L);
      b.c = C[C.length - 1];
      if (b.set === 'legs' && b.k) {
        j(b.a, b.b + 2, b.L + 0.28);
        b.boot = C[C.length - 1];
      } /* the boot is one stiff piece with the shin */
    }
    this.hinge = {};
    this.gear = [
      ...s.skis.map((o, i) => ({ o, ski: 1, i, at: 0.1 + i * rnd(0.12, 0.5) })),
      ...s.poles.map((o, i) => ({ o, ski: 0, i, at: rnd(0.05, 0.6) })),
    ];
    if (s.kit) for (const e of this.gear) if (e.ski) this.let(e); // off his back at once
  }
  snap(b) {
    // the bone breaks and sets crooked: it does not swing about, but another knock can bend it further
    const again = b.bend > 0,
      h = (b.bend = Math.min(1.25, b.bend + rnd(0.4, 0.8) * (again ? 0.6 : 1))) / 2;
    b.c.L = b.L * Math.cos(h);
    if (b.boot) b.boot.L = Math.hypot(b.c.L + 0.28 * Math.cos(h), 0.28 * Math.sin(h));
    if (again) {
      this.fx.push(['crunch', 1]);
      return;
    }
    b.side = rnd(0, 6.28);
    this.hurt.add((b.i ? 'right ' : 'left ') + b.name);
    this.snapped++;
    this.fx.push(['snap', 1]);
  }
  // ---- joints: hips have limits, knees are hinges. Each takes the way a bone points and gives the nearest way it could point, or null if it is fine
  frame() {
    const P = this.P,
      X = P[1].p.clone().sub(P[0].p).normalize(),
      U = P[2].p.clone().add(P[3].p).sub(P[0].p).sub(P[1].p);
    U.addScaledVector(X, -U.dot(X)).normalize();
    return { X, U, F: new V3().crossVectors(U, X) };
  } // right, up and ahead of the hips
  hipOk(T, { X, U, F }, i) {
    const sd = i ? 1 : -1;
    let f = T.dot(F),
      o = T.dot(X) * sd,
      u = T.dot(U);
    if (f >= -0.35 && o <= 0.72 && o >= -0.34 && u <= 0.5) return null;
    if (u > 0.5) {
      u = 0.5;
      f = Math.max(f, 0.6);
    }
    if (f < -0.35) {
      f = -0.35;
      u = Math.min(u, -0.3);
    }
    o = clamp(o, -0.34, 0.72);
    const l = Math.sqrt(Math.max(0.01, 1 - o * o) / (f * f + u * u));
    return new V3()
      .addScaledVector(F, f * l)
      .addScaledVector(U, u * l)
      .addScaledVector(X, o * sd);
  }
  kneeOk(S, T, { X }, i) {
    const x = X.clone().addScaledVector(T, -X.dot(T)).normalize(),
      z = new V3().crossVectors(T, x),
      g = this.hurt.has(i ? 'right leg' : 'left leg') ? 0.16 : 0;
    let a = S.dot(x),
      b = S.dot(z),
      c = S.dot(T); // a: sideways, b: back, c: straight on. Bent, the shin can swing a little to the side, by the thigh turning in the hip
    const m = 0.5 * Math.max(0, b) + 0.05 + g;
    if (b >= -0.02 - g && Math.abs(a) <= m && c >= -0.72) return null;
    if (c < -0.72) {
      c = -0.72;
      b = Math.max(b, 0.55);
    }
    if (b < -0.02 - g) {
      b = -0.02 - g;
      c = Math.max(c, 0.3);
    }
    a = clamp(a, -m, m);
    const l = Math.sqrt(Math.max(0.01, 1 - a * a) / (b * b + c * c));
    return new V3()
      .addScaledVector(x, a)
      .addScaledVector(z, b * l)
      .addScaledVector(T, c * l);
  }
  joints() {
    const P = this.P,
      T = new V3(),
      S = new V3();
    for (const i of [0, 1]) {
      const f = this.frame(),
        kn = P[9 + i],
        an = P[11 + i],
        so = P[13 + i],
        hp = P[i];
      T.subVectors(kn.p, hp.p);
      let l = T.length() || 1e-6;
      T.divideScalar(l);
      const t = this.hipOk(T, f, i);
      if (t) {
        const d = t
          .clone()
          .sub(T)
          .multiplyScalar(l * 0.5);
        for (const q of [kn, an, so]) q.p.addScaledVector(d, 0.6);
        for (const q of [P[0], P[1]]) q.p.addScaledVector(d, -0.36);
        T.subVectors(kn.p, hp.p).normalize();
      }
      S.subVectors(an.p, kn.p);
      l = S.length() || 1e-6;
      S.divideScalar(l);
      const u = this.kneeOk(S, T, f, i);
      if (u) {
        const d = u.sub(S).multiplyScalar(l * 0.8);
        an.p.addScaledVector(d, 0.3);
        so.p.addScaledVector(d, 0.54);
        kn.p.addScaledVector(d, -0.5);
        hp.p.addScaledVector(d, -0.136);
      }
    }
  }
  // how much he has, by height and by speed. moving: the part that is speed
  energy() {
    let up = 0;
    this.moving = 0;
    for (const a of this.P) {
      up += (G * a.p.y) / a.w;
      this.moving += a.v.lengthSq() / 2 / a.w;
    }
    return up + this.moving;
  }
  step(h) {
    const { P, C, s } = this,
      n = s.n;
    this.t += h;
    this.hitT -= h;
    const cm = new V3(),
      cv = new V3();
    let W = 0;
    for (const a of P) {
      const m = 1 / a.w;
      cm.addScaledVector(a.p, m);
      cv.addScaledVector(a.v, m);
      W += m;
    }
    cm.divideScalar(W);
    cv.divideScalar(W);
    const sp = cv.length(),
      near = this.rocks.near(cm, 2.2),
      soft = (this.soft = softAt(cm.x, cm.z)),
      slick = slickAt(cm.x, cm.z, cm.y),
      bury = soft * 0.2,
      rough = bumpAt(cm.x, cm.z);
    const had = this.energy();
    for (const a of P) {
      a.v.y -= G * h;
      const l = a.v.length();
      a.v.multiplyScalar(1 - Math.min(0.5, this.drag * l * h));
      a.u.copy(a.v);
      a.q.copy(a.p);
      a.p.addScaledVector(a.v, h);
      a.c = null;
    }
    const d = new V3();
    for (let it = 0; it < 12; it++) {
      this.joints();
      for (const c of C) {
        const a = P[c.a],
          b = P[c.b];
        d.subVectors(b.p, a.p);
        const l = d.length() || 1e-6;
        if (c.min && l >= c.L) continue;
        d.multiplyScalar((l - c.L) / l / (a.w + b.w));
        a.p.addScaledVector(d, a.w);
        b.p.addScaledVector(d, -b.w);
      }
      if (it % 4 === 1)
        for (const a of P) {
          // in deep snow he lies half in it
          for (const b of near) {
            d.set(a.p.x - b.x, a.p.y - b.y, a.p.z - b.z);
            const l = d.length(),
              R = b.r + a.r;
            if (l < R) {
              d.divideScalar(l || 1);
              a.p.addScaledVector(d, R - l);
              a.c = d.clone();
              a.rock = 1;
            }
          }
          const { x, z } = a.p,
            up = lump(x, z, rough),
            y = floor(x, z, a.p.y) - bury + up,
            pen = y + a.r - a.p.y;
          if (pen > 0) {
            if (pen > 0.7 && out.carve > 0.1) {
              a.p.x = a.q.x;
              a.p.z = a.q.z;
              a.c = d.set(a.q.x - a.p.x, 0, a.q.z - a.p.z).lengthSq() > 1e-8 ? d.normalize().clone() : n.clone();
              a.p.y = Math.max(a.p.y, floor(a.p.x, a.p.z, a.p.y) + a.r);
            } else {
              a.p.addScaledVector(n, pen * n.y);
              if (!a.c) {
                a.c = new V3(n.x - (lump(x + 0.15, z, rough) - up) / 0.15, n.y, n.z - (lump(x, z + 0.15, rough) - up) / 0.15).normalize();
                a.rock = 0;
              }
            }
          }
        }
    }
    let load = 0,
      best = 0,
      who = -1;
    P.forEach((a, i) => {
      if (a.c) {
        load += 1 / a.w;
        const k = -a.u.dot(a.c);
        if (k > best) {
          best = k;
          who = i;
        }
      }
    });
    const share = load ? Math.min(6, W / load) : 0,
      stony = who >= 0 && (P[who].rock || s.rock > 0.5);
    P.forEach((a, i) => {
      a.v.subVectors(a.p, a.q).divideScalar(h);
      if (a.c) {
        const imp = Math.max(0, -a.u.dot(a.c)),
          off = a.v.dot(a.c),
          hard = a.rock || s.rock > 0.5,
          e = imp > 1.5 ? SLIDE.back[+hard] * (1 - soft * 0.7) : 0;
        a.v.addScaledVector(a.c, clamp(off, 0, Math.max(imp * e, 0.4)) - off);
        if (!a.rock) {
          // a lump gives way under him: it slows him and turns him, and does not throw him like a ramp
          const out = a.v.dot(n),
            most = Math.max(a.u.dot(n), imp * e, hard ? 1.5 : 0.8);
          if (out > most) a.v.addScaledVector(n, most - out);
        }
        if (!hard && i > 1 && imp > 2) a.dig = Math.max(a.dig, Math.min(1, imp / 6) * rnd(0.2, 1) * (1 - slick));
        const t = a.v.clone().addScaledVector(a.c, -a.v.dot(a.c)),
          l = t.length(),
          first = clamp(0.5 + (d.subVectors(a.p, cm).dot(cv) / (sp + 0.1)) * 0.8, 0, 1),
          grip =
            (hard
              ? SLIDE.stone
              : (SLIDE.cloth + (SLIDE.ice - SLIDE.cloth) * slick) * (0.7 + 0.6 * first) + SLIDE.deep * soft * (0.2 + 1.6 * first)) +
            SLIDE.dig * a.dig,
          f = grip * (hard ? 1 : patch(a.p.x, a.p.z)) * (G * n.y * h * share + imp * 0.6);
        a.v.addScaledVector(t, -Math.min(1, f / (l + 1e-6)));
      }
      a.dig *= Math.exp(-h * 9);
    });
    // the ground only ever takes from him: what the sums above add by mistake comes off again
    const over = this.energy() - had;
    if (over > 0) {
      const k = Math.sqrt(Math.max(0, 1 - over / (this.moving + 1e-6)));
      for (const a of P) a.v.multiplyScalar(k);
    }
    // an arm or a leg that digs in turns him over. It does not carry him off the slope like a pole: the snow gives way first
    if (load) {
      const lift = P.reduce((v, a) => v + a.v.dot(n) / a.w, 0) / W - Math.max(cv.dot(n), SLIDE.vault[+stony]);
      if (lift > 0) for (const a of P) a.v.addScaledVector(n, -lift);
    }
    if (best > 2.4 && this.hitT < 0) {
      this.hitT = 0.13;
      this.fx.push([stony ? 'rock' : 'thud', clamp(best / 13, 0.15, 1)]);
      const p = (clamp((best - 4) / 7, 0, 1) * (stony ? 1.5 : 1) * (1 - soft * 0.6)) / (1 + this.snapped * 0.35); // what breaks is what hit
      if (luck() < p) {
        const hit = this.B.filter(b => b.a === who || b.b === who || (b.b + 2 === who && b.boot)),
          L = hit.filter(b => b.name === 'leg');
        if (who === 4 || (who < 4 && this.snapped && luck() < 0.5)) {
          const w = who === 4 ? 'neck' : 'ribs';
          if (!this.hurt.has(w)) {
            this.hurt.add(w);
            this.fx.push(['crunch', 1]);
          }
        } else if (hit.length)
          this.snap((!this.snapped && L.length ? L : hit)[Math.floor(luck() * (!this.snapped && L.length ? L : hit).length)]);
      }
    }
    for (const e of this.gear) if (!e.free && this.t > e.at) this.release(e);
    for (const e of this.gear) if (e.free) this.slide(e, h);
    cm.set(0, 0, 0);
    cv.set(0, 0, 0);
    for (const a of P) {
      cm.addScaledVector(a.p, 1 / a.w / W);
      cv.addScaledVector(a.v, 1 / a.w / W);
    }
    s.p.copy(cm);
    s.v.copy(cv);
    s.speed = s.v.length();
    this.still = s.speed < 1 && this.t > 1 ? this.still + h : 0;
    if (this.still > 0.2) for (const a of P) a.v.multiplyScalar(1 - Math.min(1, h * 6));
    this.touch = load > 0;
  }
  release(e) {
    // a binding lets go or a strap tears
    // it sets off from where it is now, whichever pictures were drawn before: how his joints lay in those is left out
    const { hinge } = this;
    this.hinge = {};
    this.draw();
    this.let(e);
    this.hinge = hinge;
  }
  // from where it is now it goes its own way
  let(e) {
    const s = this.s;
    e.o.updateWorldMatrix(true, false);
    e.free = {
      p: e.o.getWorldPosition(new V3()),
      q: e.o.getWorldQuaternion(new Q4()),
      v: s.v
        .clone()
        .multiplyScalar(rnd(0.75, 1.1))
        .addScaledVector(s.n, rnd(0.5, 2))
        .add(new V3(rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5))),
      w: new V3(rnd(-9, 9), rnd(-7, 7), rnd(-9, 9)),
    };
    if (e.ski) {
      s.fig.add(s.boots[e.i]);
      this.fx.push(['clack', 1]);
    }
  }
  slide(e, h) {
    const f = e.free;
    f.v.y -= G * h;
    f.p.addScaledVector(f.v, h);
    const y = floor(f.p.x, f.p.z, f.p.y) + 0.03,
      wl = f.w.length();
    if (wl > 0.01) f.q.premultiply(new Q4().setFromAxisAngle(f.w.clone().divideScalar(wl), wl * h)).normalize();
    if (f.p.y > y) return;
    const o = floorNormal(f.p.x, f.p.z, 1.2, f.p.y),
      n = new V3(o.x, o.y, o.z),
      k = -f.v.dot(n),
      sp = f.v.length();
    f.p.y = y;
    if (k > 0) f.v.addScaledVector(n, k * (k > 2 ? 1.15 : 1));
    f.v.multiplyScalar(1 - Math.min(1, ((e.ski ? 0.22 : 0.55) * G * h) / (sp + 1e-6)));
    f.w.multiplyScalar(1 - Math.min(1, h * 9));
    if (k > 3) f.w.add(new V3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)));
    const a = UP.clone().applyQuaternion(f.q),
      to = e.ski ? (a.dot(n) < 0 ? n.clone().negate() : n) : a.clone().addScaledVector(n, -a.dot(n)).normalize();
    f.q.premultiply(new Q4().slerp(new Q4().setFromUnitVectors(a, to), Math.min(1, h * 12)));
  }
  draw() {
    // lay the figure's parts along the points
    const { s, P } = this,
      o = s.p,
      at = i => P[i].p.clone().sub(o);
    s.g.position.copy(o);
    s.g.quaternion.identity();
    s.fig.position.set(0, 0, 0);
    s.fig.rotation.set(0, 0, 0);
    const h0 = at(0),
      h1 = at(1),
      hm = h0.clone().add(h1).multiplyScalar(0.5),
      U = at(2).add(at(3)).multiplyScalar(0.5).sub(hm).normalize(),
      tq = basis(at(3).sub(at(2)), U),
      hq = basis(h1.clone().sub(h0), U);
    s.torso.position.copy(hm).addScaledVector(U, 0.09);
    s.torso.quaternion.copy(tq);
    s.hip.position.copy(hm).addScaledVector(U, 0.03);
    s.hip.quaternion.copy(hq).multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2));
    const hd = at(4).sub(s.torso.position).applyQuaternion(tq.clone().invert());
    s.head.position.copy(hd);
    s.head.quaternion.setFromUnitVectors(
      UP,
      hd
        .clone()
        .sub(new V3(0, 0.45, 0))
        .normalize(),
    );
    // each limb is laid out from its root in bones of the right length, bent only as its joints allow
    const fr = this.frame();
    for (const set of ['legs', 'arms'])
      for (const i of [0, 1]) {
        const leg = set === 'legs',
          [r0, r1, r2] = leg ? [i, 9 + i, 11 + i] : [2 + i, 5 + i, 7 + i],
          [b0, b1] = this.B.filter(b => b.set === set && b.i === i),
          A = at(r0);
        let T = at(r1).sub(A).normalize();
        if (leg) T = this.hipOk(T, fr, i) || T;
        const K = A.clone().addScaledVector(T, b0.c.L);
        let S = at(r2).sub(K).normalize();
        if (leg) S = this.kneeOk(S, T, fr, i) || S;
        const E = K.clone().addScaledVector(S, b1.c.L);
        const key = set + i,
          ax = new V3().crossVectors(S, T),
          was = this.hinge[key];
        if (leg || !was) ax.addScaledVector(fr.X.clone().addScaledVector(T, -fr.X.dot(T)).normalize(), 0.3);
        else if (ax.dot(was) < 0) ax.negate();
        if (was) ax.addScaledVector(was, leg ? 0.3 : 1);
        const X = (this.hinge[key] = ax.normalize());
        let low = S;
        for (const [b, a, e, y] of [
          [b0, A, K, T],
          [b1, K, E, S],
        ]) {
          const m = s[set][i][b.k],
            H = s.bits[set][i][b.k],
            q = basis(X, y);
          m.visible = !b.bend;
          H.forEach(x => (x.visible = !!b.bend));
          m.position.copy(a).add(e).multiplyScalar(0.5);
          m.quaternion.copy(q);
          if (b.bend) {
            m.position.addScaledVector(new V3(Math.cos(b.side), 0, Math.sin(b.side)).applyQuaternion(q), (b.L / 2) * Math.sin(b.bend / 2));
            const y0 = m.position.clone().sub(a),
              y1 = e.clone().sub(m.position);
            for (const [h, v] of [
              [H[0], y0],
              [H[1], y1],
            ]) {
              h.position.copy(m.position);
              h.quaternion.copy(basis(X, v));
            }
            if (b.k) low = y1.normalize();
          }
        }
        if (leg) {
          const bq = basis(X, low.clone().negate()),
            bp = E.clone().sub(new V3(0, 0.28, 0.045).applyQuaternion(bq));
          for (const g of this.gear)
            if (g.ski && g.i === i)
              for (const o of g.free ? [s.boots[i]] : [g.o]) {
                o.position.copy(bp);
                o.quaternion.copy(bq);
              }
        } else {
          const hand = s.arms[i][2];
          hand.position.copy(E);
          hand.quaternion.setFromUnitVectors(new V3(0, 0, -1), low);
          for (const g of this.gear)
            if (!g.ski && g.i === i && !g.free) {
              g.o.position.copy(E);
              g.o.quaternion.setFromUnitVectors(UP, low);
            }
        }
      }
    for (const g of this.gear)
      if (g.free) {
        g.o.position.copy(g.free.p).sub(o);
        g.o.quaternion.copy(g.free.q);
      }
    for (const m of [s.head, s.torso, s.hip, s.arms[0][2], s.arms[1][2]]) m.visible = true;
    s.g.updateMatrixWorld(true);
  }
  end() {
    const s = this.s;
    s.skis.forEach((k, i) => {
      k.add(s.boots[i]);
      s.boots[i].position.set(0, 0, 0);
      s.boots[i].quaternion.identity();
    });
    s.head.position.set(0, 0.7, 0);
    for (const b of this.B) {
      s[b.set][b.i][b.k].visible = true;
      s.bits[b.set][b.i][b.k].forEach(m => (m.visible = false));
    }
    s.arms.forEach(a => a[2].quaternion.identity());
  }
}
