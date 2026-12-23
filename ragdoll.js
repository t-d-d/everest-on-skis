// A bad fall: a jointed body thrown down the real terrain, bones that snap, and skis and poles that come off.
import * as THREE from 'three';
import { height, normal, rockAt, routeDist, out } from './core.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V3(0, 1, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + Math.random() * (b - a), G = 9.81;

// ---- boulders: solid rocks wherever the mountain is rocky, kept off the known lines ----------------
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
export class Boulders {
  constructor(scene) {
    this.list = []; this.at = new V3(1e9, 0, 0); this.n = 300;
    // cut by a handful of planes, then roughened, so it has broken faces and ledges; snow lies on whatever faces up
    const make = detail => { const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position, v = new V3(), cuts = Array.from({ length: 11 }, (_, i) => [new V3(hash(i, 1, 1) - .5, (hash(i, 2, 1) - .5) * 1.2, hash(i, 3, 1) - .5).normalize(), .62 + .26 * hash(i, 4, 1)]), rough = v => .05 * Math.sin(v.x * 7 + v.y * 5) * Math.sin(v.z * 8 - v.y * 3) + .03 * Math.sin(v.x * 19 + v.z * 13) * Math.sin(v.y * 21 + v.x * 5) - .035 * Math.max(0, Math.sin(v.y * 15 + v.x * 3 + v.z * 2)) ** 3, nn = g.attributes.normal, E = .06;
    const shape = (u, f = 1) => { let r = 1.05; for (const [n, d] of cuts) { const k = u.dot(n); if (k > 0) r = Math.min(r, d / k); } return u.clone().multiplyScalar(r + rough(u) * f); }, t1 = new V3(), t2 = new V3();
    const c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).normalize(); t1.set(v.z, 0, -v.x); if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0); t1.normalize(); t2.crossVectors(v, t1); const p = shape(v), n = shape(v.clone().addScaledVector(t1, E).normalize()).sub(p).cross(shape(v.clone().addScaledVector(t2, E).normalize()).sub(p)).normalize(); if (n.dot(v) < 0) n.negate(); a.setXYZ(i, p.x, p.y, p.z); nn.setXYZ(i, n.x, n.y, n.z);
      const e = .16, sm = shape(v.clone().addScaledVector(t1, e).normalize(), 0).sub(shape(v.clone().addScaledVector(t1, -e).normalize(), 0)).cross(shape(v.clone().addScaledVector(t2, e).normalize(), 0).sub(shape(v.clone().addScaledVector(t2, -e).normalize(), 0))).normalize(), k = clamp((sm.y * Math.sign(sm.dot(v)) - .66) * 7, 0, 1), s = (.8 + rough(v) * 5) * (1 + .3 * Math.sin(v.y * 9 + v.x * 2)); c.set([.150 * s * (1 - k) + .96 * k, .128 * s * (1 - k) + .95 * k, .112 * s * (1 - k) + .95 * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g; }, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92 }); this.mesh = [5, 1].map(k => { const m = new THREE.InstancedMesh(make(k), mat, this.n); m.frustumCulled = false; m.count = 0; m.receiveShadow = k > 1; scene.add(m); return m; }); // full shape close by, a plain one further off
  }
  update(p) { // laying out the rocks around him takes a while, so when he has only skied on a bit it is spread over a few frames
    const far = Math.hypot(p.x - this.at.x, p.z - this.at.z), C = 7, R = 17; if (far > 40) this.job = null; if (!this.job) { if (far < 18) return; this.at.copy(p); this.job = { X: Math.round(p.x / C), Z: Math.round(p.z / C), i: -R, list: [], put: [[], []] }; } const { X, Z, list, put } = this.job, to = far > 40 ? R : Math.min(R, this.job.i + 4);
    for (let i = this.job.i; i <= to; i++) for (let j = -R; j <= R; j++) { const a = X + i, b = Z + j, x = (a + hash(a, b, 1) - .5) * C, z = (b + hash(a, b, 2) - .5) * C, h3 = hash(a, b, 3), k = rockAt(x, z), lump = hash(Math.floor(a / 3), Math.floor(b / 3), 6) > .55; if (h3 > (k > .22 ? .18 + k * .6 : lump ? .30 : .03) || list.length >= this.n || routeDist(x, z) < (k > .22 ? 14 : 24) || k <= .22 && normal(x, z, 3).y > .90) continue; const r = .35 + 1.25 * hash(a, b, 4) ** 2.2, y = height(x, z, 1) + r * .10; if (out.carve > .05) continue; list.push({ x, y, z, r: r * .86, d: i * i + j * j }); put[(i * i + j * j) * C * C < (22 + r * 22) ** 2 ? 0 : 1].push([x, y, z, r, hash(a, b, 5) * 6.28]); }
    this.job.i = to + 1; if (to < R) return; this.job = null; this.list = list; const m = new THREE.Matrix4(), q = new Q4(); this.mesh.forEach((M, k) => { M.count = put[k].length; put[k].forEach(([x, y, z, r, a], i) => M.setMatrixAt(i, m.compose(new V3(x, y, z), q.setFromAxisAngle(UP, a), new V3(r, r, r)))); M.instanceMatrix.needsUpdate = true; });
  }
  near(p, d) { return this.list.filter(b => Math.abs(b.x - p.x) < d + b.r && Math.abs(b.z - p.z) < d + b.r && Math.abs(b.y - p.y) < d + b.r); }
}

