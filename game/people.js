// Everyone else on the mountain. Who is where depends on the time of day, and they walk at a real climber's pace.
import * as THREE from 'three';
import { T, along, progress, height, base, softAt } from './core.js';
import { Stamps } from './stamps.js';
import { MOUNTAIN, DESCENTS, DAY } from './day.js';
import { tents, ends } from './camps.js';
import { END, PLACES } from './places.js';
import { clamp } from './math.js';
import { dice, range } from './chance.js';
const V3 = THREE.Vector3,
  UP = new V3(0, 1, 0),
  M4 = THREE.Matrix4;
// join simple shapes into one mesh with colours baked in: [geometry, colour, position, scale, rotation], bone by bone, so a whole person is drawn in one go
function merge(bones) {
  const P = [],
    N = [],
    C = [],
    I = [],
    W = [],
    X = [],
    c = new THREE.Color(),
    v = new V3(),
    nm = new THREE.Matrix3();
  bones.forEach((list, bone) => {
    for (const [g0, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]] of list) {
      const g = g0,
        at = P.length / 3,
        m = new M4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s));
      nm.getNormalMatrix(m);
      c.set(col);
      for (let i = 0; i < g.attributes.position.count; i++) {
        v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m);
        P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize();
        N.push(v.x, v.y, v.z);
        C.push(c.r, c.g, c.b);
        I.push(bone, 0, 0, 0);
        W.push(1, 0, 0, 0);
      }
      for (const i of g.index.array) X.push(at + i);
    }
  });
  const o = new THREE.BufferGeometry();
  o.setIndex(X);
  o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4));
  o.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  return o;
}
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 9),
  box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
  ball = r => new THREE.SphereGeometry(r, 12, 9),
  rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 5);
const SUITS = {
  gold: [0xe9a50f, 0xa52a14, 0xe9a50f, 0x14161a, 0xc9ccd0],
  red: [0xc92a1c, 0xc92a1c, 0xc92a1c, 0x16181c, 0x2a2d33],
  orange: [0xe0601a, 0x23262c, 0xe0601a, 0x16181c, 0x3a3f46],
  dark: [0x20242b, 0x16181c, 0x20242b, 0x111317, 0x9a2f22],
  blue: [0x1d5fae, 0x20242b, 0x1d5fae, 0x16181c, 0xd05a1c],
  yellow: [0xe2b018, 0x20242b, 0xe2b018, 0x16181c, 0x2c5f3a],
};
const cache = {},
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
// bones: 0 hips, 1 chest, 2 head, 3 4 thighs, 5 6 shins, 7 8 boots, 9 10 upper arms, 11 12 forearms and gloves, 13 ice axe, 14 phone or flask, 15 what he sits on. Limbs hang down from their joint
const HIP = 0.91,
  THIGH = 0.42,
  SHIN = 0.41,
  ANK = 0.09,
  UPA = 0.27,
  FOA = 0.26;
function body(k, o) {
  const key = k + (o.pack !== false) + !!o.axe + !!o.sit;
  if (cache[key]) return cache[key];
  const [a, b, h, d, p] = SUITS[k];
  const thigh = [[cap(0.104, 0.27), b, [0, -0.19, -0.005], [1, 1, 1.05]]],
    shin = [
      [cap(0.084, 0.25), b, [0, -0.16, 0]],
      [cap(0.09, 0.05), d, [0, -0.33, 0]],
    ],
    boot = [
      [box(0.118, 0.09, 0.3), d, [0, -0.045, -0.055]],
      [cap(0.062, 0.05), d, [0, 0.02, 0.01]],
    ],
    up = [[cap(0.077, 0.17), a, [0, -0.12, 0]]],
    fore = [
      [cap(0.064, 0.15), a, [0, -0.11, 0]],
      [ball(0.062), d, [0, -0.29, 0], [0.8, 1.25, 1]],
      [cap(0.018, 0.04), d, [0, -0.27, -0.05], [1, 1, 1], [0.5, 0, 0]],
    ];
  return (cache[key] = merge([
    [
      [cap(0.162, 0.08), b, [0, 0.02, 0], [1.12, 1, 0.92]],
      [new THREE.TorusGeometry(0.178, 0.014, 5, 16), 0x111317, [0, 0.09, 0], [1.1, 0.86, 1], [Math.PI / 2, 0, 0]],
    ],
    [
      [cap(0.188, 0.26), a, [0, 0.3, 0], [1.12, 1, 0.84]],
      [cap(0.095, 0.05), a, [0, 0.54, 0.01]],
      ...(o.pack === false
        ? []
        : [
            [cap(0.135, 0.26), p, [0, 0.36, 0.2], [1.1, 1, 0.85]],
            [cap(0.075, 0.2), 0xd8dbe0, [0, 0.59, 0.2], [1, 1, 1], [0, 0, Math.PI / 2]],
            [box(0.032, 0.26, 0.02), 0x111317, [-0.1, 0.3, -0.134]],
            [box(0.032, 0.26, 0.02), 0x111317, [0.1, 0.3, -0.134]],
          ]),
    ],
    [
      [ball(0.138), h, [0, 0.13, 0.005], [1, 1.0, 1.05]],
      [ball(0.092), 0x8a5a40, [0, 0.1, -0.057]],
      [cap(0.034, 0.1), 0x0c0e12, [0, 0.135, -0.13], [1, 1, 0.8], [0, 0, Math.PI / 2]],
    ],
    thigh,
    thigh,
    shin,
    shin,
    boot,
    boot,
    up,
    up,
    fore,
    fore,
    o.axe
      ? [
          [rod(0.011, 0.62), 0x9aa3ad, [0, -0.31, 0]],
          [box(0.022, 0.024, 0.24), 0xc9ced4, [0, 0.01, -0.02]],
          [rod(0.006, 0.08), 0x111317, [0, -0.65, 0]],
        ]
      : [],
    [[box(0.075, 0.15, 0.014), 0x0b0d11]],
    o.sit
      ? [
          [box(0.7, 0.3, 0.36), 0xd8a21c, [0, 0.14, 0.08]],
          [box(0.05, 0.315, 0.375), 0x16181c, [-0.2, 0.14, 0.08]],
          [box(0.05, 0.315, 0.375), 0x16181c, [0.2, 0.14, 0.08]],
        ]
      : [],
  ]));
}
// Walkers can get in his way, so when they stop and go has dice of its own. What anybody does with his hands meanwhile is only looked at
const WAY = dice('walkers'),
  LUCK = dice('people'),
  R = range(LUCK),
  sm = x => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  },
  turn = a => Math.atan2(Math.sin(a), Math.cos(a));
