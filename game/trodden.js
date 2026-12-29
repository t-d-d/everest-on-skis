// Where he stands before he sets off: snow stamped down by his skis and boots, and the tracks that brought him there. Without them he stands knee deep in snow that nobody has touched.
// There is one trodden patch, and it moves to wherever he is put: at a start, and after a fall.
import * as THREE from 'three';
import { T, along, floor, floorNormal, rockAt, slickAt, softAt, vn, ss } from './core.js';
import { U } from './light.js';
import { terr } from './tiles.js';
import { scene } from './render.js';
import { clamp } from './math.js';
import { G } from './state.js';
import { DEEP } from './surface.js';
import { TR, lay, layEnd } from './track.js';
import { PR } from './prints.js';

const SIZE = 5.2, // metres across the picture
  N = 256,
  GRID = 26;
let mesh;

// the picture: how high the snow is, x along his skis, y to his right. 0.5 is the snow around it, 0 the deepest print
function picture() {
  const h = new Float32Array(N * N),
    at = i => ((i + 0.5) / N - 0.5) * SIZE;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    some = a => (rnd() - 0.5) * 2 * a;
  const edge = (x, z) =>
    Math.hypot(x / 1.6, z / 1.3) + (vn(x * 1.6 + 9, z * 1.6 + 4) - 0.5) * 0.55 + (vn(x * 5 + 3, z * 5 + 8) - 0.5) * 0.16;
  for (let j = 0, k = 0; j < N; j++)
    for (let i = 0; i < N; i++, k++) {
      const x = at(i),
        z = at(j),
        r = edge(x, z);
      h[k] =
        -0.5 * (1 - ss(0.8, 1, r)) * (0.75 + 0.5 * vn(x * 3 + 20, z * 3)) +
        0.3 * Math.exp(-(((r - 1.07) / 0.09) ** 2)) * ss(0.3, 0.7, vn(x * 4, z * 4 + 30));
    }
  // press a shape into it: f gives how far inside the shape a point is, in metres
  const press = (cx, cz, a, reach, depth, f, rough = 0.045) => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const px = v => Math.max(0, Math.min(N - 1, Math.round((v / SIZE + 0.5) * N))); // only the part of the picture it can reach
    for (let j = px(cz - reach); j <= px(cz + reach); j++)
      for (let i = px(cx - reach); i <= px(cx + reach); i++) {
        const x = at(i) - cx,
          z = at(j) - cz,
          k = j * N + i;
        const w = ss(-0.012, 0.03, f(x * c + z * s, z * c - x * s) + (vn(at(i) * 9 + 50, at(j) * 9) - 0.5) * rough);
        h[k] += (depth - h[k]) * w;
      }
  };
  const ski = (x, z) => Math.min(0.86 - Math.abs(x), 0.05 - Math.abs(z)),
    boot = (x, z) => Math.max(0.06 - Math.hypot((x - 0.06) * 0.62, z), 0.05 - Math.hypot(x + 0.11, z));
  for (let q = 0; q < 22; q++) {
    const a = rnd() * 6.283,
      r = 0.45 + rnd() * 0.5;
    press(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.3, a + 1.57 + some(0.9), 0.3, -0.75 - rnd() * 0.25, boot);
  }
  for (const z of [-0.95, 0.86, -0.7, 0.66, -0.52, 0.47, -0.3, 0.3, -0.12, 0.13])
    press(some(0.3), z + some(0.07), some(0.14), 1, -0.5 - rnd() * 0.3, ski); // stamped down sideways, a ski at a time
  for (let q = 0; q < 150; q++) {
    const a = rnd() * 6.283,
      r = 0.6 + rnd() * 0.75,
      s = 0.01 + rnd() ** 3 * 0.05;
    press(
      Math.cos(a) * r * 1.5,
      Math.sin(a) * r * 1.25,
      a * 3,
      0.12,
      rnd() * 0.3 - 0.1,
      (x, z) => s - Math.max(Math.abs(x), Math.abs(z) * 1.4, Math.abs(x + z) * 0.8),
      0.05,
    );
  } // loose lumps
  const px = new Uint8Array(N * N * 4);
  for (let k = 0; k < N * N; k++) px[k * 4] = clamp((h[k] * 0.5 + 0.5) * 255, 0, 255);
  const t = new THREE.DataTexture(px, N, N);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export function troddenInit() {
  const g = new THREE.PlaneGeometry(1, 1, GRID, GRID);
  for (const k of ['position', 'normal']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
  // like the tracks, it only darkens or lightens the snow already there
  mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.MultiplyBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
      uniforms: {
        uSun: U.uSun,
        tD: terr.uniforms.tD,
        tH: { value: picture() },
        uX: { value: new THREE.Vector3() },
        uZ: { value: new THREE.Vector3() },
        uD: { value: 0.1 },
      },
      vertexShader:
        'varying vec2 u; varying vec3 w,n; varying float d; void main(){ u=uv; w=position; n=normal; vec4 p=viewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: `uniform vec3 uSun,uX,uZ; uniform sampler2D tD,tH; uniform float uD; varying vec2 u; varying vec3 w,n; varying float d;
    const float S=${SIZE.toFixed(1)}, E=.024;
    float H(vec2 p){ return texture2D(tH,p).r*2.-1.; }
    void main(){ vec3 N=normalize(n), X=normalize(uX-N*dot(uX,N)), Z=normalize(uZ-N*dot(uZ,N)), V=normalize(cameraPosition-w), L=normalize(uSun);
      vec2 v=vec2(dot(V,X),dot(V,Z))/max(dot(V,N),.35), p=u; p=u+v*H(u)*uD*.6/S; // looked at from the side, what is deeper is seen further off
      float y=H(p), k=uD/(2.*E), e=E/S; vec2 s=vec2(H(p+vec2(e,0.))-H(p-vec2(e,0.)),H(p+vec2(0.,e))-H(p-vec2(0.,e)))*k;
      vec4 t=texture2D(tD,w.xz/1.6+w.y*.21); float in_=1.-smoothstep(.42,.5,max(abs(u.x-.5),abs(u.y-.5)));
      vec3 M=normalize(N-X*s.x-Z*s.y+vec3(t.b-.5,0.,t.a-.5)*.6*smoothstep(.05,.4,abs(y)));
      float l0=dot(N,L), ls=clamp(l0*4.,0.,1.), a=max(dot(M,L),0.)*.84+.10, b=max(l0,0.)*.84+.10, deep=max(-y,0.);
      vec2 far=vec2(dot(L,X),dot(L,Z))/max(l0,.12)*uD/S; float sh=0.; for(int i=1;i<5;i++){ float q=float(i)*.25; sh=max(sh,H(p+far*q)-y-q); } sh=smoothstep(.02,.3,sh); // the sides throw their shadow across
      float r=mix(1.-.22*deep*min(1.,uD*9.)-.10*min(1.,length(s)),mix(1.,clamp(a/b,.42,1.22),smoothstep(0.,.35,b))*(1.-.38*sh)*(1.-.12*deep),ls);
      r=mix(1.,r,in_*(1.-smoothstep(120.,320.,d))); gl_FragColor=vec4(vec3(r)*mix(vec3(1.),vec3(.93,.98,1.07),clamp(1.-r,0.,1.)*1.6),1.); }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2;
  mesh.visible = false;
  scene.add(mesh);
}
// tread the snow down where he stands
export function tread(s = G.skier) {
  T.trod = null;
  const { x, y, z } = s.p,
    a = s.yaw,
    fx = Math.sin(a),
    fz = -Math.cos(a),
    m = mesh.material.uniforms,
    g = mesh.geometry.attributes,
    n = floorNormal(x, z, 1.3, y),
    soft = softAt(x, z);
  T.trod = { x, z, from: 1.3, to: 2.3 };
  mesh.visible = !s.foot && rockAt(x, z) < 0.4 && slickAt(x, z) < 0.5;
  s.depth();
  m.uD.value = 0.035 + 0.1 * ss(0, 0.6, soft);
  m.uX.value.set(fx, -(n.x * fx + n.z * fz) / n.y, fz);
  m.uZ.value.set(-fz, -(-n.x * fz + n.z * fx) / n.y, fx);
  for (let j = 0, k = 0; j <= GRID; j++)
    for (let i = 0; i <= GRID; i++, k++) {
      const u = (i / GRID - 0.5) * SIZE,
        v = (j / GRID - 0.5) * SIZE,
        X = x + fx * u - fz * v,
        Z = z + fz * u + fx * v,
        flat = y - (n.x * (X - x) + n.z * (Z - z)) / n.y,
        q = floorNormal(X, Z, 0.6, flat);
      g.uv.setXY(k, i / GRID, j / GRID);
      g.position.setXYZ(k, X, clamp(floor(X, Z, flat + 0.3), flat - 0.5, flat + 0.5) + 0.03, Z); // beside an edge the ground may drop straight away
      g.normal.setXYZ(k, q.x, q.y, q.z);
    }
  g.position.needsUpdate = g.normal.needsUpdate = g.uv.needsUpdate = true;
}
// The tracks that brought him here, down the line from above: d is how far down it he stands. They swing from side to side, and end in the turn that stopped him
const FROM = 75, // metres
  STOP = 13; // the length of that last turn
export function arrived(d, s = G.skier) {
  const way = q => {
      const a = along(q),
        b = along(q + 2),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        dx = (b[0] - a[0]) / l,
        dz = (b[1] - a[1]) / l,
        o = Math.sin((d - q) / 4.6) * 1.1;
      return [a[0] - dz * o, a[1] + dx * o];
    },
    A = way(d - STOP),
    A2 = way(d - STOP + 0.5),
    l = Math.hypot(A2[0] - A[0], A2[1] - A[1]) || 1,
    ta = [((A2[0] - A[0]) / l) * STOP, ((A2[1] - A[1]) / l) * STOP],
    tb = [Math.sin(s.yaw) * STOP * 0.8, -Math.cos(s.yaw) * STOP * 0.8],
    turn = t => {
      const h1 = 2 * t ** 3 - 3 * t * t + 1,
        h2 = t ** 3 - 2 * t * t + t,
        h4 = t ** 3 - t * t;
      return [0, 1].map(k => h1 * A[k] + h2 * ta[k] + (1 - h1) * [s.p.x, s.p.z][k] + h4 * tb[k]);
    };
  const P = [];
  for (let q = Math.max(1, d - FROM); q < d - STOP; q += 0.6) P.push(way(q));
  for (let k = 0; k <= 26; k++) P.push(turn(k / 26));
  TR.last = null;
  for (let i = 1; i < P.length - 1; i++) {
    const [x, z] = P[i],
      vx = P[i + 1][0] - P[i - 1][0],
      vz = P[i + 1][1] - P[i - 1][1],
      v = Math.hypot(vx, vz) || 1,
      left = Math.hypot(x - s.p.x, z - s.p.z);
    if (rockAt(x, z) > 0.4 || slickAt(x, z) > 0.6 || left < 0.7) {
      layEnd();
      continue;
    }
    const y = floor(x, z),
      soft = softAt(x, z);
    lay(
      { x, y, z },
      floorNormal(x, z, 1.3, y),
      vx / v,
      vz / v,
      { lies: 0.55 * ss(6, 2, left) * ss(0.6, 1.6, left), deep: soft * DEEP * 0.5 },
      0,
    );
  }
  layEnd();
  TR.show();
  s.mark = s.safe[0].mark = { seg: TR.all, path: 0, prints: PR.all }; // these stay when he is put back here after a fall
}
