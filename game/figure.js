// The skier's body and kit. skier.js moves the parts; this file only makes them.
import * as THREE from 'three';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, H = Math.PI / 2;
const NAVY = 0x08306b, BLUE = 0x0b54ae, BLK = 0x0e1217, GREY = 0x3a424c, STEEL = 0xb4bcc4, WHITE = 0xe6ebef, RED = 0xc5281a, ORANGE = 0xef9a14, SKIN = 0x9a6a50;

// a round part from a profile of [height, radius, colour], lowest first; repeat a height to change colour sharply
function round(prof, seg = 20, wob = 0) {
  const P = [], U = [], C = [], I = [], c = new THREE.Color(), y0 = prof[0][0], y1 = prof[prof.length - 1][0];
  prof.forEach(([y, r, col], j) => { c.set(col); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, q = Math.max(r, 1e-4) * (1 + wob * Math.sin(a * 3 + y * 40) * .5 + wob * Math.sin(a * 5 - y * 63) * .5); P.push(Math.sin(a) * q, y, Math.cos(a) * q); U.push(i / seg, (y - y0) / (y1 - y0)); C.push(c.r, c.g, c.b); if (j && i) { const k = j * (seg + 1) + i; I.push(k - seg - 2, k - seg - 1, k, k - seg - 2, k, k - 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j < prof.length; j++) { const a = j * (seg + 1), b = a + seg, v = new V3().fromBufferAttribute(n, a).add(new V3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g;
}
// a quilted section: n padded tubes between two heights
const quilt = (y0, y1, r0, r1, n, col, puff = .014) => { const o = []; for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6); o.push([y0 + (y1 - y0) * t, r0 + (r1 - r0) * t + puff * (Math.sqrt(Math.abs(Math.sin(t * n * Math.PI))) - .6), col]); } return o; };
const dome = (y, r, col, up) => Array.from({ length: 6 }, (_, i) => { const a = (up ? i : 5 - i) / 5 * H; return [y + (up ? 1 : -1) * Math.sin(a) * r * .8, Math.cos(a) * r, col]; });
function join(list) { // [geometry, colour or null to keep its own, position, scale, rotation]
  const P = [], N = [], U = [], C = [], c = new THREE.Color(), v = new V3(), nm = new THREE.Matrix3();
  for (const [g0, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]] of list) { const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes, m = new M4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s)); nm.getNormalMatrix(m); if (col !== null) c.set(col);
    for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv.getX(i), a.uv.getY(i)); if (col === null) C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); else C.push(c.r, c.g, c.b); } }
  const o = new THREE.BufferGeometry(); for (const [k, d, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) o.setAttribute(k, new THREE.Float32BufferAttribute(d, n)); return o;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), rod = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 10), ball = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b), ring = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, 28, arc), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);

