// Everyone else on the mountain. Who is where depends on the time of day, and they walk at a real climber's pace.
import * as THREE from 'three';
import { T, along, progress, height, base } from './core.js';
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), M4 = THREE.Matrix4, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// join simple shapes into one mesh with colours baked in: [geometry, colour, position, scale, rotation]
function merge(list) {
  const P = [], N = [], C = [], c = new THREE.Color(), v = new V3(), nm = new THREE.Matrix3();
  for (const [g0, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0, m = new M4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s)); nm.getNormalMatrix(m); c.set(col);
    for (let i = 0; i < g.attributes.position.count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return o;
}
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 9), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = r => new THREE.SphereGeometry(r, 12, 9), rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 5);
const SUITS = { dawa: [0xe9a50f, 0xa52a14, 0xe9a50f, 0x14161a, 0xc9ccd0], red: [0xc92a1c, 0xc92a1c, 0xc92a1c, 0x16181c, 0x2a2d33], orange: [0xe0601a, 0x23262c, 0xe0601a, 0x16181c, 0x3a3f46], dark: [0x20242b, 0x16181c, 0x20242b, 0x111317, 0x9a2f22], blue: [0x1d5fae, 0x20242b, 0x1d5fae, 0x16181c, 0xd05a1c], yellow: [0xe2b018, 0x20242b, 0xe2b018, 0x16181c, 0x2c5f3a] };
const cache = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
function parts(k) { // suit, trousers, hood, boots and gloves, pack
  if (cache[k]) return cache[k]; const [a, b, h, d, p] = SUITS[k];
  return cache[k] = {
    body: merge([[cap(.175, .34), a, [0, 1.20, 0], [1.12, 1, .84]], [cap(.15, .10), b, [0, .93, 0], [1.1, 1, .9]], [ball(.135), h, [0, 1.63, 0], [1, 1.08, 1.05]], [ball(.092), 0x8a5a40, [0, 1.60, -.062]], [cap(.034, .10), 0x0c0e12, [0, 1.635, -.135], [1, 1, .8], [0, 0, Math.PI / 2]], [new THREE.TorusGeometry(.165, .016, 5, 16), 0x111317, [0, 1.0, 0], [1.1, .86, 1], [Math.PI / 2, 0, 0]]]),
    pack: merge([[cap(.135, .26), p, [0, 1.27, .20], [1.1, 1, .85]], [cap(.075, .2), 0xd8dbe0, [0, 1.50, .20], [1, 1, 1], [0, 0, Math.PI / 2]], [rod(.008, .55), 0xb0b6bd, [.12, 1.27, .31]]]),
    leg: merge([[cap(.088, .30), b, [0, -.20, -.01]], [cap(.074, .28), b, [0, -.58, 0]], [box(.105, .11, .29), d, [0, -.84, -.03]]]),
    arm: merge([[cap(.062, .22), a, [0, -.14, 0]], [cap(.054, .20), a, [0, -.38, -.07], [1, 1, 1], [.42, 0, 0]], [ball(.062), d, [0, -.52, -.13]]]),
    pole: merge([[rod(.009, 1.05), 0xe0a020, [0, -.93, -.13]], [rod(.035, .012), 0x111317, [0, -1.36, -.13]]])
  };
}
class Person {
  constructor(scene, suit, o = {}) {
    const q = parts(suit), g = this.g = new THREE.Group(), add = (geo, par = g, p) => { const m = new THREE.Mesh(geo, mat); p && m.position.set(...p); par.add(m); return m; };
    add(q.body); if (o.pack !== false) add(q.pack); this.legs = [-1, 1].map(s => add(q.leg, g, [s * .10, .90, 0])); this.arms = [-1, 1].map(s => add(q.arm, g, [s * .225, 1.42, 0])); if (o.pole !== false) add(q.pole, this.arms[1]);
    const sh = this.sh = new THREE.Mesh(SHG, SHM.clone()); sh.renderOrder = 2; scene.add(g, sh); this.ph = Math.random() * 9; this.lit = 0; this.litT = Math.random(); this.wave = 0; this.yaw = 0; g.visible = sh.visible = false; Object.assign(this, o);
  }
}
// soft shadow lying on the snow, stretched away from the sun; y in the shape runs from the feet to the head
const SHG = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), SHM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a;varying vec2 u;void main(){float w=mix(.26,.5,smoothstep(.05,.6,u.y))*(1.-.45*smoothstep(.8,.86,u.y));float s=smoothstep(w,w*.55,abs(u.x-.5))*smoothstep(0.,.05,u.y)*smoothstep(1.,.93,u.y);gl_FragColor=vec4(.10,.20,.40,s*a);}' });

