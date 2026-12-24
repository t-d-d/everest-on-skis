// Everyone else on the mountain. Who is where depends on the time of day, and they walk at a real climber's pace.
import * as THREE from 'three';
import { T, along, progress, height, base } from './core.js';
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), M4 = THREE.Matrix4, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// join simple shapes into one mesh with colours baked in: [geometry, colour, position, scale, rotation], bone by bone, so a whole person is drawn in one go
function merge(bones) {
  const P = [], N = [], C = [], I = [], W = [], X = [], c = new THREE.Color(), v = new V3(), nm = new THREE.Matrix3();
  bones.forEach((list, bone) => { for (const [g0, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]] of list) {
    const g = g0, at = P.length / 3, m = new M4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s)); nm.getNormalMatrix(m); c.set(col);
    for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); I.push(bone, 0, 0, 0); W.push(1, 0, 0, 0); } for (const i of g.index.array) X.push(at + i);
  } });
  const o = new THREE.BufferGeometry(); o.setIndex(X); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); o.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); return o;
}
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 9), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = r => new THREE.SphereGeometry(r, 12, 9), rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 5);
const SUITS = { dawa: [0xe9a50f, 0xa52a14, 0xe9a50f, 0x14161a, 0xc9ccd0], red: [0xc92a1c, 0xc92a1c, 0xc92a1c, 0x16181c, 0x2a2d33], orange: [0xe0601a, 0x23262c, 0xe0601a, 0x16181c, 0x3a3f46], dark: [0x20242b, 0x16181c, 0x20242b, 0x111317, 0x9a2f22], blue: [0x1d5fae, 0x20242b, 0x1d5fae, 0x16181c, 0xd05a1c], yellow: [0xe2b018, 0x20242b, 0xe2b018, 0x16181c, 0x2c5f3a] };
const cache = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
// bones: 0 hips, 1 chest, 2 head, 3 4 thighs, 5 6 shins, 7 8 boots, 9 10 upper arms, 11 12 forearms and gloves, 13 ice axe, 14 phone or flask, 15 what he sits on. Limbs hang down from their joint
const HIP = .91, THIGH = .42, SHIN = .41, ANK = .09, UPA = .27, FOA = .26;
function body(k, o) {
  const key = k + (o.pack !== false) + !!o.axe + !!o.sit; if (cache[key]) return cache[key]; const [a, b, h, d, p] = SUITS[k];
  const thigh = [[cap(.104, .27), b, [0, -.19, -.005], [1, 1, 1.05]]], shin = [[cap(.084, .25), b, [0, -.16, 0]], [cap(.090, .05), d, [0, -.33, 0]]], boot = [[box(.118, .09, .30), d, [0, -.045, -.055]], [cap(.062, .05), d, [0, .02, .01]]], up = [[cap(.077, .17), a, [0, -.12, 0]]], fore = [[cap(.064, .15), a, [0, -.11, 0]], [ball(.062), d, [0, -.29, 0], [.8, 1.25, 1]], [cap(.018, .04), d, [0, -.27, -.05], [1, 1, 1], [.5, 0, 0]]];
  return cache[key] = merge([
    [[cap(.162, .08), b, [0, .02, 0], [1.12, 1, .92]], [new THREE.TorusGeometry(.178, .014, 5, 16), 0x111317, [0, .09, 0], [1.1, .86, 1], [Math.PI / 2, 0, 0]]],
    [[cap(.188, .26), a, [0, .30, 0], [1.12, 1, .84]], [cap(.095, .05), a, [0, .54, .01]], ...(o.pack === false ? [] : [[cap(.135, .26), p, [0, .36, .20], [1.1, 1, .85]], [cap(.075, .2), 0xd8dbe0, [0, .59, .20], [1, 1, 1], [0, 0, Math.PI / 2]], [box(.032, .26, .02), 0x111317, [-.10, .30, -.134]], [box(.032, .26, .02), 0x111317, [.10, .30, -.134]]])],
    [[ball(.138), h, [0, .13, .005], [1, 1.0, 1.05]], [ball(.092), 0x8a5a40, [0, .10, -.057]], [cap(.034, .10), 0x0c0e12, [0, .135, -.130], [1, 1, .8], [0, 0, Math.PI / 2]]],
    thigh, thigh, shin, shin, boot, boot, up, up, fore, fore,
    o.axe ? [[rod(.011, .62), 0x9aa3ad, [0, -.31, 0]], [box(.022, .024, .24), 0xc9ced4, [0, .01, -.02]], [rod(.006, .08), 0x111317, [0, -.65, 0]]] : [],
    [[box(.075, .15, .014), 0x0b0d11]],
    o.sit ? [[box(.70, .30, .36), 0xd8a21c, [0, .14, .08]], [box(.05, .315, .375), 0x16181c, [-.20, .14, .08]], [box(.05, .315, .375), 0x16181c, [.20, .14, .08]]] : []]);
}
const R = (a, b) => a + Math.random() * (b - a), sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, turn = a => Math.atan2(Math.sin(a), Math.cos(a)), DOWN = new V3(0, -1, 0), ONE = new V3(1, 1, 1);
// What people do with themselves. l and r: where the hands go, from the hips, right is +x and forward is -z. w: how far into it he is, u: seconds since he began
const HANG = [.255, -.015, -.06], ACTS = {
  idle: () => ({}),
  hips: () => ({ l: [-.20, .10, -.05], r: [.20, .10, -.05], out: 1 }),
  onehip: () => ({ r: [.20, .10, -.05], out: 1 }),
  fold: () => ({ l: [.10, .27, -.20], r: [-.10, .23, -.22], lean: -.03 }),
  warm: (u, p) => { const k = Math.sin(u * 17 + p.s) * .035 * sm(Math.sin(u * 1.1) * 2 + 1.4); return { l: [-.035, .30, -.29 + k], r: [.035, .30, -.29 - k], lean: .10, nod: -.18 }; },
  drink: (u, p, T) => { const k = sm(u / .9) * sm((T - u) / .8); return { r: [.13 - .09 * k, .12 + .47 * k, -.22 + .03 * k], nod: .32 * k, lean: -.05 * k, prop: 1 }; },
  talk: (u, p) => { const k = sm(Math.sin(u * .9 + p.s) * 3 - .6), q = sm(Math.sin(u * .7 + p.s * 2) * 3 - 1.2); return { l: [-.23, .02 + .22 * q + Math.sin(u * 5) * .025 * q, -.06 - .22 * q], r: [.23, .02 + .24 * k + Math.sin(u * 5.7) * .03 * k, -.06 - .24 * k], nod: Math.sin(u * 3.1) * .05 * sm(Math.sin(u * .6 + p.s)) }; },
  knees: u => ({ l: [-.15, -.10, -.33], r: [.15, -.10, -.33], lean: .62 + Math.sin(u * 3.4) * .035, drop: .10, nod: .10 }),
  work: (u, p) => ({ l: [-.12 + Math.sin(u * 1.9) * .05, -.16, -.44], r: [.12 + Math.sin(u * 2.7 + 1) * .07, -.18 + Math.sin(u * 4.3) * .035, -.45 + Math.sin(u * 2.3) * .05], lean: .72, drop: .30, nod: -.06, busy: 1 }),
  clap: (u, p) => { const c = p.clapA; return { l: [-.045 - c * .10, .34 - c * .02, -.31], r: [.045 + c * .10, .37 + c * .03, -.30], lean: .03, nod: .04 + c * .02 }; },
  high: (u, p) => { const c = p.clapA; return { l: [-.05 - c * .12, .66, -.27], r: [.05 + c * .12, .68, -.27], lean: -.04, nod: .10 }; },
  wave: (u, p, T) => { const k = sm(u / .5) * sm((T - u) / .5); return { r: [.25 + .13 * k + Math.sin(u * 8.5) * .07 * k, -.01 + .70 * k, -.06 - .12 * k], nod: .05 * k }; },
  thumb: (u, p, T) => { const k = sm(u / .45) * sm((T - u) / .5), n = Math.sin(Math.min(u, 1.4) * 9) * .03; return { r: [.25 - .06 * k, -.01 + (.40 + n) * k, -.06 - .36 * k], nod: Math.sin(Math.min(u, 1.6) * 8) * .08 * k }; },
  film: (u, p) => ({ l: [-.10, .28, -.20], r: [.045, .53 + Math.sin(u * 1.3) * .008, -.36], lean: -.03, prop: 1 }),
  point: (u, p, T) => { const k = sm(u / .5) * sm((T - u) / .5), a = clamp(p.look, -1, 1.1) - p.tw; return { r: [.25 + (.20 + Math.sin(a) * .47 - .25) * k, .44 * k, -.06 - Math.max(.2, Math.cos(a) * .47) * k] }; }
};
class Person {
  constructor(scene, suit, o = {}) {
    Object.assign(this, { s: Math.random() * 40, ph: Math.random() * 9, lit: 0, litT: Math.random(), yaw: 0, act: 'idle', u: 0, T: R(1, 6), look: 0, lookT: 0, hy: 0, hp: 0, tw: 0, lean: 0, drop: 0, nod: 0, sway: 0, prop: 0, out: 0, ax: o.axe ? 1 : 0, clapA: 0, clapP: 0, clapF: R(2.9, 3.7), seen: 0, met: 0, stops: 0, busyFeet: 0, size: R(.95, 1.04), l: [-HANG[0], HANG[1], HANG[2]], r: [...HANG], keen: Math.random() }, o);
    this.B = Array.from({ length: 16 }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; return b; }); const g = this.g = new THREE.SkinnedMesh(body(suit, o), mat); const up = THREE.Skeleton.prototype.update; g.bindMode = 'detached'; g.bind(new THREE.Skeleton(this.B, this.B.map(() => new M4())), new M4()); g.skeleton.update = function () { if (g.moved) { g.moved = false; up.call(this); } }; g.moved = true; /* sent to the graphics card only when he has moved */ g.boundingSphere = new THREE.Sphere(new V3(0, .9, 0), 1.7); g.scale.setScalar(this.size);
    const sh = this.sh = new THREE.Mesh(SHG, SHM.clone()); sh.renderOrder = 2; scene.add(g, sh); g.visible = sh.visible = false;
  }
  set(act, T) { this.act = act; this.u = 0; this.T = T; }
  bone(i, a, b, hint) { // point a limb from a to b
    const m = this.B[i].matrixWorld, y = q1.copy(a).sub(b).normalize(), z = q2.copy(hint).negate().addScaledVector(y, y.dot(hint)).normalize(), x = q3.crossVectors(y, z); m.makeBasis(x, y, z).setPosition(a);
  }
  limb(i, j, a, b, l1, l2, hint) { // two bones that bend towards the hint; returns where the far end got to
    const d = b.clone().sub(a), L = clamp(d.length(), .08, (l1 + l2) * .998), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); d.normalize(); const q = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(), k = a.clone().addScaledVector(d, x).addScaledVector(q, h), e = a.clone().addScaledVector(d, L);
    const f = i < 9 ? FWD : q.clone().negate(); this.bone(i, a, k, f); this.bone(j, k, e, f); return e;
  }
  // put him together. feet: where the soles are, from his own position, in his own frame: [x, y, z, pitch]
  pose(dt, feet, slope, moving) {
    this.u += dt; const A = ACTS[this.act](this.u, this, this.T), e = r => 1 - Math.exp(-dt * r), mix = (k, v, r) => this[k] += ((v ?? 0) - this[k]) * e(r), quick = /clap|high/.test(this.act) && this.u > .5 ? 26 : 9;
    const hang = s => [s * HANG[0], HANG[1] + Math.sin(this.ph * 1.1) * .004, HANG[2]], sw = moving ? this.swing * .15 : 0, L = A.l || (this.sit ? [-.17, .02, -.34] : hang(-1)), Q = A.r || (this.sit ? [.17, .02, -.34] : hang(1));
    if (moving) { if (!A.l) { L[2] += sw; L[1] += .03 + Math.abs(sw) * .15; } if (!A.r) { Q[2] -= sw; Q[1] += .03 + Math.abs(sw) * .15; } } for (let i = 0; i < 3; i++) { this.l[i] += (L[i] - this.l[i]) * e(quick); this.r[i] += (Q[i] - this.r[i]) * e(quick); }
    const breath = Math.sin(this.ph * 1.9), idleSway = moving || this.sit ? 0 : clamp(Math.sin(this.ph * .31 + this.s) * 3, -1, 1); // weight on one leg, then on the other
    mix('sway', idleSway * .045, 1.6); mix('lean', (A.lean || 0) + (moving ? .10 - slope * .30 : -slope * .08) + (this.sit ? .16 : 0), 4); mix('drop', (A.drop || 0) + (moving ? .035 + Math.max(0, -slope) * .10 : .012), 4); mix('nod', A.nod, 7); mix('prop', A.prop ? 1 : 0, 9); mix('out', A.out, 5);
    const lim = moving ? .35 : .75, look = this.look; mix('tw', clamp(look * .55, -lim, lim) + (moving ? this.swing * .06 : 0), 3.2); mix('hy', clamp(look - this.tw, -1.15, 1.15), 5.5); mix('hp', clamp(this.lookUp || 0, -.35, .45), 4);
    // hips: over the feet, and never higher than both legs can reach
    const mx = (feet[0][0] + feet[1][0]) / 2, mz = (feet[0][2] + feet[1][2]) / 2; let y = HIP - this.drop + (moving ? Math.abs(this.swing) * -.018 : 0), hx = (this.sit ? 0 : mx) + this.sway + (moving ? this.roll * .035 : 0), hz = this.sit ? .02 : mz * .55 + this.lean * .16 + this.drop * .30;
    if (this.sit) y = .43; else for (const f of feet) { const h = Math.min(.6, Math.hypot(hx - f[0], hz - f[2])); y = Math.min(y, f[1] + ANK + .02 + Math.sqrt(.822 * .822 - h * h)); } this.hy0 = this.hy0 === undefined || dt > .5 ? y : this.hy0 + (y - this.hy0) * e(14); y = Math.min(this.hy0, y + .02);
    const hip = new V3(hx, y, hz), B = this.B; m1.makeRotationFromEuler(E1.set(-this.lean * .25, -this.tw * .25, -this.sway * 1.1, 'YXZ')).setPosition(hip); B[0].matrixWorld.copy(m1);
    m2.makeRotationFromEuler(E1.set(-this.lean, -this.tw, this.sway * .9, 'YXZ')).scale(v1.set(1 + breath * .008, 1, 1 + breath * .014)).setPosition(hip); B[1].matrixWorld.copy(m2);
    m3.makeRotationFromEuler(E1.set(this.lean * .75 + this.nod + this.hp, -this.hy, -this.hy * .06, 'YXZ')).setPosition(v1.set(0, .60 + breath * .003, .01)); B[2].matrixWorld.multiplyMatrices(m2, m3);
    feet.forEach((f, i) => { const s = i ? 1 : -1, top = new V3(s * .095, -.01, 0).applyMatrix4(m1), an = new V3(f[0], f[1] + ANK, f[2]); this.limb(3 + i, 5 + i, top, an, THIGH, SHIN, KNEE[i]); B[7 + i].matrixWorld.makeRotationFromEuler(E1.set(f[3], -s * .14, 0, 'YXZ')).setPosition(an); });
    for (const i of [0, 1]) { const s = i ? 1 : -1, h = i ? this.r : this.l, sh = new V3(s * .205, .49 + breath * .004, 0).applyMatrix4(m2), to = new V3(...h).applyMatrix4(m2), hint = new V3(s * (.55 + this.out * 1.2), -.7 + this.out * .5, .55 + this.out * .3); const w = this.limb(9 + i, 11 + i, sh, to, UPA, FOA, hint);
      if (i) { // what he holds: an axe carried like a walking stick, or a phone or flask
        m3.copy(B[12].matrixWorld).setPosition(w); const free = moving || this.act === 'idle' ? 1 : 0; B[13].matrixWorld.makeRotationFromEuler(E1.set(.18 + (moving ? this.swing * .25 : 0), 0, .05)).scale(v1.setScalar(this.axe ? 1 : 0)).setPosition(v2.copy(w).add(v1.set(.02, -.05, -.02))); if (this.axe) { this.axW = (this.axW ?? 1) + (free - (this.axW ?? 1)) * e(6); if (this.axW < .98) { v2.set(.17, .50, .40).applyMatrix4(m2); v1.setFromMatrixPosition(B[13].matrixWorld).lerp(v2, 1 - this.axW); const z = sm(Math.abs(this.axW * 2 - 1)); B[13].matrixWorld.makeRotationFromEuler(E1.set(.18 * this.axW - .1, 0, .05)).scale(v2.setScalar(Math.max(.01, z))).setPosition(v1); } } // stowed on the pack when he needs his hands
        B[14].matrixWorld.makeRotationFromEuler(E1.set(this.act === 'drink' ? 1.1 : 0, -this.tw - this.hy, 0, 'YXZ')).scale(v1.setScalar(Math.max(.001, sm(this.prop * 2 - .8)))).setPosition(v2.copy(w).add(v1.set(-.02, .10, -.05))); } }
    B[15].matrixWorld.identity(); this.g.moved = true;
  }
}
const q1 = new V3(), q2 = new V3(), q3 = new V3(), v1 = new V3(), v2 = new V3(), m1 = new M4(), m2 = new M4(), m3 = new M4(), E1 = new THREE.Euler(), FWD = new V3(0, 0, -1), KNEE = [new V3(-.12, 0, -1), new V3(.12, 0, -1)];
// soft shadow lying on the snow, stretched away from the sun; y in the shape runs from the feet to the head
const SHG = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), SHM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a;varying vec2 u;void main(){float w=mix(.26,.5,smoothstep(.05,.6,u.y))*(1.-.45*smoothstep(.8,.86,u.y));float s=smoothstep(w,w*.55,abs(u.x-.5))*smoothstep(0.,.05,u.y)*smoothstep(1.,.93,u.y);gl_FragColor=vec4(.10,.20,.40,s*a);}' });

