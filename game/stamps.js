// What is pressed into the snow a step at a time: the soles of boots, a ski set down across the hill, the point of a pole. Each kind is a small picture of how high the snow is, and the shader lights its sides as the sun would, so it is a hole and not a patch of colour.
import * as THREE from 'three';
import { U } from './light.js';
import { terr } from './tiles.js';
import { vn, ss } from './core.js';
import { clamp } from './math.js';

const W = 128,
  H = 256; // points in each picture, across and along
// How wide and how long each picture is, in metres, with room for the snow pushed up round it
export const KINDS = {
  boot: { size: [0.34, 0.58], first: 0, some: 3 }, // in firm snow, with the pattern of the sole
  hole: { size: [0.46, 0.78], first: 3, some: 3 }, // in deep snow, dragged out before and behind
  ski: { size: [0.42, 2.2], first: 6, some: 2 },
  shelf: { size: [0.6, 2.3], first: 8, some: 3 }, // a ski in deep snow, which falls in along its edges
  pole: { size: [0.3, 0.3], first: 11, some: 1 },
};
const LAYERS = 12;

// How high the snow is at x to the right and y ahead of the middle, both in metres: 0 as it lay, -1 at the bottom, above 0 pushed up. q: which of its kind, so that no two in a row are the same
const sole = (x, y) => {
  // how far inside the edge of a sole this is: wide at the ball of the foot, narrow at the arch, and turned in a little
  const b = x - 0.006 * Math.cos(y * 9),
    w = 0.036 + 0.021 * ss(-0.03, 0.06, y) + 0.006 * ss(-0.04, -0.09, y),
    end = y > 0.1 ? (y - 0.1) / 0.062 : y < -0.115 ? (-0.115 - y) / 0.045 : 0;
  return end >= 1 ? -Math.hypot(Math.max(0, Math.abs(b) - w * 0.5), (end - 1) * 0.05) - 0.002 : w * Math.sqrt(1 - end * end) - Math.abs(b);
};
const SHAPES = {
  boot(x, y, q) {
    const n = vn(x * 34 + q * 9, y * 34 + 3) - 0.5,
      f = sole(x, y) + n * 0.007,
      heel = y < -0.045,
      row = Math.abs((((y + 0.3) / 0.027) % 1) - 0.5), // bars across the sole, in two halves, and round the rim of the heel
      lug = ss(0.12, 0.32, row) * ss(0.004, 0.009, Math.abs(x)) * (heel ? 1 : 0.9),
      arch = ss(0.03, 0, Math.abs(y + 0.03)),
      floor = -0.7 - 0.3 * lug * (1 - arch) + arch * 0.3 - 0.14 * ss(0.09, 0.15, y) + n * 0.18,
      rim = Math.exp(-(((f + 0.018) / 0.013) ** 2)) * (0.16 + 0.55 * ss(0.4, 0.75, vn(x * 21 + 40 + q * 7, y * 21)));
    return floor * ss(-0.007, 0.01, f) + rim * ss(0.004, -0.006, f) * 0.3;
  },
  hole(x, y, q) {
    const n = vn(x * 13 + q * 13, y * 13 + 5) - 0.5,
      m = vn(x * 30 + 7, y * 30 + q * 5) - 0.5,
      along = y > 0.05 ? (y - 0.05) / 0.2 : (0.05 - y) / 0.3, // steep where the toe went in, and drawn out behind, where the heel came down
      r = Math.hypot(x / (0.085 + 0.012 * ss(-0.05, 0.08, y)), along) + n * 0.28 + m * 0.07,
      wall = ss(1.05, 0.62, r),
      rim = Math.exp(-(((r - 1.24) / 0.13) ** 2)) * ss(0.45, 0.8, vn(x * 12 + q * 3, y * 12 + 60));
    return -wall * (0.86 + 0.14 * ss(-0.15, 0.08, y) + m * 0.07) + rim * 0.2;
  },
  ski(x, y, q) {
    const n = vn(x * 24 + q * 17, y * 9 + 2) - 0.5,
      m = vn(x * 40 + 5, y * 16 + q * 8) - 0.5,
      tip = Math.max(0, y - 0.68) / 0.19,
      f = Math.min(0.046 * Math.sqrt(Math.max(0, 1 - tip * tip)) + 0.002 - Math.abs(x), 0.87 + y) + n * 0.008 + m * 0.005,
      in_ = ss(-0.012, 0.02, f),
      rim = Math.exp(-(((f + 0.026) / 0.02) ** 2)) * ss(0.35, 0.8, vn(x * 10 + 9, y * 5 + q * 21)) * ss(1.02, 0.9, Math.abs(y));
    return -in_ * (0.92 + m * 0.07) + rim * (1 - in_) * 0.3;
  },
  shelf(x, y, q) {
    const n = vn(x * 7 + q * 17, y * 5 + 2) - 0.5,
      m = vn(x * 22 + 5, y * 15 + q * 8) - 0.5,
      end = Math.max(0, Math.abs(y) - 0.72) / 0.24,
      r = Math.hypot((x + n * 0.03) / 0.125, end) + n * 0.25 + m * 0.14,
      rim = Math.exp(-(((r - 1.3) / 0.16) ** 2)) * ss(0.4, 0.85, vn(x * 8 + 9, y * 5 + q * 21)) * ss(1.1, 0.95, Math.abs(y));
    return -ss(1.12, 0.42, r) * (0.9 + n * 0.12 + m * 0.12) + rim * 0.22;
  },
  pole(x, y) {
    const r = Math.hypot(x, y) + (vn(x * 50 + 9, y * 50) - 0.5) * 0.012;
    return -0.34 * ss(0.052, 0.04, r) - 0.66 * ss(0.021, 0.009, r) + 0.25 * Math.exp(-(((r - 0.062) / 0.012) ** 2));
  },
};
function pictures() {
  const px = new Uint8Array(W * H * LAYERS);
  for (const k in KINDS)
    for (let q = 0; q < KINDS[k].some; q++) {
      const [w, l] = KINDS[k].size,
        at = (KINDS[k].first + q) * W * H;
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const u = (i + 0.5) / W - 0.5,
            v = (j + 0.5) / H - 0.5,
            edge = 1 - ss(0.42, 0.49, Math.max(Math.abs(u), Math.abs(v)));
          px[at + j * W + i] = clamp((SHAPES[k](u * w, v * l, q) * edge * 0.5 + 0.5) * 255, 0, 255);
        }
    }
  const t = new THREE.DataArrayTexture(px, W, H, LAYERS);
  t.format = THREE.RedFormat;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