// What people do with themselves. l and r: where the hands go, from the hips, right is +x and forward is -z. w: how far into it he is, u: seconds since he began
const HANG = [0.255, -0.015, -0.06],
  ACTS = {
    idle: () => ({}),
    hips: () => ({ l: [-0.2, 0.1, -0.05], r: [0.2, 0.1, -0.05], out: 1 }),
    onehip: () => ({ r: [0.2, 0.1, -0.05], out: 1 }),
    fold: () => ({ l: [0.1, 0.27, -0.2], r: [-0.1, 0.23, -0.22], lean: -0.03 }),
    warm: (u, p) => {
      const k = Math.sin(u * 17 + p.s) * 0.035 * sm(Math.sin(u * 1.1) * 2 + 1.4);
      return { l: [-0.035, 0.3, -0.29 + k], r: [0.035, 0.3, -0.29 - k], lean: 0.1, nod: -0.18 };
    },
    drink: (u, p, T) => {
      const k = sm(u / 0.9) * sm((T - u) / 0.8);
      return { r: [0.13 - 0.09 * k, 0.12 + 0.47 * k, -0.22 + 0.03 * k], nod: 0.32 * k, lean: -0.05 * k, prop: 1 };
    },
    talk: (u, p) => {
      const k = sm(Math.sin(u * 0.9 + p.s) * 3 - 0.6),
        q = sm(Math.sin(u * 0.7 + p.s * 2) * 3 - 1.2);
      return {
        l: [-0.23, 0.02 + 0.22 * q + Math.sin(u * 5) * 0.025 * q, -0.06 - 0.22 * q],
        r: [0.23, 0.02 + 0.24 * k + Math.sin(u * 5.7) * 0.03 * k, -0.06 - 0.24 * k],
        nod: Math.sin(u * 3.1) * 0.05 * sm(Math.sin(u * 0.6 + p.s)),
      };
    },
    knees: u => ({ l: [-0.15, -0.1, -0.33], r: [0.15, -0.1, -0.33], lean: 0.62 + Math.sin(u * 3.4) * 0.035, drop: 0.1, nod: 0.1 }),
    work: (u, p) => ({
      l: [-0.12 + Math.sin(u * 1.9) * 0.05, -0.16, -0.44],
      r: [0.12 + Math.sin(u * 2.7 + 1) * 0.07, -0.18 + Math.sin(u * 4.3) * 0.035, -0.45 + Math.sin(u * 2.3) * 0.05],
      lean: 0.72,
      drop: 0.3,
      nod: -0.06,
      busy: 1,
    }),
    clap: (u, p) => {
      const c = p.clapA;
      return {
        l: [-0.045 - c * 0.1, 0.34 - c * 0.02, -0.31],
        r: [0.045 + c * 0.1, 0.37 + c * 0.03, -0.3],
        lean: 0.03,
        nod: 0.04 + c * 0.02,
      };
    },
    high: (u, p) => {
      const c = p.clapA;
      return { l: [-0.05 - c * 0.12, 0.66, -0.27], r: [0.05 + c * 0.12, 0.68, -0.27], lean: -0.04, nod: 0.1 };
    },
    wave: (u, p, T) => {
      const k = sm(u / 0.5) * sm((T - u) / 0.5);
      return { r: [0.25 + 0.13 * k + Math.sin(u * 8.5) * 0.07 * k, -0.01 + 0.7 * k, -0.06 - 0.12 * k], nod: 0.05 * k };
    },
    thumb: (u, p, T) => {
      const k = sm(u / 0.45) * sm((T - u) / 0.5),
        n = Math.sin(Math.min(u, 1.4) * 9) * 0.03;
      return { r: [0.25 - 0.06 * k, -0.01 + (0.4 + n) * k, -0.06 - 0.36 * k], nod: Math.sin(Math.min(u, 1.6) * 8) * 0.08 * k };
    },
    film: (u, p) => ({ l: [-0.1, 0.28, -0.2], r: [0.045, 0.53 + Math.sin(u * 1.3) * 0.008, -0.36], lean: -0.03, prop: 1 }),
    point: (u, p, T) => {
      const k = sm(u / 0.5) * sm((T - u) / 0.5),
        a = clamp(p.look, -1, 1.1) - p.tw;
      return { r: [0.25 + (0.2 + Math.sin(a) * 0.47 - 0.25) * k, 0.44 * k, -0.06 - Math.max(0.2, Math.cos(a) * 0.47) * k] };
    },
  };