// ---- the body ---------------------------------------------------------------------------------------
// points: hips 0 1, shoulders 2 3, head 4, elbows 5 6, hands 7 8, knees 9 10, ankles 11 12, soles 13 14; even/odd pairs are left, right
const BONES = [0, 1].flatMap(i => [{ a: i, b: 9 + i, L: .43, set: 'legs', i, k: 0, name: 'leg' }, { a: 9 + i, b: 11 + i, L: .34, set: 'legs', i, k: 1, name: 'leg' }, { a: 2 + i, b: 5 + i, L: .29, set: 'arms', i, k: 0, name: 'arm' }, { a: 5 + i, b: 7 + i, L: .27, set: 'arms', i, k: 1, name: 'arm' }]);
const basis = (x, y) => { const Y = y.clone().normalize(), X = x.clone().addScaledVector(Y, -x.dot(Y)).normalize(); return new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new V3().crossVectors(X, Y))); };

export class Ragdoll {
  constructor(s, rocks, spin) {
    this.s = s; this.rocks = rocks; this.t = 0; this.fx = []; this.hurt = new Set(); this.snapped = 0; this.hitT = 0; this.popT = .35; this.still = 0; this.loose = []; this.top = s.v.length();
    s.pose(false); const g = s.g, end = (m, L, k) => g.localToWorld(new V3(0, k * L / 2, 0).applyQuaternion(m.quaternion).add(m.position)), tor = (x, y) => g.localToWorld(new V3(x, y, 0).applyMatrix4(s.torso.matrix));
    const P = [end(s.legs[0][0], .43, -1), end(s.legs[1][0], .43, -1), tor(-.215, .45), tor(.215, .45), tor(0, .70), end(s.arms[0][0], .29, 1), end(s.arms[1][0], .29, 1), end(s.arms[0][1], .27, 1), end(s.arms[1][1], .27, 1), end(s.legs[0][0], .43, 1), end(s.legs[1][0], .43, 1), end(s.legs[0][1], .34, 1), end(s.legs[1][1], .34, 1), ...s.skis.map(k => g.localToWorld(new V3(0, .02, .03).applyQuaternion(k.quaternion).add(k.position)))];
    const dir = s.v.clone().addScaledVector(s.n, -s.v.dot(s.n)); if (dir.length() < .5) dir.set(s.n.x, 0, s.n.z); const ax = new V3().crossVectors(s.n, dir).normalize().multiplyScalar(spin), c = P[0].clone().add(P[1]).multiplyScalar(.5);
    this.P = P.map((p, i) => ({ p, q: p.clone(), u: new V3(), v: s.v.clone().add(new V3().crossVectors(ax, p.clone().sub(c))), w: i < 4 ? .4 : 1, r: i < 4 ? .13 : i === 4 ? .15 : i > 12 ? .05 : .065 }));
    const C = this.C = [], j = (a, b, L, min) => C.push({ a, b, L, min }); j(0, 1, .20); j(2, 3, .43); for (const i of [0, 1]) { j(i, 2 + i, .552); j(i, 3 - i, .625); j(2 + i, 4, .33); j(i, 4, .68, 1); j(11 + i, 13 + i, .28); j(9 + i, 13 + i, .62); j(i, 11 + i, .30, 1); j(i, 13 + i, .42, 1); j(2 + i, 7 + i, .17, 1); j(2 + i, 9 + i, .30, 1); j(1 - i, 9 + i, .30, 1); j(5 + i, 3 - i, .30, 1); j(7 + i, 4, .22, 1); j(5 + i, i, .22, 1); j(9 + i, 4, .30, 1); } j(9, 10, .17, 1); j(11, 12, .15, 1); j(13, 14, .12, 1);
    this.B = BONES.map(b => ({ ...b, M: 0 })); this.B.forEach(b => j(b.a, b.b, b.L)); this.gear = [...s.skis.map((o, i) => ({ o, ski: 1, i, at: .10 + i * rnd(.12, .5) })), ...s.poles.map((o, i) => ({ o, ski: 0, i, at: rnd(.05, .6) }))];
  }
  snap(b) { // the bone parts in the middle and the two halves swing free
    if (b.M) return; const P = this.P, A = P[b.a], B = P[b.b], p = A.p.clone().add(B.p).multiplyScalar(.5).add(new V3(rnd(-.05, .05), rnd(-.05, .05), rnd(-.05, .05))); b.M = P.length; P.push({ p, q: p.clone(), u: new V3(), v: A.v.clone().add(B.v).multiplyScalar(.5), w: 1, r: .06 });
    const boot = b.name === 'leg' && b.k; this.C = this.C.filter(c => !(!c.min && (c.a === b.a && c.b === b.b || boot && c.a === b.a && c.b === b.b + 2))); this.C.push({ a: b.a, b: b.M, L: b.L / 2 }, { a: b.M, b: b.b, L: b.L / 2 }, { a: b.a, b: b.b, L: b.L * .42, min: 1 }); if (boot) this.C.push({ a: b.M, b: b.b + 2, L: b.L / 2 + .28 });
    this.hurt.add((b.i ? 'right ' : 'left ') + b.name); this.snapped++; this.fx.push(['snap', 1]);
  }
  step(h) {
    const { P, C, s } = this, n = s.n, N = P.length; this.t += h; this.hitT -= h; this.popT -= h; const cm = new V3(), cv = new V3(); let W = 0; for (const a of P) { const m = 1 / a.w; cm.addScaledVector(a.p, m); cv.addScaledVector(a.v, m); W += m; } cm.divideScalar(W); cv.divideScalar(W); const sp = cv.length(), near = this.rocks.near(cm, 2.2);
    // outcrops draw him in: a small sideways push towards the next rock below
    if (sp > 6 && !near.length) { let bk = 0, bd = 26; const ux = cv.x / sp, uz = cv.z / sp; for (const b of this.rocks.list) { const x = b.x - cm.x, z = b.z - cm.z, f = x * ux + z * uz, sd = x * -uz + z * ux; if (f > 1 && f < bd && Math.abs(sd) < f * .75 + 1) { bd = f; bk = sd; } } if (bd < 26) { const T = bd / sp, sv = cv.x * -uz + cv.z * ux, k = clamp((bk / T - sv) * 4, -16, 16) * h; for (const a of P) { a.v.x += -uz * k; a.v.z += ux * k; } } }
    for (const a of P) { a.v.y -= G * h; const l = a.v.length(); a.v.multiplyScalar(l > 55 ? 55 / l : 1 - .0022 * l * h); a.u.copy(a.v); a.q.copy(a.p); a.p.addScaledVector(a.v, h); a.c = null; }
    const d = new V3(), F = new V3();
    for (let it = 0; it < 8; it++) {
      for (const c of C) { const a = P[c.a], b = P[c.b]; d.subVectors(b.p, a.p); const l = d.length() || 1e-6; if (c.min && l >= c.L) continue; d.multiplyScalar((l - c.L) / l / (a.w + b.w)); a.p.addScaledVector(d, a.w); b.p.addScaledVector(d, -b.w); }
      F.crossVectors(d.copy(P[2].p).add(P[3].p).sub(P[0].p).sub(P[1].p), P[1].p.clone().sub(P[0].p)).normalize(); // out of the front of the hips: whole knees only bend one way
      for (const i of [0, 1]) if (!this.hurt.has(i ? 'right leg' : 'left leg')) { const k = P[9 + i], m = P[i].p.clone().add(P[11 + i].p).multiplyScalar(.5), e = k.p.clone().sub(m).dot(F); if (e < .02) { k.p.addScaledVector(F, (.02 - e) * .5); P[11 + i].p.addScaledVector(F, (e - .02) * .4); } }
      if (it % 3 === 1) for (const a of P) {
        for (const b of near) { d.set(a.p.x - b.x, a.p.y - b.y, a.p.z - b.z); const l = d.length(), R = b.r + a.r; if (l < R) { d.divideScalar(l || 1); a.p.addScaledVector(d, R - l); a.c = d.clone(); a.rock = 1; } }
        const y = height(a.p.x, a.p.z, 1), pen = y + a.r - a.p.y; if (pen > 0) { if (pen > .7 && out.carve > .1) { a.p.x = a.q.x; a.p.z = a.q.z; a.c = d.set(a.q.x - a.p.x, 0, a.q.z - a.p.z).lengthSq() > 1e-8 ? d.normalize().clone() : n.clone(); a.p.y = Math.max(a.p.y, height(a.p.x, a.p.z, 1) + a.r); } else { a.p.addScaledVector(n, pen * n.y); if (!a.c) { a.c = n.clone(); a.rock = 0; } } }
      }
    }
    let load = 0, best = 0, who = -1; P.forEach((a, i) => { if (a.c) { load += 1 / a.w; const k = -a.u.dot(a.c); if (k > best) { best = k; who = i; } } }); const share = load ? Math.min(6, W / load) : 0, stony = who >= 0 && (P[who].rock || s.rock > .5);
    for (const a of P) { a.v.subVectors(a.p, a.q).divideScalar(h); if (a.c) { const imp = Math.max(0, -a.u.dot(a.c)), vn = a.v.dot(a.c), hard = a.rock || s.rock > .5, e = imp > 1.5 ? hard ? .42 : .24 : 0; a.v.addScaledVector(a.c, clamp(vn, imp * e, 5) - vn); const t = a.v.clone().addScaledVector(a.c, -a.v.dot(a.c)), l = t.length(), f = (hard ? .72 : .66) * (G * n.y * h * share + imp * .16); a.v.addScaledVector(t, -Math.min(1, f / (l + 1e-6))); } }
    // snow and rock catch a limb and throw the rest of him over it
    if (load && sp > 5) { const ax = new V3().crossVectors(n, cv).normalize().multiplyScalar(Math.min(10, sp * .75)).addScaledVector(n, Math.sin(this.t * 2.3) * 2.5), k = 1 - Math.exp(-h * 3); for (const a of P) a.v.lerp(d.crossVectors(ax, F.subVectors(a.p, cm)).add(cv), k); if (this.popT < 0 && sp > 7) { this.popT = rnd(.45, 1.0) * (stony ? .6 : 1); const up = Math.min(5.5, 1.2 + sp * rnd(.06, .16)); for (const a of P) a.v.addScaledVector(n, up * rnd(.7, 1.3)); } }
    if (best > 2.4 && this.hitT < 0) { this.hitT = .13; const f = clamp(best / 13, .15, 1); this.fx.push([stony ? 'rock' : 'thud', f]); const p = clamp((Math.max(sp, best) - 7.5) / 9, 0, 1) * (stony ? 1.3 : .75) * (this.snapped > 4 ? .15 : 1);
      if (best > 3.4 && Math.random() < p) { const free = this.B.filter(b => !b.M), legs = free.filter(b => b.name === 'leg'), hit = free.filter(b => b.a === who || b.b === who || b.b + 2 === who); if (who < 4 && this.snapped && Math.random() < .5) { if (!this.hurt.has('ribs')) { this.hurt.add('ribs'); this.fx.push(['crunch', 1]); } } else if (who === 4 && this.snapped > 1) { if (!this.hurt.has('neck')) { this.hurt.add('neck'); this.fx.push(['crunch', 1]); } } else { const L = !this.snapped && legs.length ? legs : hit.length ? hit : free; if (L.length) this.snap(L[Math.floor(Math.random() * L.length)]); } } }
    for (const e of this.gear) if (!e.free && this.t > e.at) this.release(e); for (const e of this.gear) if (e.free) this.slide(e, h);
    cm.set(0, 0, 0); cv.set(0, 0, 0); for (const a of P) { cm.addScaledVector(a.p, 1 / a.w / W); cv.addScaledVector(a.v, 1 / a.w / W); } if (P.length === N) { s.p.copy(cm); s.v.copy(cv); } s.speed = s.v.length(); this.still = s.speed < 1 && this.t > 1 ? this.still + h : 0; if (this.still > .2) for (const a of P) a.v.multiplyScalar(1 - Math.min(1, h * 6)); this.touch = load > 0;
  }
  release(e) { // a binding lets go or a strap tears
    const s = this.s; this.draw(); e.o.updateWorldMatrix(true, false); e.free = { p: e.o.getWorldPosition(new V3()), q: e.o.getWorldQuaternion(new Q4()), v: s.v.clone().multiplyScalar(rnd(.75, 1.1)).addScaledVector(s.n, rnd(2, 4.5)).add(new V3(rnd(-3, 3), 0, rnd(-3, 3))), w: new V3(rnd(-9, 9), rnd(-7, 7), rnd(-9, 9)) }; if (e.ski) { s.fig.add(s.boots[e.i]); this.fx.push(['clack', 1]); }
  }
  slide(e, h) {
    const f = e.free; f.v.y -= G * h; f.p.addScaledVector(f.v, h); const y = height(f.p.x, f.p.z, 1) + .03, wl = f.w.length(); if (wl > .01) f.q.premultiply(new Q4().setFromAxisAngle(f.w.clone().divideScalar(wl), wl * h)).normalize(); if (f.p.y > y) return;
    const o = normal(f.p.x, f.p.z, 1.2), n = new V3(o.x, o.y, o.z), k = -f.v.dot(n), sp = f.v.length(); f.p.y = y; if (k > 0) f.v.addScaledVector(n, k * (k > 2 ? 1.35 : 1)); f.v.multiplyScalar(1 - Math.min(1, ((e.ski ? .22 : .55) * G * h) / (sp + 1e-6))); f.w.multiplyScalar(1 - Math.min(1, h * 9)); if (k > 3) f.w.add(new V3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)));
    const a = UP.clone().applyQuaternion(f.q), to = e.ski ? (a.dot(n) < 0 ? n.clone().negate() : n) : a.clone().addScaledVector(n, -a.dot(n)).normalize(); f.q.premultiply(new Q4().slerp(new Q4().setFromUnitVectors(a, to), Math.min(1, h * 12)));
  }
  draw() { // lay the figure's parts along the points
    const { s, P } = this, o = s.p, at = i => P[i].p.clone().sub(o), seg = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); };
    s.g.position.copy(o); s.g.quaternion.identity(); s.fig.position.set(0, 0, 0); s.fig.rotation.set(0, 0, 0); const h0 = at(0), h1 = at(1), hm = h0.clone().add(h1).multiplyScalar(.5), U = at(2).add(at(3)).multiplyScalar(.5).sub(hm).normalize(), tq = basis(at(3).sub(at(2)), U), hq = basis(h1.clone().sub(h0), U), F = new V3(0, 0, 1).applyQuaternion(hq);
    s.torso.position.copy(hm).addScaledVector(U, .09); s.torso.quaternion.copy(tq); s.hip.position.copy(hm).addScaledVector(U, .03); s.hip.quaternion.copy(hq).multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2)); const hd = at(4).sub(s.torso.position).applyQuaternion(tq.clone().invert()); s.head.position.copy(hd); s.head.quaternion.setFromUnitVectors(UP, hd.clone().sub(new V3(0, .45, 0)).normalize());
    for (const b of this.B) { const m = s[b.set][b.i][b.k], H = s.bits[b.set][b.i][b.k]; m.visible = !b.M; H.forEach(x => x.visible = !!b.M); if (!b.M) seg(m, at(b.a), at(b.b)); else { const c = at(b.M); H[0].position.copy(c); H[0].quaternion.setFromUnitVectors(UP, c.clone().sub(at(b.a)).normalize()); H[1].position.copy(c); H[1].quaternion.setFromUnitVectors(UP, at(b.b).sub(c).normalize()); } }
    for (const i of [0, 1]) { const w = at(7 + i), e = at(5 + i), a = at(11 + i), bq = basis(new V3().crossVectors(a.clone().sub(at(13 + i)), F), a.clone().sub(at(13 + i))), bp = a.clone().sub(new V3(0, .28, .045).applyQuaternion(bq)); s.arms[i][2].position.copy(w); s.arms[i][2].quaternion.setFromUnitVectors(new V3(0, 0, -1), w.clone().sub(e).normalize()); for (const m of [s.head, s.torso, s.hip, s.arms[i][2]]) m.visible = true;
      for (const g of this.gear) if (g.i === i) { if (g.free) { g.o.position.copy(g.free.p).sub(o); g.o.quaternion.copy(g.free.q); if (g.ski) { s.boots[i].position.copy(bp); s.boots[i].quaternion.copy(bq); } } else if (g.ski) { g.o.position.copy(bp); g.o.quaternion.copy(bq); } else { g.o.position.copy(w); g.o.quaternion.setFromUnitVectors(UP, w.clone().sub(e).normalize()); } } }
    s.g.updateMatrixWorld(true);
  }
  end() { const s = this.s; s.skis.forEach((k, i) => { k.add(s.boots[i]); s.boots[i].position.set(0, 0, 0); s.boots[i].quaternion.identity(); }); s.head.position.set(0, .70, 0); for (const b of this.B) { s[b.set][b.i][b.k].visible = true; s.bits[b.set][b.i][b.k].forEach(m => m.visible = false); } s.arms.forEach(a => a[2].quaternion.identity()); }
}
