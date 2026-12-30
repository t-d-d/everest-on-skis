// The skier's body and kit. skier.js moves the parts; this file only makes them.
import * as THREE from 'three';
import { MOUNTAIN } from './day.js';
const V3 = THREE.Vector3,
  M4 = THREE.Matrix4,
  H = Math.PI / 2;
const { suit: SUIT, dust: DUST } = MOUNTAIN.world; // a spacesuit in place of ski clothes
const [NAVY, BLUE, BLK, GREY] = SUIT ? [0xc3c9ce, 0xe9ecee, 0x474e57, 0x8a929a] : [0x08306b, 0x0b54ae, 0x0e1217, 0x3a424c];
const STEEL = 0xb4bcc4,
  WHITE = 0xe6ebef,
  RED = 0xc5281a,
  ORANGE = 0xef9a14,
  SKIN = 0x9a6a50;

// a round part from a profile of [height, radius, colour], lowest first; repeat a height to change colour sharply
function round(prof, seg = 20, wob = 0) {
  const P = [],
    U = [],
    C = [],
    I = [],
    c = new THREE.Color(),
    y0 = prof[0][0],
    y1 = prof[prof.length - 1][0];
  prof.forEach(([y, r, col], j) => {
    c.set(col);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        q = Math.max(r, 1e-4) * (1 + wob * Math.sin(a * 3 + y * 40) * 0.5 + wob * Math.sin(a * 5 - y * 63) * 0.5);
      P.push(Math.sin(a) * q, y, Math.cos(a) * q);
      U.push(i / seg, (y - y0) / (y1 - y0));
      C.push(c.r, c.g, c.b);
      if (j && i) {
        const k = j * (seg + 1) + i;
        I.push(k - seg - 2, k - seg - 1, k, k - seg - 2, k, k - 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let j = 0; j < prof.length; j++) {
    const a = j * (seg + 1),
      b = a + seg,
      v = new V3().fromBufferAttribute(n, a).add(new V3().fromBufferAttribute(n, b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}
// a quilted section: n padded tubes between two heights
const quilt = (y0, y1, r0, r1, n, col, puff = 0.014) => {
  const o = [];
  for (let i = 0; i <= n * 6; i++) {
    const t = i / (n * 6);
    o.push([y0 + (y1 - y0) * t, r0 + (r1 - r0) * t + puff * (Math.sqrt(Math.abs(Math.sin(t * n * Math.PI))) - 0.6), col]);
  }
  return o;
};
const dome = (y, r, col, up) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = ((up ? i : 5 - i) / 5) * H;
    return [y + (up ? 1 : -1) * Math.sin(a) * r * 0.8, Math.cos(a) * r, col];
  });
function join(list) {
  // [geometry, colour or null to keep its own, position, scale, rotation]
  const P = [],
    N = [],
    U = [],
    C = [],
    c = new THREE.Color(),
    v = new V3(),
    nm = new THREE.Matrix3();
  for (const [g0, col, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0,
      a = g.attributes,
      m = new M4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(...s));
    nm.getNormalMatrix(m);
    if (col !== null) c.set(col);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(m);
      P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
      N.push(v.x, v.y, v.z);
      U.push(a.uv.getX(i), a.uv.getY(i));
      if (col === null) C.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
      else C.push(c.r, c.g, c.b);
    }
  }
  const o = new THREE.BufferGeometry();
  for (const [k, d, n] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['uv', U, 2],
    ['color', C, 3],
  ])
    o.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  return o;
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
  rod = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 10),
  ball = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b),
  ring = (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, 28, arc),
  cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);