class Person {
  constructor(scene, suit, o = {}) {
    Object.assign(
      this,
      {
        s: LUCK() * 40,
        ph: LUCK() * 9,
        lit: 0,
        litT: LUCK(),
        yaw: 0,
        act: 'idle',
        u: 0,
        T: R(1, 6),
        look: 0,
        lookT: 0,
        hy: 0,
        hp: 0,
        tw: 0,
        lean: 0,
        drop: 0,
        nod: 0,
        sway: 0,
        prop: 0,
        out: 0,
        ax: o.axe ? 1 : 0,
        clapA: 0,
        clapP: 0,
        clapF: R(2.9, 3.7),
        seen: 0,
        met: 0,
        stops: 0,
        busyFeet: 0,
        size: R(0.95, 1.04),
        l: [-HANG[0], HANG[1], HANG[2]],
        r: [...HANG],
        keen: LUCK(),
      },
      o,
    );
    this.B = Array.from({ length: 16 }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      return b;
    });
    const g = (this.g = new THREE.SkinnedMesh(body(suit, o), mat));
    const up = THREE.Skeleton.prototype.update;
    g.bindMode = 'detached';
    g.bind(
      new THREE.Skeleton(
        this.B,
        this.B.map(() => new M4()),
      ),
      new M4(),
    );
    g.skeleton.update = function () {
      if (g.moved) {
        g.moved = false;
        up.call(this);
      }
    };
    g.moved = true;
    /* sent to the graphics card only when he has moved */ g.boundingSphere = new THREE.Sphere(new V3(0, 0.9, 0), 1.7);
    g.scale.setScalar(this.size);
    const sh = (this.sh = new THREE.Mesh(SHG, SHM.clone()));
    sh.renderOrder = 2;
    scene.add(g, sh);
    g.visible = sh.visible = false;
  }
  set(act, T) {
    this.act = act;
    this.u = 0;
    this.T = T;
  }
  bone(i, a, b, hint) {
    // point a limb from a to b
    const m = this.B[i].matrixWorld,
      y = q1.copy(a).sub(b).normalize(),
      z = q2.copy(hint).negate().addScaledVector(y, y.dot(hint)).normalize(),
      x = q3.crossVectors(y, z);
    m.makeBasis(x, y, z).setPosition(a);
  }
  limb(i, j, a, b, l1, l2, hint) {
    // two bones that bend towards the hint; returns where the far end got to
    const d = b.clone().sub(a),
      L = clamp(d.length(), 0.08, (l1 + l2) * 0.998),
      x = (l1 * l1 - l2 * l2 + L * L) / (2 * L),
      h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    d.normalize();
    const q = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(),
      k = a.clone().addScaledVector(d, x).addScaledVector(q, h),
      e = a.clone().addScaledVector(d, L);
    const f = i < 9 ? FWD : q.clone().negate();
    this.bone(i, a, k, f);
    this.bone(j, k, e, f);
    return e;
  }
  // put him together. feet: where the soles are, from his own position, in his own frame: [x, y, z, pitch]
  pose(dt, feet, slope, moving) {
    const A = ACTS[this.act](this.u, this, this.T),
      e = r => 1 - Math.exp(-dt * r),
      mix = (k, v, r) => (this[k] += ((v ?? 0) - this[k]) * e(r)),
      quick = /clap|high/.test(this.act) && this.u > 0.5 ? 26 : 9;
    const hang = s => [s * HANG[0], HANG[1] + Math.sin(this.ph * 1.1) * 0.004, HANG[2]],
      sw = moving ? this.swing * 0.15 : 0,
      L = A.l || (this.sit ? [-0.17, 0.02, -0.34] : hang(-1)),
      Q = A.r || (this.sit ? [0.17, 0.02, -0.34] : hang(1));
    if (moving) {
      if (!A.l) {
        L[2] += sw;
        L[1] += 0.03 + Math.abs(sw) * 0.15;
      }
      if (!A.r) {
        Q[2] -= sw;
        Q[1] += 0.03 + Math.abs(sw) * 0.15;
      }
    }
    for (let i = 0; i < 3; i++) {
      this.l[i] += (L[i] - this.l[i]) * e(quick);
      this.r[i] += (Q[i] - this.r[i]) * e(quick);
    }
    const breath = Math.sin(this.ph * 1.9),
      idleSway = moving || this.sit ? 0 : clamp(Math.sin(this.ph * 0.31 + this.s) * 3, -1, 1); // weight on one leg, then on the other
    mix('sway', idleSway * 0.045, 1.6);
    mix('lean', (A.lean || 0) + (moving ? 0.1 - slope * 0.3 : -slope * 0.08) + (this.sit ? 0.16 : 0), 4);
    mix('drop', (A.drop || 0) + (moving ? 0.035 + Math.max(0, -slope) * 0.1 : 0.012), 4);
    mix('nod', A.nod, 7);
    mix('prop', A.prop ? 1 : 0, 9);
    mix('out', A.out, 5);
    const lim = moving ? 0.35 : 0.75,
      look = this.look;
    mix('tw', clamp(look * 0.55, -lim, lim) + (moving ? this.swing * 0.06 : 0), 3.2);
    mix('hy', clamp(look - this.tw, -1.15, 1.15), 5.5);
    mix('hp', clamp(this.lookUp || 0, -0.35, 0.45), 4);
    // hips: over the feet, and never higher than both legs can reach
    const mx = (feet[0][0] + feet[1][0]) / 2,
      mz = (feet[0][2] + feet[1][2]) / 2;
    let y = HIP - this.drop + (moving ? Math.abs(this.swing) * -0.018 : 0),
      hx = (this.sit ? 0 : mx) + this.sway + (moving ? this.roll * 0.035 : 0),
      hz = this.sit ? 0.02 : mz * 0.55 + this.lean * 0.16 + this.drop * 0.3;
    if (this.sit) y = 0.43;
    else
      for (const f of feet) {
        const h = Math.min(0.6, Math.hypot(hx - f[0], hz - f[2]));
        y = Math.min(y, f[1] + ANK + 0.02 + Math.sqrt(0.822 * 0.822 - h * h));
      }
    this.hy0 = this.hy0 === undefined || dt > 0.5 ? y : this.hy0 + (y - this.hy0) * e(14);
    y = Math.min(this.hy0, y + 0.02);
    const hip = new V3(hx, y, hz),
      B = this.B;
    m1.makeRotationFromEuler(E1.set(-this.lean * 0.25, -this.tw * 0.25, -this.sway * 1.1, 'YXZ')).setPosition(hip);
    B[0].matrixWorld.copy(m1);
    m2.makeRotationFromEuler(E1.set(-this.lean, -this.tw, this.sway * 0.9, 'YXZ'))
      .scale(v1.set(1 + breath * 0.008, 1, 1 + breath * 0.014))
      .setPosition(hip);
    B[1].matrixWorld.copy(m2);
    m3.makeRotationFromEuler(E1.set(this.lean * 0.75 + this.nod + this.hp, -this.hy, -this.hy * 0.06, 'YXZ')).setPosition(
      v1.set(0, 0.6 + breath * 0.003, 0.01),
    );
    B[2].matrixWorld.multiplyMatrices(m2, m3);
    feet.forEach((f, i) => {
      const s = i ? 1 : -1,
        top = new V3(s * 0.095, -0.01, 0).applyMatrix4(m1),
        an = new V3(f[0], f[1] + ANK, f[2]);
      this.limb(3 + i, 5 + i, top, an, THIGH, SHIN, KNEE[i]);
      B[7 + i].matrixWorld.makeRotationFromEuler(E1.set(f[3], -s * 0.14, 0, 'YXZ')).setPosition(an);
    });
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        h = i ? this.r : this.l,
        sh = new V3(s * 0.205, 0.49 + breath * 0.004, 0).applyMatrix4(m2),
        to = new V3(...h).applyMatrix4(m2),
        hint = new V3(s * (0.55 + this.out * 1.2), -0.7 + this.out * 0.5, 0.55 + this.out * 0.3);
      const w = this.limb(9 + i, 11 + i, sh, to, UPA, FOA, hint);
      if (i) {
        // what he holds: an axe carried like a walking stick, or a phone or flask
        m3.copy(B[12].matrixWorld).setPosition(w);
        const free = moving || this.act === 'idle' ? 1 : 0;
        B[13].matrixWorld
          .makeRotationFromEuler(E1.set(0.18 + (moving ? this.swing * 0.25 : 0), 0, 0.05))
          .scale(v1.setScalar(this.axe ? 1 : 0))
          .setPosition(v2.copy(w).add(v1.set(0.02, -0.05, -0.02)));
        if (this.axe) {
          this.axW = (this.axW ?? 1) + (free - (this.axW ?? 1)) * e(6);
          if (this.axW < 0.98) {
            v2.set(0.17, 0.5, 0.4).applyMatrix4(m2);
            v1.setFromMatrixPosition(B[13].matrixWorld).lerp(v2, 1 - this.axW);
            const z = sm(Math.abs(this.axW * 2 - 1));
            B[13].matrixWorld
              .makeRotationFromEuler(E1.set(0.18 * this.axW - 0.1, 0, 0.05))
              .scale(v2.setScalar(Math.max(0.01, z)))
              .setPosition(v1);
          }
        } // stowed on the pack when he needs his hands
        B[14].matrixWorld
          .makeRotationFromEuler(E1.set(this.act === 'drink' ? 1.1 : 0, -this.tw - this.hy, 0, 'YXZ'))
          .scale(v1.setScalar(Math.max(0.001, sm(this.prop * 2 - 0.8))))
          .setPosition(v2.copy(w).add(v1.set(-0.02, 0.1, -0.05)));
      }
    }
    B[15].matrixWorld.identity();
    this.g.moved = true;
  }
}
const q1 = new V3(),
  q2 = new V3(),
  q3 = new V3(),
  v1 = new V3(),
  v2 = new V3(),
  m1 = new M4(),
  m2 = new M4(),
  m3 = new M4(),
  E1 = new THREE.Euler(),
  FWD = new V3(0, 0, -1),
  KNEE = [new V3(-0.12, 0, -1), new V3(0.12, 0, -1)];