export const tents = []; // [x, z, radius]
export class People {
  constructor(scene, places) { this.scene = scene; this.P = Object.fromEntries(places.map(p => [p.k, p])); this.L = T.routes[1]; this.list = []; this.make(); }
  make() {
    const { P, L } = this, at = k => progress(P[k].x, P[k].z, L).d, D = { col: at('col'), c2: at('camp2'), c1: at('camp1'), bal: at('balcony'), bc: at('bc') }; this.D = D;
    const walk = (suit, am, d, v, o) => this.list.push(new Person(this.scene, suit, { am, d0: d, v, off: (Math.random() - .5) * .8, ...o })), stand = (suit, am, k, dx, dz, face, o) => this.list.push(new Person(this.scene, suit, { am, x: P[k].tx + dx - (k === 'col' ? 18 : k === 'camp1' ? 20 : 0), z: P[k].tz + dz - (k === 'col' ? 7 : k === 'camp1' ? 10 : 0), face, v: 0, ...o }));
    // afternoon: the summit has emptied. Dawa follows the skier down on foot; two stragglers are on their way to the tents; a pair head for Camp 3
    walk('dawa', false, 0, .55, { dawa: true, end: D.col - 25, off: -2.2 }); walk('dark', false, D.bal + 330, .42, { end: D.col - 18 }); walk('orange', false, D.bal + 372, .42, { end: D.col - 14 }); walk('red', false, D.col + 420, .5); walk('blue', false, D.col + 455, .5);
    for (const [s, x, z, f] of [['red', 11, 9, 2.2], ['red', 9, 4, 1.2], ['orange', 16, 12, -.6], ['red', 20, 5, 3], ['dark', 17, 1, 2.4], ['red', 25, 9, -2]]) stand(s, false, 'col', x, z, f, { pole: false, pack: s === 'orange' });
    // morning: loads went up through the icefall in the dark, so those teams are now arriving at Camp 1 and in the Cwm; others are on the way down
    walk('orange', true, D.c2 + 210, .8); walk('red', true, D.c1 - 330, -.6); walk('yellow', true, D.c1 - 345, -.6); walk('blue', true, D.c1 - 372, -.6); walk('dark', true, D.c1 + 130, -.45); walk('red', true, D.c1 + 152, -.45); walk('orange', true, D.c1 + 640, .5); walk('blue', true, D.c1 + 668, .5); walk('yellow', true, D.bc - 420, .7);
    for (const [s, x, z, f] of [['orange', 15, -14, 2.6], ['red', 18, -17, -1.2], ['blue', 11, -18, 1.4], ['dark', 22, -9, .4]]) stand(s, null, 'camp2', x, z, f, { pole: false, pack: false });
    for (const [s, x, z, f] of [['yellow', 17, 9, 2], ['red', 21, 14, -1]]) stand(s, true, 'camp1', x, z, f, { pole: false, pack: false });
    ['red', 'blue', 'orange', 'dark', 'yellow', 'red', 'blue', 'dark'].forEach((s, i) => stand(s, null, 'bc', -8 - Math.abs(i - 3.5) * 1.3, (i - 3.5) * 2.1, 0, { pole: false, pack: false, crowd: true }));
  }
  reset(am, d) { // d: how far down the climbing route the skier starts
    for (const p of this.list) {
      p.on = p.am === null || p.am === am; p.d = p.d0; p.wait = 0; p.wave = 0; p.litT = 0; p.stand = null; p.dn = 0;
      if (p.dawa) { p.d = d < 12 ? 0 : Math.max(0, d - 70 - d * .12); p.wait = d < 12 ? 14 : 0; p.on = p.on && d < this.D.col + 400; } // he is on foot, so the further down you start the further back he is
      else if (p.v && Math.abs(p.d - d) < 25) p.d += p.v > 0 ? 45 : -45;
      if (!p.on) p.g.visible = p.sh.visible = false;
    }
  }
  step(dt, s, cam, sun, active) {
    let hit = null; this.near = null; if (active && s.speed > 2) for (const q of tents) if (Math.hypot(q[0] - s.p.x, q[1] - s.p.z) < q[2] && Math.abs(height(q[0], q[1], 1) - s.p.y) < 2.5) hit = 'You skied into a tent';
    for (const p of this.list) {
      if (!p.on) continue; let x, z, moving = 0, up = 0;
      if (p.v) {
        if (active && p.wait > 0) p.wait -= dt; const end = p.end ?? (p.v > 0 ? this.L.len - 60 : this.D.c2 - 40), left = (end - p.d) * Math.sign(p.v); moving = left > 0 && p.wait <= 0 ? 1 : 0;
        if (active && moving) { const rest = Math.sin((p.ph + p.d * .35)) > .82 ? .25 : 1; p.d += p.v * rest * dt; p.dn += dt * (Math.abs(p.v) * 5 + 1.2) * rest; } // short steps, with pauses for breath
        const a = along(p.d, this.L), b = along(p.d + 3, this.L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = Math.sign(p.v); x = a[0] - (b[1] - a[1]) / l * p.off; z = a[1] + (b[0] - a[0]) / l * p.off; p.face = Math.atan2(w * (b[0] - a[0]), -w * (b[1] - a[1])); up = w < 0 ? 1 : 0;
      } else { x = p.x; z = p.z; }
      const dc = Math.hypot(x - cam.x, z - cam.z), vis = dc < 1600; p.g.visible = vis; p.sh.visible = vis && dc < 500; if (!vis) continue;
      if (dc < 700 || !p.y) p.y = height(x, z, 1); const y = p.y, ds = Math.hypot(x - s.p.x, z - s.p.z), close = active && ds < (p.crowd ? 120 : 26);
      if (active && ds < 1.0 && Math.abs(y - s.p.y) < 2 && s.speed > 4) hit = 'You ran into a climber'; if (p.v && !p.dawa && ds > 25 && ds < 130) this.near = p;
      // turn to look, and wave as the skier goes by
      const want = close && (!moving || ds < 14) ? Math.atan2(s.p.x - x, -(s.p.z - z)) : p.face; let e = want - p.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); p.yaw = p.seen ? p.yaw + e * Math.min(1, dt * 3) : want; p.seen = true; p.wave += ((close ? 1 : 0) - p.wave) * Math.min(1, dt * 3);
      p.ph += dt * .8; const k = moving ? Math.sin(p.dn) : 0, bob = Math.sin(p.ph) * .012; p.g.position.set(x, y - .02 + bob * .4, z); p.g.rotation.set(-(moving ? .10 + up * .14 : .02), -p.yaw, 0, 'YXZ');
      p.legs[0].rotation.x = k * .38; p.legs[1].rotation.x = -k * .38; const idle = Math.sin(p.ph * .7 + p.d0 || 0) * .05; p.arms[0].rotation.set(-k * .3 + .12 + idle, 0, -.10 - p.wave * (2.55 + Math.sin(p.ph * 9) * .28)); p.arms[1].rotation.set(k * .3 + .18 - idle, 0, .10);
      if (p.sh.visible) {
        if ((p.litT -= dt) <= 0) { p.litT = 1.5; const l = Math.hypot(sun.x, sun.z) || 1; let lit = sun.y > .02 ? 1 : 0; for (let t = 12; lit && t < 7000; t *= 1.35) if (base(x + sun.x / l * t, z + sun.z / l * t) > y + 1.5 + sun.y / l * t) lit = 0; p.litW = lit; } p.lit += ((p.litW || 0) - p.lit) * Math.min(1, dt * 2);
        const l = Math.hypot(sun.x, sun.z) || 1, dx = -sun.x / l, dz = -sun.z / l; let t = clamp(1.75 * l / Math.max(sun.y, .05), .8, 9); const hy = height(x + dx * t, z + dz * t, 1); const tl = t; t = clamp(1.75 / Math.max(.12, sun.y / l + (hy - y) / tl), .6, 11);
        const f = new V3(dx * t, height(x + dx * t, z + dz * t, 1) - y, dz * t), L2 = f.length(); f.normalize(); const r = new V3().crossVectors(f, UP).normalize(), n = new V3().crossVectors(r, f); p.sh.matrixAutoUpdate = false; p.sh.matrix.makeBasis(r.multiplyScalar(.8), f.clone().multiplyScalar(L2), n).setPosition(x, y + .05, z); p.sh.matrixWorldNeedsUpdate = true; p.sh.material.uniforms.a.value = p.lit * .5 * clamp(1 - dc / 500, 0, 1);
      }
    } return hit;
  }
}
// the trodden trail from the summit to the South Col: a line of boot prints in the snow
export function bootTrack(scene, to) {
  const L = T.routes[1], n = Math.floor(to / .42), g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'varying vec2 u;varying float d;void main(){u=uv;vec4 p=viewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying float d;void main(){float r=length((u-.5)*vec2(2.2,2.));gl_FragColor=vec4(.17,.28,.44,smoothstep(1.,.45,r)*mix(.8,.55,smoothstep(20.,120.,d))*(1.-smoothstep(200.,700.,d)));}' }), n);
  const M = new M4(), h = (x, z) => height(x, z, 1), rnd = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i < n; i++) { const d = 1.5 + i * .42, a = along(d, L), b = along(d + 3, L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, o = (i % 2 ? .17 : -.17) + (rnd(i) - .5) * .28 + Math.sin(d * .11) * .35, x = a[0] - fz * o, z = a[1] + fx * o, y = h(x, z), f = new V3(fx, h(x + fx * .5, z + fz * .5) - y, fz), r = new V3(-fz, h(x - fz * .5, z + fx * .5) - y, fx); f.y *= 2; r.y *= 2; const nn = new V3().crossVectors(r, f).normalize().multiplyScalar(-1); if (nn.y < 0) nn.negate(); M.makeBasis(r.normalize().multiplyScalar(.24 + rnd(i + 5) * .12), nn, f.normalize().multiplyScalar(-(.42 + rnd(i + 9) * .2))).setPosition(x, y + .045, z); m.setMatrixAt(i, M); }
  m.material.side = THREE.DoubleSide; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m;
}