export const tents = []; // [x, z, radius]
export class People {
  constructor(scene, places, ends) { this.scene = scene; this.ends = ends; this.P = Object.fromEntries(places.map(p => [p.k, p])); this.L = T.routes[1]; this.list = []; this.claps = []; this.make(); }
  make() {
    const { P, L } = this, at = k => progress(P[k].x, P[k].z, L).d, D = { col: at('col'), c2: at('camp2'), c1: at('camp1'), bal: at('balcony'), bc: at('bc') }; this.D = D;
    const walk = (suit, am, d, v, o) => this.list.push(new Person(this.scene, suit, { am, d0: d, v, axe: true, off: (Math.random() - .5) * .8, ...o })), stand = (suit, am, k, dx, dz, face, o) => this.list.push(new Person(this.scene, suit, { am, x: (P[k] || k).tx + dx - (k === 'col' ? 18 : k === 'camp1' ? 20 : 0), z: (P[k] || k).tz + dz - (k === 'col' ? 7 : k === 'camp1' ? 10 : 0), face, v: 0, ...o }));
    // afternoon: the summit has emptied. Dawa follows the skier down on foot; two stragglers are on their way to the tents; a pair head for Camp 3
    walk('dawa', false, 0, .55, { dawa: true, end: D.col - 25, off: 0 }); walk('dark', false, D.bal + 330, .42, { end: D.col - 18, off: 0 }); walk('orange', false, D.bal + 372, .42, { end: D.col - 14, off: 0 }); walk('red', false, D.col + 420, .5); walk('blue', false, D.col + 455, .5);
    for (const [s, x, z, f] of [['red', 11, 9, 2.2], ['red', 9, 4, 1.2], ['orange', 16, 12, -.6], ['red', 20, 5, 3], ['dark', 17, 1, 2.4], ['red', 25, 9, -2]]) stand(s, false, 'col', x, z, f, { pack: s === 'orange', job: s === 'dark' ? 'work' : '' });
    // morning: loads went up through the icefall in the dark, so those teams are now arriving at Camp 1 and in the Cwm; others are on the way down
    walk('orange', true, D.c2 + 210, .8); walk('red', true, D.c1 - 330, -.6); walk('yellow', true, D.c1 - 345, -.6); walk('blue', true, D.c1 - 372, -.6); walk('dark', true, D.c1 + 130, -.45); walk('red', true, D.c1 + 152, -.45); walk('orange', true, D.c1 + 640, .5); walk('blue', true, D.c1 + 668, .5); walk('yellow', true, D.bc - 420, .7);
    for (const [s, x, z, f] of [['orange', 15, -14, 2.6], ['red', 18, -17, -1.2], ['blue', 11, -18, 1.4], ['dark', 22, -9, .4]]) stand(s, null, 'camp2', x, z, f, { pack: false, sit: s === 'red', job: s === 'dark' ? 'work' : '' });
    for (const [s, x, z, f] of [['yellow', 17, 9, 2], ['red', 21, 14, -1]]) stand(s, true, 'camp1', x, z, f, { pack: false, job: s === 'red' ? 'work' : '' });
    // the welcome at Base Camp: people line both sides of the last few metres, and a few wait behind the spot where he stops. [metres past that spot, metres to the right]
    for (const end of this.ends) [['red', -23, -3.6], ['dark', -20, 3.7], ['blue', -16, 3.1], ['yellow', -14, -3.6], ['orange', -10, -2.9], ['red', -9.5, 3.3], ['dark', -6, -3.2], ['blue', -5, 2.8], ['orange', -3.4, 3.7], ['yellow', -1.5, -2.9], ['red', .4, 3.0], ['blue', 3.4, -2.9], ['dark', 4.6, -1.2], ['orange', 4.9, .8], ['red', 3.6, 2.5]].forEach(([s, a, b], i) => { if (end !== P.bc && i % 2) return; /* only the film crew and the climbers up there */ const u = end.ux, w = end.uz, X = u * a - w * b, Z = w * a + u * b, t = a - 9; stand(s, null, end, X, Z, Math.atan2(u * t - X, -(w * t - Z)), { pack: false, crowd: true, end, north: end !== P.bc, sit: i === 3 || i === 8 }); });
    for (const p of this.list) if (!p.v) p.pal = this.list.filter(q => q !== p && !q.v && q.am === p.am && Math.hypot(q.x - p.x, q.z - p.z) < 7).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  }
  reset(am, d, south = this.south ?? true) { this.south = south; // d: how far down the climbing route the skier starts; south: whether anyone is on that side of the mountain that day
    for (const p of this.list) {
      p.on = (p.am === null || p.am === am) && !p.north === south; p.d = p.d0; if (!p.v) { p.x0 ??= p.x; p.z0 ??= p.z; p.x = p.x0; p.z = p.z0; } p.wait = 0; p.litT = 0; p.met = 0; p.stops = 0; p.go = R(12, 40); p.seen = 0; p.y = null; p.ft = null; p.set('idle', R(1, 6));
      if (p.dawa) { p.d = d < 12 ? 0 : Math.max(0, d - 70 - d * .12); p.wait = d < 12 ? 14 : 0; p.on = p.on && d < this.D.col + 400; } // he is on foot, so the further down you start the further back he is
      else if (p.v && Math.abs(p.d - d) < 25) p.d += p.v > 0 ? 45 : -45;
      if (!p.on) p.g.visible = p.sh.visible = false;
    }
  }
  // from the summit to the South Col everyone treads in the same path, as in the film. How far that is to the right of the climbing line at a point d along it, and how high its floor lies above the ground
  path(d) {
    const { L, D } = this, S = .5, out = this.pw ||= { o: 0, y: 0 }; if (!this.way) { const R = T.ridge.tread, W = this.way = [], n = R.length; let k = 0; let near = 1e9; for (let q = 0, z = progress(R[n - 1][0], R[n - 1][2], L).d + 20; q < z; q += .25) { const a = along(q, L), g = Math.hypot(a[0] - R[n - 1][0], a[1] - R[n - 1][2]); if (g < near) { near = g; this.wayEnd = q; } }
      for (let q = 0; q <= this.wayEnd; q += S) { const a = along(q, L), b = along(q + 3, L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l; let best = 1e9, j = k; for (let i = k; i < Math.min(n, k + 90); i++) { const g = Math.abs((R[i][0] - a[0]) * fx + (R[i][2] - a[1]) * fz) + .02 * Math.hypot(R[i][0] - a[0], R[i][2] - a[1]); if (g < best) { best = g; j = i; } } k = Math.max(0, j - 12); const r = R[j]; W.push([(r[2] - a[1]) * fx - (r[0] - a[0]) * fz, Math.max(0, r[1] - height(r[0], r[2], 1))]); } }
    const W = this.way, i = clamp(d / S, 0, W.length - 1.001), j = Math.floor(i), f = i - j, past = sm(clamp((d - this.wayEnd) / 7, 0, 1)); out.o = (W[j][0] * (1 - f) + W[j + 1][0] * f) * (1 - past) + Math.sin(d * .11) * .35 * past * clamp((D.col - 12 - d) / 8, 0, 1); out.y = (W[j][1] * (1 - f) + W[j + 1][1] * f) * clamp(1 + (this.wayEnd - d) * 2, 0, 1); return out;
  }
  step(dt, s, cam, sun, active) {
    let hit = null; this.near = null; if (active && s.speed > 2) for (const q of tents) if (Math.hypot(q[0] - s.p.x, q[1] - s.p.z) < q[2] && Math.abs(height(q[0], q[1], 1) - s.p.y) < 2.5) hit = 'You skied into a tent';
    for (const p of this.list) {
      if (!p.on) continue; let x, z, moving = 0, slope = 0; p.ph += dt;
      if (p.v) {
        const end = p.end ?? (p.v > 0 ? this.L.len - 60 : this.D.c2 - 40), w = Math.sign(p.v), left = (end - p.d) * w; if (active && p.wait > 0) p.wait -= dt; if (active && p.stops > 0) p.stops -= dt;
        const st = this.stride(p), both = st.every(q => q < .62), halt = left <= 0 || p.wait > 0 || p.stops > 0; moving = halt && both ? 0 : 1; // he finishes the step he is on, then stands with both feet down
        if (active && moving) { const sw = Math.max(...st.map(q => q > .62 ? Math.sin((q - .62) / .38 * Math.PI) : 0)); p.d += p.v * (.76 + 1.0 * sw) * dt; if ((p.go -= dt) < 0 && !p.stops) { p.go = R(18, 45); p.stops = R(3.5, 7); p.set(Math.random() < (w < 0 ? .65 : .3) ? 'knees' : Math.random() < .5 ? 'onehip' : 'idle', p.stops - .8); } } // a moment to get his breath back
        const a = along(p.d, this.L), b = along(p.d + 3, this.L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, W = this.path(p.d), off = p.off + W.o; p.up = W.y; x = a[0] - (b[1] - a[1]) / l * off; z = a[1] + (b[0] - a[0]) / l * off; p.face = Math.atan2(w * (b[0] - a[0]), -w * (b[1] - a[1]));
      } else { x = p.x; z = p.z; }
      const dc = Math.hypot(x - cam.x, z - cam.z), vis = dc < 1600; p.g.visible = vis; p.sh.visible = vis && dc < 500; if (!vis) continue;
      if (dc < 700 || !p.y) p.y = height(x, z, 1) + (p.up || 0); const y = p.y, ds = Math.hypot(x - s.p.x, z - s.p.z);
      if (p.crowd && !p.sit && ds < 1.7) { const k = Math.min(1, dt * 7) * (1.75 - ds) / (ds || 1); p.x += (x - s.p.x) * k; p.z += (z - s.p.z) * k; } /* they step out of his way */ if (active && !p.crowd && ds < 1.0 && Math.abs(y - s.p.y) < 2 && s.speed > 4) hit = 'You ran into a climber'; if (p.v && !p.dawa && ds > 25 && ds < 130) this.near = p;
      const e = p.seen ? turn(p.face - p.yaw) : 0; p.yaw = p.seen ? p.yaw + e * Math.min(1, dt * 3) : p.face; p.seen = 1;
      this.mind(p, dt, x, y, z, ds, s, moving, active || p.crowd);
      p.g.position.set(x, y - .02, z); p.g.rotation.set(0, -p.yaw, 0);
      if (dc < 60 || (p.skip = (p.skip || 0) + dt) > (dc < 250 ? .05 : .25)) { const h = dc < 60 ? dt : p.skip; p.skip = 0; const c = Math.cos(p.yaw), n = Math.sin(p.yaw), loc = (X, Y, Z, r) => [((X - x) * c + (Z - z) * n) / p.size, (Y - y + .02) / p.size, ((Z - z) * c - (X - x) * n) / p.size, r]; let feet; // far away he moves in coarser steps, which nobody can see
        if (p.v) { const F = this.steps(p); slope = F.slope; feet = F.map(f => loc(...f)); }
        else { // standing: the feet stay put until he has turned well away from them, then he shuffles round
          const put = yw => [-1, 1].map(q => { const o = p.sit ? .15 : .125, fz = p.sit ? -.44 : Math.sin(p.s * (q + 3)) * .055, X = x + Math.cos(yw) * o * q - Math.sin(yw) * fz, Z = z + Math.sin(yw) * o * q + Math.cos(yw) * fz; return [X, height(X, Z, 1), Z, 0]; });
          if (!p.ft) { p.ft = put(p.yaw); p.fy = p.yaw; p.fx = x; p.fz = z; p.tu = 1; } if (p.tu >= 1 && (Math.abs(turn(p.yaw - p.fy)) > .38 || Math.hypot(x - p.fx, z - p.fz) > .22)) { p.fx = x; p.fz = z; p.f0 = p.ft; p.ft = put(p.yaw + turn(p.face - p.yaw) * .5); p.fy = p.yaw + turn(p.face - p.yaw) * .5; p.tu = 0; } p.tu = Math.min(1, p.tu + h / .8);
          feet = p.ft.map((f, i) => { const k = p.tu >= 1 ? 1 : clamp(p.tu * 2 - i, 0, 1), q = sm(k), g = p.f0?.[i] || f; return loc(g[0] + (f[0] - g[0]) * q, g[1] + (f[1] - g[1]) * q + Math.sin(k * Math.PI) * .07, g[2] + (f[2] - g[2]) * q, 0); }); }
        p.pose(Math.min(h, .3), feet, slope, moving); }
      if (p.sh.visible) {
        if ((p.litT -= dt) <= 0) { p.litT = 1.5; const l = Math.hypot(sun.x, sun.z) || 1; let lit = sun.y > .02 ? 1 : 0; for (let t = 12; lit && t < 7000; t *= 1.35) if (base(x + sun.x / l * t, z + sun.z / l * t) > y + 1.5 + sun.y / l * t) lit = 0; p.litW = lit; } p.lit += ((p.litW || 0) - p.lit) * Math.min(1, dt * 2);
        const l = Math.hypot(sun.x, sun.z) || 1, dx = -sun.x / l, dz = -sun.z / l; let t = clamp(1.75 * l / Math.max(sun.y, .05), .8, 9); const hy = height(x + dx * t, z + dz * t, 1); const tl = t; t = clamp(1.75 / Math.max(.12, sun.y / l + (hy - y) / tl), .6, 11);
        const f = new V3(dx * t, height(x + dx * t, z + dz * t, 1) - y, dz * t), L2 = f.length(); f.normalize(); const r = new V3().crossVectors(f, UP).normalize(), n = new V3().crossVectors(r, f); p.sh.matrixAutoUpdate = false; p.sh.matrix.makeBasis(r.multiplyScalar(.8), f.clone().multiplyScalar(L2), n).setPosition(x, y + .05, z); p.sh.matrixWorldNeedsUpdate = true; p.sh.material.uniforms.a.value = p.lit * .5 * clamp(1 - dc / 500, 0, 1);
      }
    } return hit;
  }
  // where each foot is in its stride, 0 to 1; the last .38 is in the air. It comes from how far he has walked, so a planted foot never slides
  stride(p) { p.len ??= (p.v < 0 ? .66 : .74) + Math.abs(p.v) * .22; const D = p.d * Math.sign(p.v) / p.len; return [0, .5].map(o => { const q = D + o; return q - Math.floor(q); }); }
  steps(p) {
    const w = Math.sign(p.v), D = p.d * w / p.len, q = this.stride(p), out = [], at = (D, i) => { const d = D * p.len * w, a = along(d, this.L), b = along(d + 3 * w, this.L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, W = this.path(d), o = (p.off + W.o) * w + (i ? .10 : -.10), X = a[0] - fz * o, Z = a[1] + fx * o; return [X, height(X, Z, 1) + W.y, Z, fx, fz]; };
    for (const i of [0, 1]) { const n = Math.floor(D + i * .5) - i * .5 + .31, A = at(n, i), k = clamp((q[i] - .62) / .38, 0, 1); if (!k) { out.push([A[0], A[1], A[2], Math.atan2(height(A[0] + A[3] * .2, A[2] + A[4] * .2, 1) - height(A[0], A[2], 1), .2)]); continue; }
      const B = at(n + 1, i), e = sm(k), sl = Math.atan2(B[1] - A[1], p.len); out.push([A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e + Math.sin(k * Math.PI) * (.09 + Math.max(0, sl) * .14), A[2] + (B[2] - A[2]) * e, sl - .55 * Math.sin(Math.min(1, k * 1.6) * Math.PI) * (k < .625 ? 1 : 0) + .22 * Math.sin(Math.max(0, k - .5) * 2 * Math.PI)]); }
    const a = at(D - .3, 0), b = at(D + .3, 0); out.slope = clamp((b[1] - a[1]) / (.6 * p.len), -1, 1); p.swing = Math.sin((q[0] - .81) * Math.PI * 2 + Math.PI / 2); p.roll = Math.cos((q[0] - .30) * Math.PI * 2) * -1; return out;
  }
  // what he looks at and what he does about it
  mind(p, dt, x, y, z, ds, s, moving, awake) {
    const near = p.crowd ? 170 : p.v ? 24 : 38, see = awake && ds < near && !(p.act === 'work' && ds > 16), to = (X, Z) => turn(Math.atan2(X - x, -(Z - z)) - p.yaw); if (p.met > 0 && ds > near * 1.6) p.met -= dt; // forgets him a while after he has gone
    if (see && p.met <= 0) { p.met = 14; p.cue = R(.1, 1.1); }
    if (p.cue !== undefined && (p.cue -= dt) < 0) { p.cue = undefined; const k = p.keen, a = k < .46 ? 'clap' : k < .50 && !p.sit ? 'high' : k < .70 ? 'wave' : k < .82 ? 'thumb' : k < .92 && !p.v ? 'film' : ''; if (a) { const T = { clap: R(3, 6), high: R(2.2, 3.6), wave: R(1.7, 2.6), thumb: 2.2, film: R(6, 11) }[a]; p.set(a, T); if (p.v) p.stops = Math.max(p.stops, T + .8); } else { if (p.v) p.stops = Math.max(p.stops, 2.5); p.set(p.v || p.sit ? 'idle' : 'hips', 4); } }
    if (p.u > p.T) { const c = p.crowd && see; let a = 'idle', T = R(3, 8); const r = Math.random();
      if (c) { a = r < .55 ? 'clap' : r < .60 && !p.sit ? 'high' : r < .70 ? 'wave' : r < .84 ? 'film' : 'idle'; T = a === 'wave' ? 2.4 : a === 'high' ? 2.5 : a === 'idle' ? 1.5 : R(3, 7); }
      else if (p.v) a = 'idle'; else if (p.act !== 'idle' && !p.job && r < .5) T = R(1.5, 4); else if (p.job && r < .75) { a = 'work'; T = R(7, 16); } else if (p.pal && r < .42) { a = 'talk'; T = R(5, 11); if (p.pal.act === 'talk') { a = r < .2 ? 'fold' : 'idle'; } } else if (r < .54) { a = 'warm'; T = R(3, 6); } else if (r < .66 && !p.sit) { a = 'hips'; T = R(5, 10); } else if (r < .76) { a = 'fold'; T = R(6, 12); } else if (r < .86) { a = 'drink'; T = R(3.4, 4.6); }
      p.set(a, T); }
    // clapping: hands come together fast and part a little slower, and the pace wanders
    if (p.act === 'clap' || p.act === 'high') { const q = p.clapP; p.clapP += dt * p.clapF * (1 + .10 * Math.sin(p.ph * 1.7)); const f = p.clapP % 1; p.clapA = f < .62 ? Math.sin(f / .62 * Math.PI / 2) : Math.cos((f - .62) / .38 * Math.PI / 2); if (awake && p.u > .6 && Math.floor(p.clapP) > Math.floor(q) && ds < 90) this.claps.push(1 / (1 + (ds / 7) ** 2)); } else p.clapA *= Math.exp(-dt * 6);
    // where the eyes go: to the skier, to a friend, to his work, or about
    if (see) { p.look = to(s.p.x, s.p.z); p.lookUp = Math.atan2(s.p.y - y, Math.max(3, ds)); if (!p.v && !p.sit && Math.abs(p.look) > .9) p.face = p.yaw + p.look * .7; else if (!p.v) p.face = p.yaw + turn(p.face - p.yaw) * Math.exp(-dt); }
    else if ((p.lookT -= dt) < 0) { p.lookT = R(1.2, 4.5); const pal = p.pal && Math.random() < (p.act === 'talk' || p.pal.act === 'talk' ? .85 : .3); p.look = p.act === 'work' ? R(-.15, .15) : pal ? clamp(to(p.pal.x, p.pal.z), -1.3, 1.3) : moving ? R(-.35, .35) : R(-1, 1); p.lookUp = moving ? -.22 : R(-.12, .16); if (pal && !p.sit && Math.abs(to(p.pal.x, p.pal.z)) > 1) p.face = p.yaw + to(p.pal.x, p.pal.z) * .75; }
  }
}
// the trodden trail from the summit to the South Col: a line of boot prints in the snow
export function bootTrack(scene, to, crew) {
  const L = T.routes[1], n = Math.floor(to / .42), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying float d;void main(){float r=length((u-.5)*vec2(2.2,2.));gl_FragColor=vec4(.17,.28,.44,smoothstep(1.,.45,r)*mix(.8,.55,smoothstep(20.,120.,d))*(1.-smoothstep(200.,700.,d)));}', side: THREE.DoubleSide }), G = new THREE.Group(), NB = 600, all = [];
  const m = { setMatrixAt(i, M) { const k = i / NB | 0; all[k] ??= new THREE.InstancedMesh(g, mat, Math.min(NB, n - k * NB)); all[k].setMatrixAt(i % NB, M); } }; // in short lengths, so only those in view and near enough to see are drawn
  const M = new M4(), h = (x, z) => height(x, z, 1), rnd = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  crew.path(0); const from = crew.wayEnd - .3; for (let i = 0; i < n; i++) { const d = 1.5 + i * .42; if (d < from) { m.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; } const a = along(d, L), b = along(d + 3, L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, o = (i % 2 ? .17 : -.17) + (rnd(i) - .5) * .28 + crew.path(d).o, x = a[0] - fz * o, z = a[1] + fx * o, y = h(x, z), f = new V3(fx, h(x + fx * .5, z + fz * .5) - y, fz), r = new V3(-fz, h(x - fz * .5, z + fx * .5) - y, fx); f.y *= 2; r.y *= 2; const nn = new V3().crossVectors(r, f).normalize().multiplyScalar(-1); if (nn.y < 0) nn.negate(); M.makeBasis(r.normalize().multiplyScalar(.24 + rnd(i + 5) * .12), nn, f.normalize().multiplyScalar(-(.42 + rnd(i + 9) * .2))).setPosition(x, y + .045, z); m.setMatrixAt(i, M); }
  for (const b of all) { b.computeBoundingSphere(); b.renderOrder = 2; b.matrixAutoUpdate = false; G.add(b); } G.step = p => { for (const b of all) b.visible = b.boundingSphere.distanceToPoint(p) < 700; }; scene.add(G); return G;
}