function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function cloth() { // creases and a fine weave, as a height map
  let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const t = new THREE.CanvasTexture(canvas(256, 256, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); x.filter = 'blur(2px)';
    for (let i = 0; i < 90; i++) { const X = R() * w, Y = R() * h, L = 20 + R() * 60, d = (R() - .5) * 26, up = R() < .5; x.strokeStyle = up ? 'rgba(235,235,235,.5)' : 'rgba(20,20,20,.5)'; x.lineWidth = 2 + R() * 5; for (const ox of [-w, 0, w]) { x.beginPath(); x.moveTo(X + ox, Y); x.quadraticCurveTo(X + ox + L / 2, Y + d, X + ox + L, Y + (R() - .5) * 14); x.stroke(); } }
    x.filter = 'none'; x.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < w; i += 4) { x.fillRect(i, 0, 1, h); x.fillRect(0, i, w, 1); } })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function skyBall() { // what shiny things reflect: dark blue overhead, bright horizon, snow below, one sun
  const t = new THREE.CanvasTexture(canvas(256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); [[0, '#0b2a66'], [.35, '#2f6cbd'], [.49, '#b9dcf5'], [.51, '#8ea6c4'], [.6, '#dfe8f2'], [1, '#c4d2e4']].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#54647c'; x.beginPath(); x.moveTo(0, h * .52); for (let i = 0; i <= 32; i++) x.lineTo(i * 8, h * (.5 - (Math.abs(Math.sin(i * 1.7)) * .5 + Math.abs(Math.sin(i * .9)) * .5) * .07)); x.lineTo(w, h * .52); x.fill();
    const s = x.createRadialGradient(170, 34, 1, 170, 34, 20); s.addColorStop(0, '#fff'); s.addColorStop(.25, '#fff6e0'); s.addColorStop(1, 'rgba(255,240,210,0)'); x.fillStyle = s; x.fillRect(140, 8, 60, 60); })); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function topSheet() { const t = new THREE.CanvasTexture(canvas(64, 1024, (x, w, h) => { x.fillStyle = '#c9301c'; x.fillRect(0, 0, w, h); x.fillStyle = '#10151c'; x.fillRect(0, 400, w, 230); const band = (y, d, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y - 60); x.lineTo(w, y - 60 + d); x.lineTo(0, y + d); x.fill(); }; band(230, 60, '#eef1f4'); band(310, 16, '#eef1f4'); band(760, 60, '#eef1f4'); band(845, 16, '#eef1f4'); band(60, 40, '#10151c'); band(1000, 60, '#10151c'); x.fillStyle = 'rgba(180,190,200,.9)'; x.fillRect(0, 0, 3, h); x.fillRect(w - 3, 0, 3, h); })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

export function figure(o, scene) {
  const env = skyBall(), bump = cloth(), soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74, bumpMap: bump, bumpScale: 2.2, envMap: env, envMapIntensity: .22 }), hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, envMap: env, envMapIntensity: .55 }), metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .26, metalness: .9, envMap: env, envMapIntensity: 1.1 }), lens = new THREE.MeshStandardMaterial({ color: 0xd9771c, roughness: .06, metalness: .95, envMap: env, envMapIntensity: 1.5 }), sheet = new THREE.MeshStandardMaterial({ map: topSheet(), roughness: .32, envMap: env, envMapIntensity: .4 });
  o.g = new THREE.Group(); o.fig = new THREE.Group(); o.g.add(o.fig); // the parts themselves are never drawn: see rig()
  const parts = [], add = (geo, m, par = o.fig) => { const q = new THREE.Mesh(geo, m); par.add(q); parts.push(q); return q; };

  // skis, bindings and boots
  const boot = join([[box(.088, .022, .30), BLK, [0, .036, -.02]], [round([[0, .048, GREY], [.03, .056, GREY], [.075, .052, GREY], [.10, .03, GREY], [.112, 0, GREY]], 16), null, [0, .045, -.035], [.86, 1, 2.5]], [round([[0, .062, WHITE], [.08, .067, WHITE], [.17, .069, WHITE], [.17, .074, BLK], [.20, .074, BLK], [.20, .05, BLK]], 18), null, [0, .11, .025], [.95, 1, 1.12], [-.17, 0, 0]], [box(.05, .15, .02), GREY, [0, .20, -.055], [1, 1, 1], [-.20, 0, 0]]]);
  const bind = join([[box(.066, .014, .13), GREY, [0, .017, -.17]], [box(.074, .034, .05), STEEL, [0, .035, -.185]], [rod(.006, .09), STEEL, [0, .056, -.165], [1, 1, 1], [0, 0, H]], [box(.062, .014, .13), GREY, [0, .017, .15]], [box(.058, .058, .065), STEEL, [0, .046, .165]], [box(.022, .012, .09), RED, [0, .08, .185], [1, 1, 1], [.35, 0, 0]], ...[.145, .19, .235].map(y => [box(.045, .010, .012), STEEL, [.045, y, -.045 + (y - .14) * -.1], [1, 1, 1], [0, -.7, 0]])]);
  o.skis = [-1, 1].map(sd => { const g = new THREE.Group(); o.g.add(g); const sh = new THREE.BoxGeometry(.104, .016, 1.78, 2, 1, 40), a = sh.attributes.position;
    for (let i = 0; i < a.count; i++) { const z = a.getZ(i), t = Math.max(0, -z - .60), u = Math.max(0, z - .78); a.setY(i, (a.getY(i)) * (1 - Math.min(.5, Math.abs(z) * .5)) + t * t * 2.3 + u * u * 2.2); a.setX(i, a.getX(i) * (.74 + .26 * Math.min(1, z * z * 2.2)) * Math.sqrt(Math.max(.03, 1 - Math.pow(Math.max(0, t - .12) / .175, 2))) * (1 - Math.min(.35, u * 3.4))); } sh.computeVertexNormals();
    add(sh, sheet, g); (o.boots ||= []).push(add(boot, hard, g)); add(bind, metal, g); g.sd = sd; return g; });

  // trousers' seat, laid on its side by skier.js, so its length runs left to right
  o.hip = add(round([...dome(-.085, .128, NAVY, 0), [-.04, .141, NAVY], [.04, .141, NAVY], ...dome(.085, .128, NAVY, 1)], 20, .03), soft); o.hip.rotation.z = H;

  // jacket: quilted body, dark yoke, stand-up collar
  o.torso = new THREE.Group(); o.fig.add(o.torso);
  add(join([[round([[-.06, .135, BLK], [-.03, .160, BLK], [0, .165, BLK], [0, .163, BLUE], ...quilt(.0, .36, .163, .178, 6, BLUE), ...quilt(.36, .47, .178, .145, 2, NAVY), [.50, .115, NAVY], [.535, .092, NAVY], [.60, .096, NAVY], [.615, .09, NAVY], [.605, .07, BLK]], 28, .012), null, [0, 0, 0], [1.13, 1, .84]],
    ...[-1, 1].map(s => [round([...dome(-.02, .076, NAVY, 0), ...dome(.02, .076, NAVY, 1)], 14), null, [s * .188, .435, 0], [1, 1, .95], [0, 0, H]])]), soft, o.torso);
  const strap = (s, z) => [round([[0, .020, BLK], [.31, .020, BLK]], 8), null, [s * .092, .165, z], [1.25, 1, .42], [s * 0, 0, s * .06]];
  add(join([[box(.010, .50, .008), ORANGE, [0, .28, -.151]], [box(.016, .04, .012), WHITE, [0, .50, -.128]], strap(-1, -.147), strap(1, -.147), [box(.20, .016, .012), BLK, [0, .345, -.158]], [box(.03, .024, .014), GREY, [0, .345, -.164]],
    // climbing harness: belt, gear loops and slings
    [ring(.170, .017), ORANGE, [0, .005, 0], [1.1, .85, 1.3], [H, 0, 0]], ...[-1, 1].flatMap(s => [[ring(.05, .006, Math.PI), BLK, [s * .186, -.012, .02], [1, 1, 1], [0, H, Math.PI]], [ring(.045, .006, Math.PI), BLK, [s * .14, -.012, .115], [1, 1, 1], [0, .7 * s, Math.PI]]]),
    [box(.052, .08, .026), BLK, [-.10, .40, -.152]], [rod(.004, .13), BLK, [-.118, .50, -.150]]]), hard, o.torso); // radio on the shoulder strap
  add(join([...[-1, 1].flatMap(s => [[ring(.022, .0042), STEEL, [s * .192, -.075, .02], [.75, 1.3, 1], [0, H, 0]], [ring(.020, .0042), RED, [s * .145, -.07, .118], [.75, 1.3, 1], [0, .7 * s, 0]]]), [rod(.011, .15, .009), STEEL, [.196, -.13, .02]], [box(.012, .05, .02), STEEL, [0, .005, -.158]]]), metal, o.torso);
  // pack: body, lid, side pockets, straps, an ice axe and a coil of rope
  o.pk = add(join([[round([...dome(-.13, .118, BLK, 0), [-.10, .130, BLK], [0, .134, 0x171c23], [.10, .130, 0x171c23], ...dome(.13, .118, 0x171c23, 1)], 20, .03), null, [0, .30, .222], [1.12, 1, .84]], [round([...dome(-.02, .10, RED, 0), ...dome(.02, .10, RED, 1)], 18, .03), null, [0, .505, .212], [1.25, .62, 1]], ...[-1, 1].map(s => [round([...dome(-.05, .045, GREY, 0), ...dome(.05, .045, GREY, 1)], 12, .03), null, [s * .142, .22, .225]]), ...[0, 1, 2, 3].map(i => [ring(.066 + i * .002, .0095), ORANGE, [(i - 1.5) * .017, .43, .325], [1, 1.1, 1], [.15, H + (i - 1.5) * .06, 0]])]), soft, o.torso);
  add(join([...[-1, 1].map(s => [box(.014, .44, .008), GREY, [s * .062, .32, .336]]), ...[.18, .40].map(y => [box(.285, .013, .20), GREY, [0, y, .235]])]), hard, o.torso);
  add(join([[rod(.0085, .56), STEEL, [.105, .33, .352]], [box(.014, .024, .13), STEEL, [.105, .61, .325], [1, 1, 1], [.12, 0, 0]], [new THREE.ConeGeometry(.013, .11, 6), STEEL, [.105, .595, .43], [1, 1, 1], [H + .3, 0, 0]], [new THREE.ConeGeometry(.0085, .05, 6), STEEL, [.105, .03, .352], [1, 1, 1], [Math.PI, 0, 0]]]), metal, o.torso);

  // helmet with vents, goggles, face, neck gaiter and the camera
  o.head = new THREE.Group(); o.torso.add(o.head); o.head.position.y = .70;
  // the shell is cut away over the face, with a rim along its edge
  const edge = a => { const f = Math.min(1, Math.max(0, (-Math.cos(a) - .15) / .5)); return Math.PI * (.60 - .195 * f * f * (3 - 2 * f)); }, at = (a, th, R = .130) => new V3(Math.sin(a) * Math.sin(th) * R, Math.cos(th) * R, Math.cos(a) * Math.sin(th) * R);
  const shell = new THREE.PlaneGeometry(1, 1, 40, 14), sp = shell.attributes.position; for (let i = 0; i < sp.count; i++) { const a = (sp.getX(i) + .5) * Math.PI * 2, v = at(a, (.5 - sp.getY(i)) * edge(a)), n = v.clone().normalize(); sp.setXYZ(i, v.x, v.y, v.z); shell.attributes.normal.setXYZ(i, n.x, n.y, n.z); }
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return at(a, edge(a)); }), true), 60, .0062, 6, true);
  add(join([[shell, WHITE, [0, .022, .006], [.96, .98, 1.12]], [rim, BLK, [0, .022, .006], [.96, .98, 1.12]], [box(.020, .006, .25), RED, [0, .1505, .006], [1, 1, .55]], ...[-1, 1].flatMap(s => [[new THREE.TorusGeometry(.129, .006, 5, 20, 1.5), RED, [s * .030, .022, .006], [1.12, .98, 1], [0, H, .72]], ...[-.035, .015, .065].map(z => [cap(.0065, .026), BLK, [s * .062, .132 - Math.abs(z - .01) * .28, z], [1, .7, 1], [H, 0, 0]]), [ball(.043, 14, 10), BLK, [s * .102, -.048, .012], [.45, 1.15, 1]], [box(.008, .022, .16), BLK, [s * .1255, .012, .02], [1, 1, 1], [0, s * .05, 0]]]), [box(.17, .024, .008), BLK, [0, .014, .148]]]), hard, o.head);
  add(join([[ball(.094), SKIN, [0, -.038, -.038]], [ball(.016, 8, 6), SKIN, [0, -.045, -.134], [.9, 1.2, 1]], [round([[-.18, .108, BLK], [-.13, .098, BLK], [-.09, .096, BLK], [-.062, .099, BLK], [-.055, .088, BLK]], 18, .04), null, [0, 0, -.012]]]), soft, o.head);
  add(join([[new THREE.SphereGeometry(.0975, 24, 14, Math.PI * 1.08, Math.PI * .84, Math.PI * .295, Math.PI * .41), BLK, [0, .004, -.046]]]), hard, o.head); add(new THREE.SphereGeometry(.098, 24, 14, Math.PI * 1.13, Math.PI * .74, Math.PI * .34, Math.PI * .32), lens, o.head).position.set(0, .004, -.046);
  add(join([[box(.046, .038, .052), BLK, [0, .186, -.022]], [rod(.013, .012), GREY, [0, .188, -.052], [1, 1, 1], [H, 0, 0]], [box(.030, .024, .034), GREY, [0, .158, -.018]]]), hard, o.head);

  // arms and legs. Height runs away from the body, so the last colours are the cuffs
  // each limb also comes as two halves, for when the bone breaks
  const halves = new Map(), limb = p => { const g = round(p, 18, .045), k = p.findIndex(q => q[0] > 0), [y0, r0] = p[k - 1], [y1, r1] = p[k], r = r0 + (r1 - r0) * (0 - y0) / (y1 - y0), c = p[k][2]; halves.set(g, [round([...p.slice(0, k), [0, r, c], [.022, r * .72, c], [.032, 0, c]], 18, .045), round([[-.032, 0, c], [-.022, r * .72, c], [0, r, c], ...p.slice(k)], 18, .045)]); return g; };
  const thigh = limb([...dome(-.20, .098, NAVY, 0), [-.12, .106, NAVY], [0, .096, NAVY], [.10, .086, NAVY], [.10, .088, BLK], [.17, .089, BLK], ...dome(.19, .084, BLK, 1)]), shin = limb([...dome(-.19, .084, BLK, 0), [-.12, .086, BLK], [-.12, .084, NAVY], [-.03, .086, NAVY], [.06, .080, NAVY], [.06, .084, BLK], [.16, .088, BLK], [.24, .092, BLK], [.265, .088, BLK], [.262, .06, BLK]].map(q => [q[0] * .81, q[1], q[2]])); // from the knee to the top of the boot
  const upper = limb([...dome(-.115, .076, NAVY, 0), [-.05, .079, NAVY], [-.05, .077, BLUE], ...quilt(-.05, .10, .076, .064, 3, BLUE, .010), ...dome(.12, .062, BLUE, 1)]), fore = limb([...dome(-.115, .062, BLUE, 0), ...quilt(-.10, .055, .064, .054, 3, BLUE, .009), [.055, .058, BLK], [.075, .064, BLK], [.13, .058, BLK]]);
  const hand = join([[ball(.048, 14, 10), BLK, [0, 0, 0], [.95, 1.1, 1.15]], ...[-1.5, -.5, .5, 1.5].map(k => [cap(.0135, .042), GREY, [k * .021, -.012, -.046], [1, 1, 1], [.5, 0, 0]]), [cap(.014, .034), GREY, [.030, .018, -.026], [1, 1, 1], [.9, 0, -.7]]]);
  o.legs = [-1, 1].map(() => [add(thigh, soft), add(shin, soft)]); o.arms = [-1, 1].map(() => [add(upper, soft), add(fore, soft), add(hand, soft)]);
  const half = l => l.slice(0, 2).map(m => halves.get(m.geometry).map(g => { const q = add(g, soft); q.visible = false; return q; })); o.bits = { legs: o.legs.map(half), arms: o.arms.map(half) };
  const pole = join([[rod(.0055, .62, .0075), ORANGE, [0, -.24, 0]], [rod(.0045, .52, .0055), 0xd9dee2, [0, -.79, 0]], [rod(.0085, .03), BLK, [0, -.54, 0]], [rod(.015, .14, .017), BLK, [0, .02, 0]], [rod(.022, .014, .019), BLK, [0, .095, 0]], [ring(.035, .003), GREY, [.012, .05, .02], [.6, 1, 1], [0, .8, 0]], [rod(.042, .008, .034), BLK, [0, -1.0, 0]], ...[0, 1, 2].map(i => [box(.075, .005, .010), GREY, [0, -.995, 0], [1, 1, 1], [0, i * 1.05, 0]]), [new THREE.ConeGeometry(.005, .05, 6), STEEL, [0, -1.07, 0], [1, 1, 1], [Math.PI, 0, 0]]]);
  o.poles = [-1, 1].map(() => { const g = new THREE.Group(); o.fig.add(g); add(pole, hard, g); return g; });
  rig(o, parts, scene);
}
// Thirty-odd parts would be thirty-odd things to draw, and again for his shadow. So the parts only say where everything goes, and what is drawn is one shape for each material, each part of it carried along by its own bone.
function rig(o, parts, scene) {
  const bones = parts.map(() => new THREE.Bone()), sk = new THREE.Skeleton(bones, bones.map(() => new M4())), at = o.g.position, ball = new THREE.Sphere(new V3(0, .9, 0), 2.6);
  const shown = q => { for (; q !== o.g; q = q.parent) if (!q.visible) return false; return true; };
  sk.update = function () { parts.forEach((q, i) => { const k = i * 16; if (!shown(q)) return this.boneMatrices.fill(0, k, k + 16); /* folded away to nothing */ const e = q.matrixWorld.elements; for (let j = 0; j < 16; j++) this.boneMatrices[k + j] = e[j]; this.boneMatrices[k + 12] -= at.x; this.boneMatrices[k + 13] -= at.y; this.boneMatrices[k + 14] -= at.z; }); if (this.boneTexture) this.boneTexture.needsUpdate = true; }; // places are kept as metres from his feet, as small numbers are the exact ones
  o.skin = [...new Set(parts.map(q => q.material))].map(mat => {
    const mine = parts.filter(q => q.material === mat), keys = ['position', 'normal', 'uv', ...mat.vertexColors ? ['color'] : []], A = Object.fromEntries(keys.map(k => [k, []])), I = [], B = []; for (const q of mine) { const g = q.geometry, c = g.attributes.position.count, k0 = B.length / 4, b = parts.indexOf(q); for (const k of keys) for (const v of g.attributes[k].array) A[k].push(v); for (let i = 0; i < c; i++) B.push(b, 0, 0, 0); if (g.index) for (const i of g.index.array) I.push(k0 + i); else for (let i = 0; i < c; i++) I.push(k0 + i); }
    const g = new THREE.BufferGeometry(); for (const k of keys) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], k === 'uv' ? 2 : 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(B.map((_, i) => i % 4 ? 0 : 255), 4, true)); g.setIndex(I);
    const m = new THREE.SkinnedMesh(g, mat); m.bindMode = 'detached'; m.bind(sk, new M4()); m.boundingSphere = ball; m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
  o.show = () => { for (const m of o.skin) { m.visible = o.g.visible; m.position.copy(at); m.frustumCulled = !o.rag; } };
}