function canvas(w, h, f) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
}
function cloth() {
  // creases and a fine weave, as a height map
  let s = 5;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const t = new THREE.CanvasTexture(
    canvas(256, 256, (x, w, h) => {
      x.fillStyle = '#808080';
      x.fillRect(0, 0, w, h);
      x.filter = 'blur(2px)';
      for (let i = 0; i < 90; i++) {
        const X = R() * w,
          Y = R() * h,
          L = 20 + R() * 60,
          d = (R() - 0.5) * 26,
          up = R() < 0.5;
        x.strokeStyle = up ? 'rgba(235,235,235,.5)' : 'rgba(20,20,20,.5)';
        x.lineWidth = 2 + R() * 5;
        for (const ox of [-w, 0, w]) {
          x.beginPath();
          x.moveTo(X + ox, Y);
          x.quadraticCurveTo(X + ox + L / 2, Y + d, X + ox + L, Y + (R() - 0.5) * 14);
          x.stroke();
        }
      }
      x.filter = 'none';
      x.fillStyle = 'rgba(0,0,0,.07)';
      for (let i = 0; i < w; i += 4) {
        x.fillRect(i, 0, 1, h);
        x.fillRect(0, i, w, 1);
      }
    }),
  );
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function skyBall() {
  // what shiny things reflect: dark blue overhead, bright horizon, snow below, one sun
  const t = new THREE.CanvasTexture(
    canvas(256, 128, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      [
        ...(DUST
          ? [
              [0, '#6b4c35'],
              [0.35, '#a87a52'],
              [0.49, '#e0b98c'],
              [0.51, '#6e4027'],
              [0.6, '#a35f38'],
              [1, '#8a4d2c'],
            ]
          : [
              [0, '#0b2a66'],
              [0.35, '#2f6cbd'],
              [0.49, '#b9dcf5'],
              [0.51, '#8ea6c4'],
              [0.6, '#dfe8f2'],
              [1, '#c4d2e4'],
            ]),
      ].forEach(q => g.addColorStop(...q));
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      x.fillStyle = DUST ? '#5a3422' : '#54647c';
      x.beginPath();
      x.moveTo(0, h * 0.52);
      for (let i = 0; i <= 32; i++)
        x.lineTo(i * 8, h * (0.5 - (Math.abs(Math.sin(i * 1.7)) * 0.5 + Math.abs(Math.sin(i * 0.9)) * 0.5) * 0.07));
      x.lineTo(w, h * 0.52);
      x.fill();
      const s = x.createRadialGradient(170, 34, 1, 170, 34, 20);
      s.addColorStop(0, '#fff');
      s.addColorStop(0.25, '#fff6e0');
      s.addColorStop(1, 'rgba(255,240,210,0)');
      x.fillStyle = s;
      x.fillRect(140, 8, 60, 60);
    }),
  );
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function topSheet() {
  const t = new THREE.CanvasTexture(
    canvas(64, 1024, (x, w, h) => {
      x.fillStyle = '#c9301c';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#10151c';
      x.fillRect(0, 400, w, 230);
      const band = (y, d, c) => {
        x.fillStyle = c;
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(w, y - 60);
        x.lineTo(w, y - 60 + d);
        x.lineTo(0, y + d);
        x.fill();
      };
      band(230, 60, '#eef1f4');
      band(310, 16, '#eef1f4');
      band(760, 60, '#eef1f4');
      band(845, 16, '#eef1f4');
      band(60, 40, '#10151c');
      band(1000, 60, '#10151c');
      x.fillStyle = 'rgba(180,190,200,.9)';
      x.fillRect(0, 0, 3, h);
      x.fillRect(w - 3, 0, 3, h);
    }),
  );
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export { join, round, box, rod, ball, ring, cap };
export function figure(o, scene) {
  const env = skyBall(),
    bump = cloth(),
    soft = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.74,
      bumpMap: bump,
      bumpScale: 2.2,
      envMap: env,
      envMapIntensity: 0.22,
    }),
    hard = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, envMap: env, envMapIntensity: 0.55 }),
    metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.9, envMap: env, envMapIntensity: 1.1 }),
    lens = new THREE.MeshStandardMaterial({ color: 0xd9771c, roughness: 0.06, metalness: 0.95, envMap: env, envMapIntensity: 1.5 }),
    sheet = new THREE.MeshStandardMaterial({ map: topSheet(), roughness: 0.32, envMap: env, envMapIntensity: 0.4 });
  // Seen from inside his goggles, the camera is in his head. What is that near him, his head, chest, pack, upper arms and thighs, would be cut open or fill the view, so it is left out of the picture, but not out of his shadow. inside: 1 while it is
  o.inside = { value: 0 };
  // Where his skis and boots go into the snow, some of it lies on them, so that they go under little by little and not along a sharp line. foot, up: where the snow is, and which way is up from it. lies: how high up them it reaches, m
  o.snowed = { foot: { value: new V3() }, up: { value: new V3(0, 1, 0) }, lies: { value: 0 } };
  for (const m of [soft, hard, metal, lens, sheet]) {
    m.onBeforeCompile = s => {
      s.uniforms.uInside = o.inside;
      s.uniforms.uFoot = o.snowed.foot;
      s.uniforms.uUp = o.snowed.up;
      s.uniforms.uLies = o.snowed.lies;
      s.vertexShader =
        'attribute float near;uniform float uInside;uniform vec3 uFoot,uUp;varying float vOut;varying vec3 vAt;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz-uFoot; vOut=dot(vAt,uUp); if(uInside*near>.5) gl_Position=vec4(2.,2.,2.,1.);',
        );
      s.fragmentShader =
        `uniform float uLies; uniform vec3 uUp; varying float vOut; varying vec3 vAt; float grain(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=vec4(0.,157.,113.,270.)+dot(i,vec3(1.,157.,113.)); vec4 a=mix(fract(sin(h)*43758.5),fract(sin(h+1.)*43758.5),f.x); vec2 b=mix(a.xz,a.yw,f.y); return mix(b.x,b.y,f.z); }\n` +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\nfloat snowy=0.; if(uLies>0.&&vOut<uLies*2.){ snowy=1.-smoothstep(uLies*.25,uLies,vOut+uLies*(.9*grain(vAt*31.+40.)+.5*grain(vAt*83.+90.)-.7)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.79,.85),snowy); }',
          )
          .replace(
            '#include <normal_fragment_maps>',
            '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize((viewMatrix*vec4(uUp,0.)).xyz),snowy));',
          ) // it takes the light as the snow round it does
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,1.,snowy);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-snowy;');
    };
    m.customProgramCacheKey = () => 'inside';
  }
  o.g = new THREE.Group();
  o.fig = new THREE.Group();
  o.g.add(o.fig); // the parts themselves are never drawn: see rig()
  const parts = [],
    add = (geo, m, par = o.fig) => {
      const q = new THREE.Mesh(geo, m);
      par.add(q);
      parts.push(q);
      return q;
    };

  // skis, bindings and boots
  const boot = join([
    [box(0.088, 0.022, 0.3), BLK, [0, 0.036, -0.02]],
    [
      round(
        [
          [0, 0.048, GREY],
          [0.03, 0.056, GREY],
          [0.075, 0.052, GREY],
          [0.1, 0.03, GREY],
          [0.112, 0, GREY],
        ],
        16,
      ),
      null,
      [0, 0.045, -0.035],
      [0.86, 1, 2.5],
    ],
    [
      round(
        [
          [0, 0.062, WHITE],
          [0.08, 0.067, WHITE],
          [0.17, 0.069, WHITE],
          [0.17, 0.074, BLK],
          [0.2, 0.074, BLK],
          [0.2, 0.05, BLK],
        ],
        18,
      ),
      null,
      [0, 0.11, 0.025],
      [0.95, 1, 1.12],
      [-0.17, 0, 0],
    ],
    [box(0.05, 0.15, 0.02), GREY, [0, 0.2, -0.055], [1, 1, 1], [-0.2, 0, 0]],
    ...[0.145, 0.19, 0.235].map(y => [box(0.045, 0.01, 0.012), STEEL, [0.045, y, -0.045 + (y - 0.14) * -0.1], [1, 1, 1], [0, -0.7, 0]]), // buckles
  ]);
  const bind = join([
    [box(0.066, 0.014, 0.13), GREY, [0, 0.017, -0.17]],
    [box(0.074, 0.034, 0.05), STEEL, [0, 0.035, -0.185]],
    [rod(0.006, 0.09), STEEL, [0, 0.056, -0.165], [1, 1, 1], [0, 0, H]],
    [box(0.062, 0.014, 0.13), GREY, [0, 0.017, 0.15]],
    [box(0.058, 0.058, 0.065), STEEL, [0, 0.046, 0.165]],
    [box(0.022, 0.012, 0.09), RED, [0, 0.08, 0.185], [1, 1, 1], [0.35, 0, 0]],
  ]);
  o.skis = [-1, 1].map(sd => {
    const g = new THREE.Group();
    o.g.add(g);
    const sh = new THREE.BoxGeometry(0.104, 0.016, 1.78, 2, 1, 40),
      a = sh.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i),
        t = Math.max(0, -z - 0.6),
        u = Math.max(0, z - 0.78);
      a.setY(i, a.getY(i) * (1 - Math.min(0.5, Math.abs(z) * 0.5)) + t * t * 2.3 + u * u * 2.2);
      a.setX(
        i,
        a.getX(i) *
          (0.74 + 0.26 * Math.min(1, z * z * 2.2)) *
          Math.sqrt(Math.max(0.03, 1 - Math.pow(Math.max(0, t - 0.12) / 0.175, 2))) *
          (1 - Math.min(0.35, u * 3.4)),
      );
    }
    sh.computeVertexNormals();
    add(sh, sheet, g);
    (o.boots ||= []).push(add(boot, hard, g));
    add(bind, metal, g);
    g.sd = sd;
    return g;
  });

  // trousers' seat, laid on its side by skier.js, so its length runs left to right
  o.hip = add(
    round([...dome(-0.085, 0.128, NAVY, 0), [-0.04, 0.141, NAVY], [0.04, 0.141, NAVY], ...dome(0.085, 0.128, NAVY, 1)], 20, 0.03),
    soft,
  );
  o.hip.rotation.z = H;

  // jacket: quilted body, dark yoke, stand-up collar
  o.torso = new THREE.Group();
  o.fig.add(o.torso);
  add(
    join([
      [
        round(
          [
            [-0.06, 0.135, BLK],
            [-0.03, 0.16, BLK],
            [0, 0.165, BLK],
            [0, 0.163, BLUE],
            ...quilt(0.0, 0.36, 0.163, 0.178, 6, BLUE),
            ...quilt(0.36, 0.47, 0.178, 0.145, 2, NAVY),
            [0.5, 0.115, NAVY],
            [0.535, 0.092, NAVY],
            [0.6, 0.096, NAVY],
            [0.615, 0.09, NAVY],
            [0.605, 0.07, BLK],
          ],
          28,
          0.012,
        ),
        null,
        [0, 0, 0],
        [1.13, 1, 0.84],
      ],
      ...[-1, 1].map(s => [
        round([...dome(-0.02, 0.076, NAVY, 0), ...dome(0.02, 0.076, NAVY, 1)], 14),
        null,
        [s * 0.188, 0.435, 0],
        [1, 1, 0.95],
        [0, 0, H],
      ]),
    ]),
    soft,
    o.torso,
  );
  const strap = (s, z) => [
    round(
      [
        [0, 0.02, BLK],
        [0.31, 0.02, BLK],
      ],
      8,
    ),
    null,
    [s * 0.092, 0.165, z],
    [1.25, 1, 0.42],
    [s * 0, 0, s * 0.06],
  ];
  add(
    join([
      [box(0.01, 0.5, 0.008), ORANGE, [0, 0.28, -0.151]],
      [box(0.016, 0.04, 0.012), WHITE, [0, 0.5, -0.128]],
      strap(-1, -0.147),
      strap(1, -0.147),
      [box(0.2, 0.016, 0.012), BLK, [0, 0.345, -0.158]],
      [box(0.03, 0.024, 0.014), GREY, [0, 0.345, -0.164]],
      // climbing harness: belt, gear loops and slings
      [ring(0.17, 0.017), ORANGE, [0, 0.005, 0], [1.1, 0.85, 1.3], [H, 0, 0]],
      ...[-1, 1].flatMap(s => [
        [ring(0.05, 0.006, Math.PI), BLK, [s * 0.186, -0.012, 0.02], [1, 1, 1], [0, H, Math.PI]],
        [ring(0.045, 0.006, Math.PI), BLK, [s * 0.14, -0.012, 0.115], [1, 1, 1], [0, 0.7 * s, Math.PI]],
      ]),
      [box(0.052, 0.08, 0.026), BLK, [-0.1, 0.4, -0.152]],
      [rod(0.004, 0.13), BLK, [-0.118, 0.5, -0.15]],
    ]),
    hard,
    o.torso,
  ); // radio on the shoulder strap
  add(
    join([
      ...[-1, 1].flatMap(s => [
        [ring(0.022, 0.0042), STEEL, [s * 0.192, -0.075, 0.02], [0.75, 1.3, 1], [0, H, 0]],
        [ring(0.02, 0.0042), RED, [s * 0.145, -0.07, 0.118], [0.75, 1.3, 1], [0, 0.7 * s, 0]],
      ]),
      [rod(0.011, 0.15, 0.009), STEEL, [0.196, -0.13, 0.02]],
      [box(0.012, 0.05, 0.02), STEEL, [0, 0.005, -0.158]],
    ]),
    metal,
    o.torso,
  );
  if (SUIT) lifePack(o, add, soft, hard);
  else skiPack(o, add, soft, hard, metal);

  // his head, and the camera on top of it
  o.head = new THREE.Group();
  o.torso.add(o.head);
  o.head.position.y = 0.7;
  if (SUIT) bubble(o, add, soft, hard, lens);
  else helmet(o, add, soft, hard, lens);

  // arms and legs. Height runs away from the body, so the last colours are the cuffs
  // each limb also comes as two halves, for when the bone breaks
  const halves = new Map(),
    limb = q => {
      const p = SUIT ? q.map(([y, r, c]) => [y, r * 1.17, c]) : q; // padded
      const g = round(p, 18, 0.045),
        k = p.findIndex(q => q[0] > 0),
        [y0, r0] = p[k - 1],
        [y1, r1] = p[k],
        r = r0 + ((r1 - r0) * (0 - y0)) / (y1 - y0),
        c = p[k][2];
      halves.set(g, [
        round([...p.slice(0, k), [0, r, c], [0.022, r * 0.72, c], [0.032, 0, c]], 18, 0.045),
        round([[-0.032, 0, c], [-0.022, r * 0.72, c], [0, r, c], ...p.slice(k)], 18, 0.045),
      ]);
      return g;
    };
  const thigh = limb([
      ...dome(-0.2, 0.098, NAVY, 0),
      [-0.12, 0.106, NAVY],
      [0, 0.096, NAVY],
      [0.1, 0.086, NAVY],
      [0.1, 0.088, BLK],
      [0.17, 0.089, BLK],
      ...dome(0.19, 0.084, BLK, 1),
    ]),
    shin = limb(
      [
        ...dome(-0.19, 0.084, BLK, 0),
        [-0.12, 0.086, BLK],
        [-0.12, 0.084, NAVY],
        [-0.03, 0.086, NAVY],
        [0.06, 0.08, NAVY],
        [0.06, 0.084, BLK],
        [0.16, 0.088, BLK],
        [0.24, 0.092, BLK],
        [0.265, 0.088, BLK],
        [0.262, 0.06, BLK],
      ].map(q => [q[0] * 0.81, q[1], q[2]]),
    ); // from the knee to the top of the boot
  const upper = limb([
      ...dome(-0.115, 0.076, NAVY, 0),
      [-0.05, 0.079, NAVY],
      [-0.05, 0.077, BLUE],
      ...quilt(-0.05, 0.1, 0.076, 0.064, 3, BLUE, 0.01),
      ...dome(0.12, 0.062, BLUE, 1),
    ]),
    fore = limb([
      ...dome(-0.115, 0.062, BLUE, 0),
      ...quilt(-0.1, 0.055, 0.064, 0.054, 3, BLUE, 0.009),
      [0.055, 0.058, BLK],
      [0.075, 0.064, BLK],
      [0.13, 0.058, BLK],
    ]);
  const hand = join([
    [ball(0.048, 14, 10), BLK, [0, 0, 0], [0.95, 1.1, 1.15]],
    ...[-1.5, -0.5, 0.5, 1.5].map(k => [cap(0.0135, 0.042), GREY, [k * 0.021, -0.012, -0.046], [1, 1, 1], [0.5, 0, 0]]),
    [cap(0.014, 0.034), GREY, [0.03, 0.018, -0.026], [1, 1, 1], [0.9, 0, -0.7]],
  ]);
  o.legs = [-1, 1].map(() => [add(thigh, soft), add(shin, soft)]);
  o.arms = [-1, 1].map(() => [add(upper, soft), add(fore, soft), add(hand, soft)]);
  const half = l =>
    l.slice(0, 2).map(m =>
      halves.get(m.geometry).map(g => {
        const q = add(g, soft);
        q.visible = false;
        return q;
      }),
    );
  o.bits = { legs: o.legs.map(half), arms: o.arms.map(half) };
  const pole = join([
    [rod(0.0055, 0.62, 0.0075), ORANGE, [0, -0.24, 0]],
    [rod(0.0045, 0.52, 0.0055), 0xd9dee2, [0, -0.79, 0]],
    [rod(0.0085, 0.03), BLK, [0, -0.54, 0]],
    [rod(0.015, 0.14, 0.017), BLK, [0, 0.02, 0]],
    [rod(0.022, 0.014, 0.019), BLK, [0, 0.095, 0]],
    [ring(0.035, 0.003), GREY, [0.012, 0.05, 0.02], [0.6, 1, 1], [0, 0.8, 0]],
    [rod(0.042, 0.008, 0.034), BLK, [0, -1.0, 0]],
    ...[0, 1, 2].map(i => [box(0.075, 0.005, 0.01), GREY, [0, -0.995, 0], [1, 1, 1], [0, i * 1.05, 0]]),
    [new THREE.ConeGeometry(0.005, 0.05, 6), STEEL, [0, -1.07, 0], [1, 1, 1], [Math.PI, 0, 0]],
  ]);
  o.poles = [-1, 1].map(() => {
    const g = new THREE.Group();
    o.fig.add(g);
    add(pole, hard, g);
    return g;
  });
  rig(o, parts, scene);
}
function skiPack(o, add, soft, hard, metal) {
  // pack: body, lid, side pockets, straps, an ice axe and a coil of rope
  o.pk = add(
    join([
      [
        round(
          [
            ...dome(-0.13, 0.118, BLK, 0),
            [-0.1, 0.13, BLK],
            [0, 0.134, 0x171c23],
            [0.1, 0.13, 0x171c23],
            ...dome(0.13, 0.118, 0x171c23, 1),
          ],
          20,
          0.03,
        ),
        null,
        [0, 0.3, 0.222],
        [1.12, 1, 0.84],
      ],
      [round([...dome(-0.02, 0.1, RED, 0), ...dome(0.02, 0.1, RED, 1)], 18, 0.03), null, [0, 0.505, 0.212], [1.25, 0.62, 1]],
      ...[-1, 1].map(s => [
        round([...dome(-0.05, 0.045, GREY, 0), ...dome(0.05, 0.045, GREY, 1)], 12, 0.03),
        null,
        [s * 0.142, 0.22, 0.225],
      ]),
      ...[0, 1, 2, 3].map(i => [
        ring(0.066 + i * 0.002, 0.0095),
        ORANGE,
        [(i - 1.5) * 0.017, 0.43, 0.325],
        [1, 1.1, 1],
        [0.15, H + (i - 1.5) * 0.06, 0],
      ]),
    ]),
    soft,
    o.torso,
  );
  add(
    join([
      ...[-1, 1].map(s => [box(0.014, 0.44, 0.008), GREY, [s * 0.062, 0.32, 0.336]]),
      ...[0.18, 0.4].map(y => [box(0.285, 0.013, 0.2), GREY, [0, y, 0.235]]),
    ]),
    hard,
    o.torso,
  );
  add(
    join([
      [rod(0.0085, 0.56), STEEL, [0.105, 0.33, 0.352]],
      [box(0.014, 0.024, 0.13), STEEL, [0.105, 0.61, 0.325], [1, 1, 1], [0.12, 0, 0]],
      [new THREE.ConeGeometry(0.013, 0.11, 6), STEEL, [0.105, 0.595, 0.43], [1, 1, 1], [H + 0.3, 0, 0]],
      [new THREE.ConeGeometry(0.0085, 0.05, 6), STEEL, [0.105, 0.03, 0.352], [1, 1, 1], [Math.PI, 0, 0]],
    ]),
    metal,
    o.torso,
  );
}
function helmet(o, add, soft, hard, lens) {
  // the shell is cut away over the face, with a rim along its edge
  const edge = a => {
      const f = Math.min(1, Math.max(0, (-Math.cos(a) - 0.15) / 0.5));
      return Math.PI * (0.6 - 0.195 * f * f * (3 - 2 * f));
    },
    at = (a, th, R = 0.13) => new V3(Math.sin(a) * Math.sin(th) * R, Math.cos(th) * R, Math.cos(a) * Math.sin(th) * R);
  const shell = new THREE.PlaneGeometry(1, 1, 40, 14),
    sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const a = (sp.getX(i) + 0.5) * Math.PI * 2,
      v = at(a, (0.5 - sp.getY(i)) * edge(a)),
      n = v.clone().normalize();
    sp.setXYZ(i, v.x, v.y, v.z);
    shell.attributes.normal.setXYZ(i, n.x, n.y, n.z);
  }
  const rim = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        return at(a, edge(a));
      }),
      true,
    ),
    60,
    0.0062,
    6,
    true,
  );
  add(
    join([
      [shell, WHITE, [0, 0.022, 0.006], [0.96, 0.98, 1.12]],
      [rim, BLK, [0, 0.022, 0.006], [0.96, 0.98, 1.12]],
      [box(0.02, 0.006, 0.25), RED, [0, 0.1505, 0.006], [1, 1, 0.55]],
      ...[-1, 1].flatMap(s => [
        [new THREE.TorusGeometry(0.129, 0.006, 5, 20, 1.5), RED, [s * 0.03, 0.022, 0.006], [1.12, 0.98, 1], [0, H, 0.72]],
        ...[-0.035, 0.015, 0.065].map(z => [
          cap(0.0065, 0.026),
          BLK,
          [s * 0.062, 0.132 - Math.abs(z - 0.01) * 0.28, z],
          [1, 0.7, 1],
          [H, 0, 0],
        ]),
        [ball(0.043, 14, 10), BLK, [s * 0.102, -0.048, 0.012], [0.45, 1.15, 1]],
        [box(0.008, 0.022, 0.16), BLK, [s * 0.1255, 0.012, 0.02], [1, 1, 1], [0, s * 0.05, 0]],
      ]),
      [box(0.17, 0.024, 0.008), BLK, [0, 0.014, 0.148]],
    ]),
    hard,
    o.head,
  );
  add(
    join([
      [ball(0.094), SKIN, [0, -0.038, -0.038]],
      [ball(0.016, 8, 6), SKIN, [0, -0.045, -0.134], [0.9, 1.2, 1]],
      [
        round(
          [
            [-0.18, 0.108, BLK],
            [-0.13, 0.098, BLK],
            [-0.09, 0.096, BLK],
            [-0.062, 0.099, BLK],
            [-0.055, 0.088, BLK],
          ],
          18,
          0.04,
        ),
        null,
        [0, 0, -0.012],
      ],
    ]),
    soft,
    o.head,
  );
  add(
    join([
      [new THREE.SphereGeometry(0.0975, 24, 14, Math.PI * 1.08, Math.PI * 0.84, Math.PI * 0.295, Math.PI * 0.41), BLK, [0, 0.004, -0.046]],
    ]),
    hard,
    o.head,
  );
  add(new THREE.SphereGeometry(0.098, 24, 14, Math.PI * 1.13, Math.PI * 0.74, Math.PI * 0.34, Math.PI * 0.32), lens, o.head).position.set(
    0,
    0.004,
    -0.046,
  );
  add(
    join([
      [box(0.046, 0.038, 0.052), BLK, [0, 0.186, -0.022]],
      [rod(0.013, 0.012), GREY, [0, 0.188, -0.052], [1, 1, 1], [H, 0, 0]],
      [box(0.03, 0.024, 0.034), GREY, [0, 0.158, -0.018]],
    ]),
    hard,
    o.head,
  );
}
// the same two for a spacesuit: air and power on his back, with hoses over his shoulders, and a round helmet with a gold visor and lamps
function lifePack(o, add, soft, hard) {
  o.pk = add(
    join([
      [box(0.35, 0.52, 0.16), WHITE, [0, 0.3, 0.25]],
      [box(0.31, 0.045, 0.17), GREY, [0, 0.47, 0.252]],
      [box(0.31, 0.026, 0.17), RED, [0, 0.4, 0.252]],
      [box(0.25, 0.18, 0.026), BLUE, [0, 0.23, 0.335]],
      [box(0.37, 0.045, 0.175), GREY, [0, 0.04, 0.25]],
      ...[-1, 1].flatMap(s => [
        [cap(0.04, 0.3), GREY, [s * 0.185, 0.29, 0.27]],
        [rod(0.009, 0.06), BLK, [s * 0.13, 0.585, 0.28]],
        [ring(0.13, 0.017, Math.PI), GREY, [s * 0.135, 0.46, 0.05], [1, 1, 1], [0, H, 0]],
      ]),
    ]),
    hard,
    o.torso,
  );
  add(
    join([
      [box(0.2, 0.15, 0.07), GREY, [0, 0.3, -0.175]], // the controls on his chest
      ...[-0.06, -0.02, 0.02, 0.06].map((x, i) => [box(0.022, 0.022, 0.012), [RED, ORANGE, WHITE, WHITE][i], [x, 0.335, -0.213]]),
      [ring(0.122, 0.02), STEEL, [0, 0.555, 0], [1, 1, 1], [H, 0, 0]],
      ...[-1, 1].map(s => [box(0.012, 0.09, 0.1), RED, [s * 0.262, 0.4, 0], [1, 1, 1], [0, 0, s * 0.15]]),
    ]),
    hard,
    o.torso,
  );
}
function bubble(o, add, soft, hard, lens) {
  add(
    join([
      [ball(0.168, 28, 20), WHITE, [0, -0.005, 0.012], [1, 1.02, 1.04]],
      [ring(0.142, 0.014), GREY, [0, 0.004, -0.088], [1.02, 0.9, 1]],
      [box(0.026, 0.008, 0.2), RED, [0, 0.163, 0.02]],
      [box(0.046, 0.038, 0.052), BLK, [0, 0.192, -0.022]],
      [rod(0.013, 0.012), GREY, [0, 0.194, -0.052], [1, 1, 1], [H, 0, 0]],
      ...[-1, 1].flatMap(s => [
        [cap(0.022, 0.05), GREY, [s * 0.17, 0.05, -0.02], [1, 1, 1], [H, 0, 0]],
        [ball(0.019, 10, 8), 0xfff4d8, [s * 0.17, 0.05, -0.062]],
      ]),
    ]),
    hard,
    o.head,
  );
  add(ball(0.158, 28, 20), lens, o.head).position.set(0, 0.004, -0.032);
}
// Thirty-odd parts would be thirty-odd things to draw, and again for his shadow. So the parts only say where everything goes, and what is drawn is one shape for each material, each part of it carried along by its own bone.
function rig(o, parts, scene) {
  const bones = parts.map(() => new THREE.Bone()),
    sk = new THREE.Skeleton(
      bones,
      bones.map(() => new M4()),
    ),
    at = o.g.position,
    ball = new THREE.Sphere(new V3(0, 0.9, 0), 2.6);
  const shown = q => {
    for (; q !== o.g; q = q.parent) if (!q.visible) return false;
    return true;
  };
  sk.update = function () {
    parts.forEach((q, i) => {
      const k = i * 16;
      if (!shown(q)) return this.boneMatrices.fill(0, k, k + 16);
      /* folded away to nothing */ const e = q.matrixWorld.elements;
      for (let j = 0; j < 16; j++) this.boneMatrices[k + j] = e[j];
      this.boneMatrices[k + 12] -= at.x;
      this.boneMatrices[k + 13] -= at.y;
      this.boneMatrices[k + 14] -= at.z;
    });
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }; // places are kept as metres from his feet, as small numbers are the exact ones
  const close = q => {
    for (; q !== o.g; q = q.parent) if ([o.head, o.torso, o.hip].includes(q) || [...o.arms, ...o.legs].some(a => a[0] === q)) return 1;
    return 0;
  };
  o.skin = [...new Set(parts.map(q => q.material))].map(mat => {
    const mine = parts.filter(q => q.material === mat),
      keys = ['position', 'normal', 'uv', ...(mat.vertexColors ? ['color'] : [])],
      A = Object.fromEntries(keys.map(k => [k, []])),
      I = [],
      B = [],
      N = [];
    for (const q of mine) {
      const g = q.geometry,
        c = g.attributes.position.count,
        k0 = B.length / 4,
        b = parts.indexOf(q);
      for (const k of keys) for (const v of g.attributes[k].array) A[k].push(v);
      for (let i = 0; i < c; i++) B.push(b, 0, 0, 0);
      N.push(...Array(c).fill(close(q)));
      if (g.index) for (const i of g.index.array) I.push(k0 + i);
      else for (let i = 0; i < c; i++) I.push(k0 + i);
    }
    const g = new THREE.BufferGeometry();
    for (const k of keys) g.setAttribute(k, new THREE.Float32BufferAttribute(A[k], k === 'uv' ? 2 : 3));
    g.setAttribute('near', new THREE.Uint8BufferAttribute(N, 1));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(B, 4));
    g.setAttribute(
      'skinWeight',
      new THREE.Uint8BufferAttribute(
        B.map((_, i) => (i % 4 ? 0 : 255)),
        4,
        true,
      ),
    );
    g.setIndex(I);
    const m = new THREE.SkinnedMesh(g, mat);
    m.bindMode = 'detached';
    m.bind(sk, new M4());
    m.boundingSphere = ball;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  });
  o.show = () => {
    for (const m of o.skin) {
      m.visible = o.g.visible;
      m.position.copy(at);
      m.frustumCulled = !o.rag;
    }
  };
}