// soft shadow lying on the snow, stretched away from the sun; y in the shape runs from the feet to the head
const SHG = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0),
  SHM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide,
    uniforms: { a: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float a;varying vec2 u;void main(){float w=mix(.26,.5,smoothstep(.05,.6,u.y))*(1.-.45*smoothstep(.8,.86,u.y));float s=smoothstep(w,w*.55,abs(u.x-.5))*smoothstep(0.,.05,u.y)*smoothstep(1.,.93,u.y);gl_FragColor=vec4(.10,.20,.40,s*a);}',
  });

// Everyone on the mountain. Who they are and where is in the mountain's file (people.who), in terms of its places:
//   walking the climbing route: suit, when ('day', 'morning' or left out for both), from: [place, metres past it], pace: m/s, up the hill if below 0, to: [place, metres past it]; inTrail: keeps to the trodden path; beside: metres to the right of the line;
//     follows: [place, metres]: walks down after the skier, if he starts no further down than that; said: { clip, above }: what the radio says about him, above that height
//   standing at a camp: suit, when, at: place, x, z: metres from its middle, face, and pack, sit or job
const WHEN = { day: false, morning: true };
export class People {
  constructor(scene) {
    const { climb, people } = MOUNTAIN;
    this.scene = scene;
    this.L = T.climb ?? (people.who.length ? T.line : null); // with no climbing route of their own they are on his line
    const along = climb ? DESCENTS.find(d => d.k === climb.places).places : DESCENTS[0].places;
    this.P = Object.fromEntries(along.map(p => [p.k, p]));
    this.trail = people.trail && this.L ? this.at(people.trail) : 0; // how far down there is a trodden trail
    this.list = [];
    this.claps = [];
    if (this.L) people.who.forEach(q => (q.at ? this.stand(q) : this.walk(q)));
    for (const [d, e] of ends()) this.welcome(d, e);
    for (const p of this.list)
      if (!p.v)
        p.pal = this.list
          .filter(q => q !== p && !q.v && q.am === p.am && Math.hypot(q.x - p.x, q.z - p.z) < 7)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  }
  // how far down the climbing route a place is
  at([k, more]) {
    return progress(this.P[k].x, this.P[k].z, this.L).d + more;
  }
  add(suit, o) {
    this.list.push(new Person(this.scene, suit, o));
  }
  walk({ suit, when, from, pace, to, inTrail, follows, said, beside = 0 }) {
    this.add(suit, {
      am: WHEN[when] ?? null,
      d0: this.at(from),
      v: pace,
      axe: true,
      beside,
      off: beside,
      wide: inTrail || follows ? 0 : 0.8, // so much from side to side they may be
      end: to ? this.at(to) : pace > 0 ? this.L.len - 60 : 40,
      follows: follows && this.at(follows),
      said,
    });
  }
  stand({ suit, when, at, x, z, face, pack, sit, job }) {
    const { tx, tz } = this.P[at];
    this.add(suit, { am: WHEN[when] ?? null, x: tx + x, z: tz + z, face, v: 0, pack: !!pack, sit, job });
  }
  // the welcome at the end of a descent: people line both sides of the last few metres, and a few wait behind the spot where he stops. [metres past that spot, metres to the right]
  welcome(day, end) {
    [
      ['red', -23, -3.6],
      ['dark', -20, 3.7],
      ['blue', -16, 3.1],
      ['yellow', -14, -3.6],
      ['orange', -10, -2.9],
      ['red', -9.5, 3.3],
      ['dark', -6, -3.2],
      ['blue', -5, 2.8],
      ['orange', -3.4, 3.7],
      ['yellow', -1.5, -2.9],
      ['red', 0.4, 3.0],
      ['blue', 3.4, -2.9],
      ['dark', 4.6, -1.2],
      ['orange', 4.9, 0.8],
      ['red', 3.6, 2.5],
    ].forEach(([s, a, b], i) => {
      if (day.crowd === 'small' && i % 2) return;
      const u = end.ux,
        w = end.uz,
        X = u * a - w * b,
        Z = w * a + u * b,
        t = a - 9;
      this.add(s, {
        am: null,
        x: end.tx + X,
        z: end.tz + Z,
        face: Math.atan2(u * t - X, -(w * t - Z)),
        v: 0,
        pack: false,
        crowd: true,
        end,
        sit: i === 3 || i === 8,
      });
    });
  }
  // everyone back to where they belong. place: where the skier starts
  reset(am, place) {
    const d = this.L ? progress(place.x, place.z, this.L).d : 0,
      out = DAY.people !== false; // on some days there is nobody on the climbing route
    for (const p of this.list) {
      p.on = (p.am === null || p.am === am) && (p.crowd ? p.end === END : out);
      p.d = p.d0;
      if (!p.v) {
        p.x0 ??= p.x;
        p.z0 ??= p.z;
        p.x = p.x0;
        p.z = p.z0;
      }
      p.wait = 0;
      p.litT = 0;
      p.met = 0;
      p.cue = undefined;
      p.stops = 0;
      p.s = LUCK() * 40;
      p.ph = LUCK() * 9;
      p.clapF = R(2.9, 3.7);
      p.keen = WAY();
      p.go = range(WAY)(12, 40);
      if (p.wide) p.off = p.beside + (WAY() - 0.5) * p.wide;
      p.seen = 0;
      p.y = null;
      p.ft = null;
      p.set('idle', R(1, 6));
      if (p.follows) {
        p.d = d < 12 ? 0 : Math.max(0, d - 70 - d * 0.12);
        p.wait = d < 12 ? 14 : 0;
        p.on = p.on && d < p.follows;
      } // he is on foot, so the further down you start the further back he is
      else if (p.v && Math.abs(p.d - d) < 25) p.d += p.v > 0 ? 45 : -45;
      if (!p.on) p.g.visible = p.sh.visible = false;
    }
  }
  // high up everyone treads in the same path, as in the film. How far that is to the right of the climbing line at a point d along it, and how high its floor lies above the ground
  path(d) {
    const { L } = this,
      S = 0.5,
      out = (this.pw ||= { o: 0, y: 0 });
    if (!T.ridge?.tread) {
      this.way = [
        [0, 0],
        [0, 0],
      ]; // no measured path: he just wanders a little about the line
      this.wayEnd = 0;
    }
    if (!this.way) {
      const R = T.ridge.tread,
        W = (this.way = []),
        n = R.length;
      let k = 0;
      let near = 1e9;
      for (let q = 0, z = progress(R[n - 1][0], R[n - 1][2], L).d + 20; q < z; q += 0.25) {
        const a = along(q, L),
          g = Math.hypot(a[0] - R[n - 1][0], a[1] - R[n - 1][2]);
        if (g < near) {
          near = g;
          this.wayEnd = q;
        }
      }
      for (let q = 0; q <= this.wayEnd; q += S) {
        const a = along(q, L),
          b = along(q + 3, L),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          fx = (b[0] - a[0]) / l,
          fz = (b[1] - a[1]) / l;
        let best = 1e9,
          j = k;
        for (let i = k; i < Math.min(n, k + 90); i++) {
          const g = Math.abs((R[i][0] - a[0]) * fx + (R[i][2] - a[1]) * fz) + 0.02 * Math.hypot(R[i][0] - a[0], R[i][2] - a[1]);
          if (g < best) {
            best = g;
            j = i;
          }
        }
        k = Math.max(0, j - 12);
        const r = R[j];
        W.push([(r[2] - a[1]) * fx - (r[0] - a[0]) * fz, Math.max(0, r[1] - height(r[0], r[2], 1))]);
      }
    }
    const W = this.way,
      i = clamp(d / S, 0, W.length - 1.001),
      j = Math.floor(i),
      f = i - j,
      past = sm(clamp((d - this.wayEnd) / 7, 0, 1));
    out.o = (W[j][0] * (1 - f) + W[j + 1][0] * f) * (1 - past) + Math.sin(d * 0.11) * 0.35 * past * clamp((this.trail + 8 - d) / 8, 0, 1);
    out.y = (W[j][1] * (1 - f) + W[j + 1][1] * f) * clamp(1 + (this.wayEnd - d) * 2, 0, 1);
    return out;
  }
  // what goes by for them, and then how they look from cam
  step(dt, s, cam, sun, active) {
    const hit = this.go(dt, s, active);
    this.show(dt, s, cam, sun);
    return hit;
  }
  // A step of the run. Says so if he has run into somebody. active: he can. Nothing in it goes by where the camera is, but for people far away from him
  go(dt, s, active) {
    let hit = null;
    this.near = null;
    if (active && s.speed > 2)
      for (const q of tents)
        if (Math.hypot(q[0] - s.p.x, q[1] - s.p.z) < q[2] && Math.abs(height(q[0], q[1], 1) - s.p.y) < 2.5) hit = 'You skied into a tent';
    for (const p of this.list) {
      if (!p.on) continue;
      let x,
        z,
        moving = 0;
      p.ph += dt;
      p.u += dt;
      if (p.v) {
        const w = Math.sign(p.v),
          left = (p.end - p.d) * w;
        if (active && p.wait > 0) p.wait -= dt;
        if (active && p.stops > 0) p.stops -= dt;
        const st = this.stride(p),
          both = st.every(q => q < 0.62),
          halt = left <= 0 || p.wait > 0 || p.stops > 0;
        moving = halt && both ? 0 : 1; // he finishes the step he is on, then stands with both feet down
        if (active && moving) {
          const sw = Math.max(...st.map(q => (q > 0.62 ? Math.sin(((q - 0.62) / 0.38) * Math.PI) : 0)));
          p.d += p.v * (0.76 + 1.0 * sw) * dt;
          if ((p.go -= dt) < 0 && !p.stops) {
            p.go = range(WAY)(18, 45);
            p.stops = range(WAY)(3.5, 7);
            p.set(LUCK() < (w < 0 ? 0.65 : 0.3) ? 'knees' : LUCK() < 0.5 ? 'onehip' : 'idle', p.stops - 0.8);
          }
        } // a moment to get his breath back
        const a = along(p.d, this.L),
          b = along(p.d + 3, this.L),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          W = this.path(p.d),
          off = p.off + W.o;
        p.up = W.y;
        x = a[0] - ((b[1] - a[1]) / l) * off;
        z = a[1] + ((b[0] - a[0]) / l) * off;
        p.face = Math.atan2(w * (b[0] - a[0]), -w * (b[1] - a[1]));
      } else {
        x = p.x;
        z = p.z;
      }
      const ds = Math.hypot(x - s.p.x, z - s.p.z);
      Object.assign(p, { X: x, Z: z, moving });
      const far = Math.min(ds, p.dc ?? 0); // dc: from the camera, when he was last drawn
      p.stands = far < 700;
      if (far > 1600) continue;
      if (p.stands || !p.y) p.y = height(x, z, 1) + (p.up || 0);
      const y = p.y;
      if (p.crowd && !p.sit && ds < 1.7) {
        const k = (Math.min(1, dt * 7) * (1.75 - ds)) / (ds || 1);
        p.x += (x - s.p.x) * k;
        p.z += (z - s.p.z) * k;
      }
      /* they step out of his way */ if (active && !p.crowd && ds < 1.0 && Math.abs(y - s.p.y) < 2 && s.speed > 4)
        hit = 'You ran into a climber';
      if (p.v && !p.follows && ds > 25 && ds < 130) this.near = p;
      const e = p.seen ? turn(p.face - p.yaw) : 0;
      p.yaw = p.seen ? p.yaw + e * Math.min(1, dt * 3) : p.face;
      p.seen = 1;
      this.mind(p, dt, x, y, z, ds, s, moving, active || p.crowd);
    }
    return hit;
  }
  // for each picture
  show(dt, s, cam, sun) {
    for (const p of this.list) {
      if (!p.on) continue;
      const { X: x, Z: z, moving } = p,
        dc = (p.dc = Math.hypot(x - cam.x, z - cam.z)),
        vis = dc < 1600;
      p.g.visible = vis;
      p.sh.visible = vis && dc < 500;
      if (!vis) continue;
      if (!p.y || (dc < 700 && !p.stands)) p.y = height(x, z, 1) + (p.up || 0); // the camera has only just come to him
      const y = p.y;
      let slope = 0;
      p.g.position.set(x, y - 0.02, z);
      p.g.rotation.set(0, -p.yaw, 0);
      if (dc < 60 || (p.skip = (p.skip || 0) + dt) > (dc < 250 ? 0.05 : 0.25)) {
        const h = dc < 60 ? dt : p.skip;
        p.skip = 0;
        const c = Math.cos(p.yaw),
          n = Math.sin(p.yaw),
          loc = (X, Y, Z, r) => [((X - x) * c + (Z - z) * n) / p.size, (Y - y + 0.02) / p.size, ((Z - z) * c - (X - x) * n) / p.size, r];
        let feet; // far away he moves in coarser steps, which nobody can see
        if (p.v) {
          const F = this.steps(p);
          slope = F.slope;
          feet = F.map(f => loc(...f));
        } else {
          // standing: the feet stay put until he has turned well away from them, then he shuffles round
          const put = yw =>
            [-1, 1].map(q => {
              const o = p.sit ? 0.15 : 0.125,
                fz = p.sit ? -0.44 : Math.sin(p.s * (q + 3)) * 0.055,
                X = x + Math.cos(yw) * o * q - Math.sin(yw) * fz,
                Z = z + Math.sin(yw) * o * q + Math.cos(yw) * fz;
              return [X, height(X, Z, 1), Z, 0];
            });
          if (!p.ft) {
            p.ft = put(p.yaw);
            p.fy = p.yaw;
            p.fx = x;
            p.fz = z;
            p.tu = 1;
          }
          if (p.tu >= 1 && (Math.abs(turn(p.yaw - p.fy)) > 0.38 || Math.hypot(x - p.fx, z - p.fz) > 0.22)) {
            p.fx = x;
            p.fz = z;
            p.f0 = p.ft;
            p.ft = put(p.yaw + turn(p.face - p.yaw) * 0.5);
            p.fy = p.yaw + turn(p.face - p.yaw) * 0.5;
            p.tu = 0;
          }
          p.tu = Math.min(1, p.tu + h / 0.8);
          feet = p.ft.map((f, i) => {
            const k = p.tu >= 1 ? 1 : clamp(p.tu * 2 - i, 0, 1),
              q = sm(k),
              g = p.f0?.[i] || f;
            return loc(g[0] + (f[0] - g[0]) * q, g[1] + (f[1] - g[1]) * q + Math.sin(k * Math.PI) * 0.07, g[2] + (f[2] - g[2]) * q, 0);
          });
        }
        p.pose(Math.min(h, 0.3), feet, slope, moving);
      }
      if (p.sh.visible) {
        if ((p.litT -= dt) <= 0) {
          p.litT = 1.5;
          const l = Math.hypot(sun.x, sun.z) || 1;
          let lit = sun.y > 0.02 ? 1 : 0;
          for (let t = 12; lit && t < 7000; t *= 1.35)
            if (base(x + (sun.x / l) * t, z + (sun.z / l) * t) > y + 1.5 + (sun.y / l) * t) lit = 0;
          p.litW = lit;
        }
        p.lit += ((p.litW || 0) - p.lit) * Math.min(1, dt * 2);
        const l = Math.hypot(sun.x, sun.z) || 1,
          dx = -sun.x / l,
          dz = -sun.z / l;
        let t = clamp((1.75 * l) / Math.max(sun.y, 0.05), 0.8, 9);
        const hy = height(x + dx * t, z + dz * t, 1);
        const tl = t;
        t = clamp(1.75 / Math.max(0.12, sun.y / l + (hy - y) / tl), 0.6, 11);
        const f = new V3(dx * t, height(x + dx * t, z + dz * t, 1) - y, dz * t),
          L2 = f.length();
        f.normalize();
        const r = new V3().crossVectors(f, UP).normalize(),
          n = new V3().crossVectors(r, f);
        p.sh.matrixAutoUpdate = false;
        p.sh.matrix.makeBasis(r.multiplyScalar(0.8), f.clone().multiplyScalar(L2), n).setPosition(x, y + 0.05, z);
        p.sh.matrixWorldNeedsUpdate = true;
        p.sh.material.uniforms.a.value = p.lit * 0.5 * clamp(1 - dc / 500, 0, 1);
      }
    }
  }
  // where each foot is in its stride, 0 to 1; the last .38 is in the air. It comes from how far he has walked, so a planted foot never slides
  stride(p) {
    p.len ??= (p.v < 0 ? 0.66 : 0.74) + Math.abs(p.v) * 0.22;
    const D = (p.d * Math.sign(p.v)) / p.len;
    return [0, 0.5].map(o => {
      const q = D + o;
      return q - Math.floor(q);
    });
  }
  steps(p) {
    const w = Math.sign(p.v),
      D = (p.d * w) / p.len,
      q = this.stride(p),
      out = [],
      at = (D, i) => {
        const d = D * p.len * w,
          a = along(d, this.L),
          b = along(d + 3 * w, this.L),
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          fx = (b[0] - a[0]) / l,
          fz = (b[1] - a[1]) / l,
          W = this.path(d),
          o = (p.off + W.o) * w + (i ? 0.1 : -0.1),
          X = a[0] - fz * o,
          Z = a[1] + fx * o;
        return [X, height(X, Z, 1) + W.y, Z, fx, fz];
      };
    for (const i of [0, 1]) {
      const n = Math.floor(D + i * 0.5) - i * 0.5 + 0.31,
        A = at(n, i),
        k = clamp((q[i] - 0.62) / 0.38, 0, 1);
      if (!k) {
        out.push([A[0], A[1], A[2], Math.atan2(height(A[0] + A[3] * 0.2, A[2] + A[4] * 0.2, 1) - height(A[0], A[2], 1), 0.2)]);
        continue;
      }
      const B = at(n + 1, i),
        e = sm(k),
        sl = Math.atan2(B[1] - A[1], p.len);
      out.push([
        A[0] + (B[0] - A[0]) * e,
        A[1] + (B[1] - A[1]) * e + Math.sin(k * Math.PI) * (0.09 + Math.max(0, sl) * 0.14),
        A[2] + (B[2] - A[2]) * e,
        sl - 0.55 * Math.sin(Math.min(1, k * 1.6) * Math.PI) * (k < 0.625 ? 1 : 0) + 0.22 * Math.sin(Math.max(0, k - 0.5) * 2 * Math.PI),
      ]);
    }
    const a = at(D - 0.3, 0),
      b = at(D + 0.3, 0);
    out.slope = clamp((b[1] - a[1]) / (0.6 * p.len), -1, 1);
    p.swing = Math.sin((q[0] - 0.81) * Math.PI * 2 + Math.PI / 2);
    p.roll = Math.cos((q[0] - 0.3) * Math.PI * 2) * -1;
    return out;
  }
  // what he looks at and what he does about it
  mind(p, dt, x, y, z, ds, s, moving, awake) {
    const own = range(p.v ? WAY : LUCK), // how long he stops for him
      near = p.crowd ? 170 : p.v ? 24 : 38,
      see = awake && ds < near && !(p.act === 'work' && ds > 16),
      to = (X, Z) => turn(Math.atan2(X - x, -(Z - z)) - p.yaw);
    if (awake && p.met > 0 && ds > near * 1.6) p.met -= dt; // forgets him a while after he has gone
    if (see && p.met <= 0) {
      p.met = 14;
      p.cue = own(0.1, 1.1);
    }
    if (awake && p.cue !== undefined && (p.cue -= dt) < 0) {
      p.cue = undefined;
      const k = p.keen,
        a = k < 0.46 ? 'clap' : k < 0.5 && !p.sit ? 'high' : k < 0.7 ? 'wave' : k < 0.82 ? 'thumb' : k < 0.92 && !p.v ? 'film' : '';
      if (a) {
        const T = { clap: own(3, 6), high: own(2.2, 3.6), wave: own(1.7, 2.6), thumb: 2.2, film: own(6, 11) }[a];
        p.set(a, T);
        if (p.v) p.stops = Math.max(p.stops, T + 0.8);
      } else {
        if (p.v) p.stops = Math.max(p.stops, 2.5);
        p.set(p.v || p.sit ? 'idle' : 'hips', 4);
      }
    }
    if (p.u > p.T) {
      const c = p.crowd && see;
      let a = 'idle',
        T = R(3, 8);
      const r = LUCK();
      if (c) {
        a = r < 0.55 ? 'clap' : r < 0.6 && !p.sit ? 'high' : r < 0.7 ? 'wave' : r < 0.84 ? 'film' : 'idle';
        T = a === 'wave' ? 2.4 : a === 'high' ? 2.5 : a === 'idle' ? 1.5 : R(3, 7);
      } else if (p.v) a = 'idle';
      else if (p.act !== 'idle' && !p.job && r < 0.5) T = R(1.5, 4);
      else if (p.job && r < 0.75) {
        a = 'work';
        T = R(7, 16);
      } else if (p.pal && r < 0.42) {
        a = 'talk';
        T = R(5, 11);
        if (p.pal.act === 'talk') {
          a = r < 0.2 ? 'fold' : 'idle';
        }
      } else if (r < 0.54) {
        a = 'warm';
        T = R(3, 6);
      } else if (r < 0.66 && !p.sit) {
        a = 'hips';
        T = R(5, 10);
      } else if (r < 0.76) {
        a = 'fold';
        T = R(6, 12);
      } else if (r < 0.86) {
        a = 'drink';
        T = R(3.4, 4.6);
      }
      p.set(a, T);
    }
    // clapping: hands come together fast and part a little slower, and the pace wanders
    if (p.act === 'clap' || p.act === 'high') {
      const q = p.clapP;
      p.clapP += dt * p.clapF * (1 + 0.1 * Math.sin(p.ph * 1.7));
      const f = p.clapP % 1;
      p.clapA = f < 0.62 ? Math.sin(((f / 0.62) * Math.PI) / 2) : Math.cos((((f - 0.62) / 0.38) * Math.PI) / 2);
      if (awake && p.u > 0.6 && Math.floor(p.clapP) > Math.floor(q) && ds < 90) this.claps.push(1 / (1 + (ds / 7) ** 2));
    } else p.clapA *= Math.exp(-dt * 6);
    // where the eyes go: to the skier, to a friend, to his work, or about
    if (see) {
      p.look = to(s.p.x, s.p.z);
      p.lookUp = Math.atan2(s.p.y - y, Math.max(3, ds));
      if (!p.v && !p.sit && Math.abs(p.look) > 0.9) p.face = p.yaw + p.look * 0.7;
      else if (!p.v) p.face = p.yaw + turn(p.face - p.yaw) * Math.exp(-dt);
    } else if ((p.lookT -= dt) < 0) {
      p.lookT = R(1.2, 4.5);
      const pal = p.pal && LUCK() < (p.act === 'talk' || p.pal.act === 'talk' ? 0.85 : 0.3);
      p.look = p.act === 'work' ? R(-0.15, 0.15) : pal ? clamp(to(p.pal.x, p.pal.z), -1.3, 1.3) : moving ? R(-0.35, 0.35) : R(-1, 1);
      p.lookUp = moving ? -0.22 : R(-0.12, 0.16);
      if (pal && !p.sit && Math.abs(to(p.pal.x, p.pal.z)) > 1) p.face = p.yaw + to(p.pal.x, p.pal.z) * 0.75;
    }
  }
}
// the trodden trail down from the summit: a line of boot prints in the snow
export function bootTrack(scene, crew) {
  const L = crew.trail ? T.climb : T.line, // with no trail of others, only his own steps, up the last of the way to the top
    n = !crew.trail && PLACES[0].foot ? 0 : Math.floor((crew.trail || 45) / 0.42), // along a crest nobody went before him
    G = new THREE.Group(),
    NB = 600,
    all = [];
  // in short lengths, so only those in view and near enough to see are drawn
  const put = (i, ...a) => {
    const k = (i / NB) | 0;
    all[k] ??= new Stamps(Math.min(NB, n - k * NB));
    if (a.length) all[k].set(i % NB, ...a);
    else all[k].clear(i % NB);
  };
  const h = (x, z) => height(x, z, 1),
    rnd = i => {
      const s = Math.sin(i * 91.7) * 43758.5;
      return s - Math.floor(s);
    };
  if (crew.trail) crew.path(0);
  const from = crew.trail ? crew.wayEnd - 0.3 : 1.2;
  for (let i = 0; i < n; i++) {
    const d = 1.5 + i * 0.42;
    if (d < from) {
      put(i);
      continue;
    }
    const a = along(d, L),
      b = along(d + 3, L),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      fx = (b[0] - a[0]) / l,
      fz = (b[1] - a[1]) / l,
      o = (i % 2 ? 0.17 : -0.17) + (rnd(i) - 0.5) * 0.28 + (crew.trail ? crew.path(d).o : 0.9 * Math.sin(d / 9)),
      x = a[0] - fz * o,
      z = a[1] + fx * o,
      y = h(x, z),
      f = new V3(fx, h(x + fx * 0.5, z + fz * 0.5) - y, fz),
      r = new V3(-fz, h(x - fz * 0.5, z + fx * 0.5) - y, fx);
    f.y *= 2;
    r.y *= 2;
    const soft = softAt(x, z) + rnd(i + 5) * 0.25;
    put(
      i,
      soft > 0.3 ? 'hole' : 'boot',
      (i * 7) >> 1,
      x,
      y + 0.035,
      z,
      f,
      r,
      0.03 + 0.12 * Math.min(1, soft) + 0.02 * rnd(i + 9),
      i % 2 ? 1 : -1,
    );
  }
  for (const b of all) {
    b.computeBoundingSphere();
    b.matrixAutoUpdate = false;
    G.add(b);
  }
  G.step = p => {
    for (const b of all) b.visible = b.boundingSphere.distanceToPoint(p) < 700;
  };
  scene.add(G);
  return G;
}