let mat;
// The same light as the trodden snow has (trodden.js). It only darkens or lightens what is there, so it looks right in sun and in shade
const material = () =>
  (mat ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.MultiplyBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide,
    uniforms: { uSun: U.uSun, tD: terr.uniforms.tD, tH: { value: pictures() } },
    vertexShader: `attribute vec2 kind; attribute vec4 bend; varying vec2 u; varying vec3 w,near; varying float d; flat varying vec3 X,Y,N,K; flat varying vec2 S;
    void main(){ mat3 m=mat3(instanceMatrix); S=vec2(length(m[0]),length(m[2])); X=m[0]/max(S.x,1e-5); Y=-m[2]/max(S.y,1e-5); N=normalize(m[1]); K=vec3(kind,0.);
      u=vec2(position.x,-position.z)+.5; vec4 p=instanceMatrix*vec4(position,1.); int r=int(floor((.5-position.z)*4.+.5)); if(r!=2) p.xyz+=N*bend[r>2?r-1:r]; w=p.xyz; near=p.xyz-cameraPosition; p=viewMatrix*p; d=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `precision highp sampler2DArray; uniform vec3 uSun; uniform sampler2D tD; uniform sampler2DArray tH; varying vec2 u; varying vec3 w,near; varying float d; flat varying vec3 X,Y,N,K; flat varying vec2 S;
    float H(vec2 p){ return texture(tH,vec3(p,K.x)).r*2.-1.; }
    void main(){ vec3 V=normalize(-near), L=normalize(uSun); float dp=K.y;
      vec2 v=vec2(dot(V,X),dot(V,Y))/max(dot(V,N),.35)*dp/S, p=u; p=u+v*H(p)*.8; p=u+v*H(p)*.8; // looked at from the side, what is deeper is seen further off
      vec2 e=vec2(.0045,.0055)*(1.+smoothstep(.04,.12,dp))*max(1.,S.y/1.1)/S; float y=H(p); vec2 s=vec2(H(p+vec2(e.x,0.))-H(p-vec2(e.x,0.)),H(p+vec2(0.,e.y))-H(p-vec2(0.,e.y)))*dp/(2.*e*S); s/=1.+length(s)*.55; // snow is soft: light goes into it, and no edge in it is as sharp as its shape
      vec4 t=texture2D(tD,w.xz/1.6+w.y*.21); vec3 M=normalize(N-X*s.x-Y*s.y+vec3(t.b-.5,0.,t.a-.5)*.5*smoothstep(.05,.4,abs(y)));
      float l0=dot(N,L), ls=clamp(l0*4.,0.,1.), a=max(dot(M,L),0.)*.84+.10, b=max(l0,0.)*.84+.10, deep=max(-y,0.);
      vec2 far=vec2(dot(L,X),dot(L,Y))/max(l0,.12)*dp/S; float sh=0.; for(int i=1;i<9;i++){ float q=float(i)*.125; sh=max(sh,H(p+far*q)-y-q); } sh=smoothstep(.0,.38,sh); // the sides throw their shadow across
      float open=1.-(.07+.27*smoothstep(.03,.16,dp))*deep; // the sky sees less of the bottom of a deep one
      float r=mix(open-.08*min(1.,length(s)),mix(1.,clamp(a/b,.62,1.16),smoothstep(0.,.35,b))*(1.-.30*sh)*mix(1.,open,.5+.4*smoothstep(.04,.12,dp)),ls);
      vec2 g=abs(u-.5); r=mix(1.,r,(1.-smoothstep(.40,.5,max(g.x,g.y)))*(1.-smoothstep(160.,420.,d))); gl_FragColor=vec4(vec3(r)*mix(vec3(1.),vec3(.86,.97,1.13),clamp(1.-r,0.,1.)*1.8),1.); }`,
  }));

// So many of them, all in one go. set(i, kind, which, x, y, z, ahead, right, deep, wide): the i-th, in the snow at x, y, z. ahead and right lie along the snow; deep is in metres; wide -1 turns it over, for the other foot; bend: how far the snow is above that flat piece at its back end, half way, half way on, and its front end
const M = new THREE.Matrix4(),
  F = new THREE.Vector3(),
  R = new THREE.Vector3(),
  UP = new THREE.Vector3();
const FLAT = [0, 0, 0, 0];
export class Stamps extends THREE.InstancedMesh {
  constructor(n) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 4).rotateX(-Math.PI / 2);
    g.setAttribute('bend', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
    super(g, material(), n);
    this.renderOrder = 2;
  }
  set(i, kind, which, x, y, z, ahead, right, deep, wide = 1, bend = FLAT) {
    const { size, first, some } = KINDS[kind];
    F.copy(ahead).normalize();
    R.copy(right).addScaledVector(F, -right.dot(F)).normalize();
    UP.crossVectors(R, F);
    M.makeBasis(R.multiplyScalar(size[0] * wide), UP, F.multiplyScalar(-size[1])).setPosition(x, y, z);
    this.setMatrixAt(i, M);
    this.geometry.attributes.kind.setXY(i, first + (which % some), deep);
    this.geometry.attributes.bend.setXYZW(i, ...bend);
    this.geometry.attributes.bend.needsUpdate = this.instanceMatrix.needsUpdate = this.geometry.attributes.kind.needsUpdate = true;
  }
  clear(i) {
    this.setMatrixAt(i, M.makeScale(0, 0, 0));
    this.instanceMatrix.needsUpdate = true;
  }
}
