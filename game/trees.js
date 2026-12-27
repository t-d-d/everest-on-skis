// The trees of a mountain that has any, each where it really stands and as tall as it really is (ground/trees.bin, made by tools/brevent/trees.py).
// There are tens of thousands, so how much of one is drawn goes by how far off it is. All of them lie in one buffer, square by square, and each square is one thing to draw.
import * as THREE from 'three';
import { height, T } from './core.js';
import { G } from './state.js';
import { NEAR, HALF } from './map.js';
import { cam, scene } from './render.js';
import { MOUNTAIN } from './day.js';
import { COMMON } from './shaders.js';
import { terr } from './tiles.js';
import { hash } from './ragdoll.js';
import { built } from './lifts.js';
import { shadeTrees } from './shade.js';

const PAINTED = MOUNTAIN.woods?.painted, // from far off the ground is painted as forest. Where it is not, the trees are drawn as far as they can be seen
  FAR = [58, 210, 650, PAINTED ? 2300 : 8000], // metres to which each of the shapes is used
  TWIGS = 320, // and to which a bare tree has its branches
  SINK = 0.5; // how deep they stand in the snow
export const trees = { n: 0, at: null, shown: 0 }; // at: x, y, z, height, half its width, kind and chance, for each

// ---- shapes: 1 high, and as wide as the shader makes them at that height ----
// a: [part of the full width there, height, how far round], what: 1 for the trunk
function shape(tiers, points, trunk) {
  const P = [],
    A = [],
    ix = [];
  const put = (f, y, a, what, tip) => (P.push(Math.cos(a) * f, y, Math.sin(a) * f), A.push(what, tip), P.length / 3 - 1);
  for (let t = 0; t < tiers; t++) {
    // branches hang down from the stem, those lower down longer, and their ends are uneven
    const y0 = tiers === 1 ? 1 : 1 - (t / tiers) ** 1.12 * 0.9,
      y1 = tiers === 1 ? 0.06 : Math.max(0.05, y0 - (1.75 * 0.9) / tiers - 0.012 * t),
      top = put(0, y0, 0, 0, 0),
      rim = Array.from({ length: points }, (_, k) => {
        const long = points > 6 ? (k % 2 ? 0.58 : 1) * (0.84 + 0.3 * hash(t, k, 3)) : 1;
        return put(
          long,
          y1 + (k % 2 && points > 6 ? 0.03 : 0) + (points > 6 ? 0.02 * (hash(t, k, 5) - 0.5) : 0),
          ((k + t * 0.5) / points) * 6.2832,
          0,
          1,
        );
      });
    rim.forEach((r, k) => ix.push(top, rim[(k + 1) % points], r));
  }
  if (trunk) {
    const low = [0, 1, 2, 3, 4].map(k => put(1, -0.02, k * 1.2566, 1, 0)),
      up = [0, 1, 2, 3, 4].map(k => put(0.8, 0.45, k * 1.2566, 1, 0));
    low.forEach((l, k) => ix.push(l, up[k], low[(k + 1) % 5], up[k], up[(k + 1) % 5], low[(k + 1) % 5]));
  }
  return pack(P, A, ix);
}
const pack = (P, A, ix, D) => ({
  P: new THREE.Float32BufferAttribute(P, 3),
  A: new THREE.Float32BufferAttribute(A, 2),
  D: D && new THREE.Float32BufferAttribute(D, 3),
  ix,
});
// a broad-leaved tree in winter: a stem that forks and forks again, each piece a strip that always turns its flat side to the camera. what: 2 and how thick it is, in thousandths of the height, minus on one side. D: which way it runs
function limbs(times, fat = 1) {
  const P = [],
    A = [],
    D = [],
    ix = [];
  const strip = (a, b, t0, t1) => {
    const n = P.length / 3,
      d = b.map((v, k) => v - a[k]);
    for (const [p, t] of [[a, t0], [b, t1]]) for (const s of [-1, 1]) (P.push(...p), A.push(2, s * t), D.push(...d)); // prettier-ignore
    ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  };
  // from a, that way, so long and thick. x and z are parts of its half width, y of its height
  const grow = (a, dir, long, thick, left, k) => {
    const bend = i => 0.5 * (hash(k, i, 11) - 0.5),
      m = a.map((v, i) => v + dir[i] * long * 0.5),
      b = m.map((v, i) => v + (dir[i] + bend(i)) * long * 0.5);
    if (fat > 1) strip(a, b, thick * (left === times ? 1 : fat), thick * 0.62 * fat);
    else {
      strip(a, m, thick, thick * 0.82);
      strip(m, b, thick * 0.82, thick * 0.62);
    }
    if (!left) return;
    const n = left === times ? 5 : left > 1 ? 3 : 4,
      turn = hash(k, 7, 13) * 6.28;
    for (let i = 0; i < n; i++) {
      const r = turn + ((i + 0.5 * hash(k, i, 17)) / n) * 6.28,
        out = left === times ? 0.62 + 0.3 * hash(k, i, 19) : 0.62,
        from = i % 2 && left < times ? m : b,
        // as it was going, and out to the side, and always a little up again
        q = [dir[0] * 0.75 + Math.cos(r) * out, dir[1] * 0.62 + 0.2 + 0.3 * (hash(k, i, 23) - 0.4), dir[2] * 0.75 + Math.sin(r) * out],
        l = Math.hypot(...q);
      grow(from, q.map(v => v / l), (left === times ? 0.40 : long * 0.70) * (0.8 + 0.4 * hash(k, i, 29)), thick * (left === times ? 0.6 : 0.5), left - 1, k * 7 + i + 1); // prettier-ignore
    }
  };
  grow([0, -0.02, 0], [0, 1, 0], 0.3, 17, times, 1);
  // made to fill the width and height it is said to have
  let w = 0,
    h = 0;
  for (let k = 0; k < P.length; k += 3) [w, h] = [Math.max(w, Math.hypot(P[k], P[k + 2])), Math.max(h, P[k + 1])];
  for (const L of [P, D]) L.forEach((v, k) => (L[k] = v / (k % 3 === 1 ? h : w)));
  return pack(P, A, ix, D);
}
const far = [shape(2, 5), shape(1, 4)],
  SHAPES = [
    [shape(12, 14, true), shape(5, 7, true), ...far], // with needles, and larches
    [limbs(4), limbs(3), limbs(2, 2.4), limbs(1, 4)], // broad-leaved: the fewer limbs, the thicker, for all the twigs that are not there
  ];

const VERT =
  COMMON +
  /* glsl */ `
attribute vec2 what;
#ifdef LIMBS
attribute vec3 way;
#endif
 attribute vec4 at; attribute vec3 as; uniform vec2 uRange; uniform vec3 uHim; uniform sampler2D tSh;
varying vec3 vW,vN; varying vec4 vT; varying vec3 vK,vQ;
void main(){ vec3 o=at.xyz-cameraPosition; float d=length(o), kind=floor(as.y), h=at.w, r0=as.x, y=position.y, sd=as.z;
  if(d<uRange.x||d>=uRange.y){ gl_Position=vec4(2.,2.,2.,1.); return; } // another of the shapes stands for it
  float a=sd*6.2832, c=cos(a), s=sin(a); vec2 q=mat2(c,s,-s,c)*position.xz; float up=1.-y, w;
  if(kind<1.5) w=pow(up,.82)*(kind>.5?.86:1.)*(1.-.35*smoothstep(.9,1.,up));
  else { float e=clamp((y-.12)/.88,0.,1.); w=sqrt(max(0.,1.-pow(abs(e*2.-.9),2.)))*.95+.06; y=.16+.84*y; }
  vec3 p;
#ifdef LIMBS
  vec3 side3; { vec3 r=normalize(vec3(mat2(c,s,-s,c)*way.xz*r0,way.y*h).xzy); p=vec3(q.x*r0,y*h,q.y*r0); p.xz+=vec2(cos(sd*40.),sin(sd*40.))*y*y*h*.07*fract(sd*17.);
    side3=normalize(cross(r,o+p)+1e-5); p+=side3*sign(what.y)*max(abs(what.y)*.001*h,d*.00042); if(side3.y<0.) side3=-side3; side3*=1.-abs(r.y)*.6; }
#else
  if(what.x>.5) p=vec3(q.x,0.,q.y)*(.10+.011*h)+vec3(0.,y*h,0.); else p=vec3(q.x*w*r0,y*h,q.y*w*r0);
#endif
  p.y-=h*smoothstep(${PAINTED ? '1800.,2300.' : '7000.,8000.'},d)*1.05; // far off the ground's own colour takes over
  vec2 out2=length(q)>.01?normalize(q):vec2(0.); vN=what.x>.5?vec3(out2.x,0.,out2.y):normalize(vec3(out2.x,.75,out2.y)); vW=at.xyz+p; vK=vec3(kind,sd,what.x);
  vT=vec4(what.y,position.y,texture2D(tSh,(at.xz+${HALF.toFixed(1)})/${NEAR.size.toFixed(1)}).r,d); vQ=vec3(atan(position.z,position.x)*2.2,y*h,0.);
#ifdef LIMBS
  vN=side3; vT.x=sign(what.y)*(dot(cross(normalize(vec3(mat2(c,s,-s,c)*way.xz*r0,way.y*h).xzy),o+p),side3)<0.?-1.:1.); 
#endif
  // one that stands between the camera and him is left out, and one close to doing so half there
  vec3 l=uHim-cameraPosition; float L=dot(l.xz,l.xz), t=clamp(dot(o.xz,l.xz)/max(L,1.),0.,1.), side=length(o.xz-l.xz*t), see=cameraPosition.y+l.y*t; if(t>0.&&t<.985&&see<at.y+h+1.&&see>at.y-3.) vQ.z=1.-smoothstep(r0*.8+.4,r0+2.6,side);
  if(vQ.z>.98||(length(o.xz)<r0*1.05+1.6&&o.y<1.&&o.y+h>-1.5)){ gl_Position=vec4(2.,2.,2.,1.); return; } // the camera is in it
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D tD; uniform vec3 uZen,uHz; uniform vec4 uLamp; uniform vec3 uLampD; varying vec3 vW,vN; varying vec4 vT; varying vec3 vK,vQ;
void main(){ float tip=vT.x, d=vT.w; vec3 N=normalize(vN); bool under=!gl_FrontFacing&&vK.z<.5; if(under) N=vec3(N.x*.6,-.5,N.z*.6);
  float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); 
#ifndef OFF
  if(ig<vQ.z) discard;
#endif
#ifdef LIMBS
  { // a limb: bark, darker below, and a line of snow along the top of those that do not stand up
    float up=vT.x, b=texture2D(tD,vW.xz*.9+vW.y*vec2(.7,1.3)).r, snow=smoothstep(.25,.5,up*vN.y+(b-.5)*.9)*step(.3,vN.y)*(1.-smoothstep(90.,210.,d)*.4);
    vec3 eye=normalize(cameraPosition-vW), n=normalize(eye*.6+vN*up); float dif=sat(dot(n,uSun)*.75+.25)*vT.z*smoothstep(-.02,.06,uSun.y);
    vec3 day=sunColor()*.335, amb=(uHz*.8+uZen*.9+sunColor()*.045)*.62, col=mix(mix(vec3(.105,.090,.076)*(.65+.7*b),vec3(.21,.195,.19),smoothstep(150.,700.,d)),vec3(.84,.87,.90),snow)*(day*dif+vec3(dot(amb,vec3(.2126,.7152,.0722)))*.4+amb*.6);
    if(uLamp.w>0.){ vec3 l=vW-uLamp.xyz; float d2=dot(l,l); l*=inversesqrt(d2); col+=mix(vec3(.1),vec3(.8),snow)*vec3(1.,.9,.74)*uLamp.w*.6*smoothstep(.8,.985,dot(l,uLampD))/(1.+d2*.0035); }
    gl_FragColor=vec4(aerial(col,cameraPosition,vW),1.); return; }
#endif
  vec4 n1=texture2D(tD,vec2(vQ.x*.37+vK.y*7.,vQ.y*.21)), n2=texture2D(tD,vec2(vQ.x*1.3+vK.y*3.,vQ.y*.83)); float near=1.-smoothstep(60.,${(FAR[1] * 0.7).toFixed(1)},d);
  bool bare=vK.x>.5; float larch=bare&&vK.x<1.5?1.:0.; // in winter larches and broad-leaved trees are twigs, with light between them

#ifndef OFF
  if(bare&&vK.z<.5&&n2.r*.55+n1.g*.45<mix(.44,larch>.5?.47:.53,near)*(.5+.5*tip)+.03) discard;
#endif
  vec3 leaf=bare?mix(vec3(.082,.070,.062),vec3(.105,.078,.055),larch*vK.y):mix(vec3(.016,.031,.021),vec3(.028,.044,.024),vK.y); leaf*=.65+.7*n2.g; if(vK.z>.5) leaf=vec3(.075,.055,.042)*(.6+.8*n2.r);
  // the ends of the branches are fingers. The snow lies along their tops: none close in under the next ones up, and the very ends hang free of it
  float mid=1.-smoothstep(150.,600.,d), some=(n1.r-.5)*.8+.09*sin(vK.y*40.), hold=0.;
#ifndef OFF
  vec4 n3=texture2D(tD,vec2(vQ.x*1.9+vK.y*5.,tip*.23+vQ.y*.06)), n4=texture2D(tD,vec2(vQ.x*5.3+vK.y*9.,tip*.5+vQ.y*.11)), n5=texture2D(tD,vec2(vW.x+vW.z*.7+vW.y*.4,vW.y*.8+vW.z*.5-vW.x*.3)*.42);
  float comb=n3.r*.6+n4.g*.4; if(vK.z<.5&&tip>.45&&comb<.5+(tip-.80)*.62*near) if(near>.02) discard;
  float close=smoothstep(.10,.50,tip)*(1.-.8*smoothstep(.72,1.,tip)); hold=smoothstep(.43,.56,n4.r*.22+n2.r*.18+n5.r*.35+n5.g*.25+some*.4+(close-.72)*.34);
#endif
  float rows=vT.y*(6.+vT.y*5.)+(n2.r-.5)*2.4+vK.y*3., far1=smoothstep(.25,.75,abs(fract(rows)-.5)*2.); // far off there are no branches to hold it, only rows of them
  float lies=vK.z>.5||under?0.:mix(mix(.40,.29+far1*.22,mid)+some*.7,hold,near)*(bare?.45:1.);
  vec3 alb=mix(leaf,vec3(.84,.87,.90),sat(lies)*.92);
  float deep=mix(mix(.42,1.,smoothstep(.0,.75,vT.y)),1.,.25)*mix(.5,1.,tip)*(under?.45:1.); // darker inside, and low down among the others
  float ndl=dot(N,uSun), dif=mix(sat(ndl*.8+.2),sat(ndl*.9+.1),lies)*vT.z*smoothstep(-.02,.06,uSun.y), up=.5+.5*N.y;
  vec3 day=sunColor()*.335, amb=(mix(uHz*.8,uZen*1.7+uHz*.3,up)*.95+sunColor()*.045)*.62; amb=mix(vec3(dot(amb,vec3(.2126,.7152,.0722))),amb,.72);
  vec3 col=alb*(day*dif+amb)*deep;
  if(uLamp.w>0.){ vec3 l=vW-uLamp.xyz; float d2=dot(l,l); l*=inversesqrt(d2); col+=alb*vec3(1.,.9,.74)*uLamp.w*.6*smoothstep(.8,.985,dot(l,uLampD))/(1.+d2*.0035); }
  gl_FragColor=vec4(aerial(col,cameraPosition,vW),1.); }`;

const squares = [],
  him = { value: new THREE.Vector3() };
let kit;
function lay() {
  const { x: x0, z: z0, cell, nx, nz, bin } = T.woods,
    count = new Uint16Array(bin.slice(0, nx * nz * 2)),
    raw = new Uint8Array(bin, nx * nz * 2),
    n = raw.length / 4,
    at = (trees.at = new Float32Array(n * 7));
  trees.n = n;
  let first = 0,
    out = 0;
  count.forEach((c, q) => {
    const X = x0 + (q % nx) * cell,
      Z = z0 + Math.floor(q / nx) * cell,
      mine = Array.from({ length: c }, (_, i) => first + i);
    first += c;
    // those with needles and those with leaves have shapes of their own, so they are drawn one after the other
    for (const kind of [0, 1]) {
      const from = out;
      let lo = 1e9,
        hi = -1e9;
      for (const k of mine) {
        const what = raw[k * 4 + 3] >> 6;
        if (what > 1 !== !!kind) continue;
        const x = X + ((raw[k * 4] + 0.5) * cell) / 256,
          z = Z + ((raw[k * 4 + 1] + 0.5) * cell) / 256,
          h = raw[k * 4 + 2] / 5 + SINK,
          y = height(x, z, 1) - SINK;
        at.set([x, y, z, h, (raw[k * 4 + 3] & 63) / 10, what, hash(k, 3, 7)], out++ * 7);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y + h);
      }
      if (out > from) squares.push({ from, n: out - from, kind, m: [X + cell / 2, (lo + hi) / 2, Z + cell / 2], r: Math.hypot(cell / 2 + 6, cell / 2 + 6, (hi - lo) / 2) }); // prettier-ignore
    }
  });
}
export function treesInit() {
  if (!T.woods) return;
  lay();
  const all = new THREE.InstancedInterleavedBuffer(trees.at, 7),
    u = Object.fromEntries(['uSun', 'uSunC', 'uTime', 'uZen', 'uHz', 'uLamp', 'uLampD', 'tSh', 'tD'].map(k => [k, terr.uniforms[k]]));
  kit = SHAPES.map((L, kind) =>
    L.map((s, i) => ({
      ...s,
      mat: new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: i < 2 || kind ? THREE.DoubleSide : THREE.FrontSide,
        defines: kind ? { LIMBS: 1 } : i > 1 ? { OFF: 1 } : {}, // far off nothing is cut out of them, so that what is behind one need not be worked out
        uniforms: { ...u, uHim: him, uRange: { value: new THREE.Vector2(i ? FAR[i - 1] : 0, FAR[i]) } },
      }),
    })),
  );
  for (const s of squares) {
    const ball = new THREE.Sphere(new THREE.Vector3(), s.r);
    s.mesh = kit[s.kind].map(({ P, A, D, ix, mat }) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', P);
      g.setAttribute('what', A);
      if (D) g.setAttribute('way', D);
      g.setIndex(ix);
      g.setAttribute('at', new THREE.InterleavedBufferAttribute(all, 4, s.from * 7));
      g.setAttribute('as', new THREE.InterleavedBufferAttribute(all, 3, s.from * 7 + 4));
      g.instanceCount = s.n;
      g.boundingSphere = ball;
      const m = new THREE.Mesh(g, mat);
      m.position.set(...s.m); // the shader has no use for it: it puts them in order, those in front first
      m.updateMatrix();
      m.matrixAutoUpdate = false;
      m.visible = false;
      scene.add(m);
      return m;
    });
  }
  solid();
  shadeTrees(trees);
}
// he can run into their trunks, as into a pylon
function solid() {
  const by = new Map(),
    a = trees.at,
    was = built.near;
  for (let k = 0; k < a.length; k += 7) {
    const q = Math.round(a[k] / 8) + '/' + Math.round(a[k + 2] / 8),
      b = { x: a[k], z: a[k + 2], y: a[k + 1] + SINK + 0.4, r: 0.16 + 0.011 * a[k + 3], name: 'You hit a tree' };
    if (by.has(q)) by.get(q).push(b);
    else by.set(q, [b]);
  }
  built.near = (p, d) => {
    const out = was(p, d),
      X = Math.round(p.x / 8),
      Z = Math.round(p.z / 8);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const b of by.get(X + i + '/' + (Z + j)) ?? [])
          if (Math.abs(b.x - p.x) < d + b.r && Math.abs(b.z - p.z) < d + b.r && Math.abs(b.y - p.y) < d + b.r + 1.5) out.push(b);
    return out;
  };
}
// which of the shapes each square may need from here
export function treesStep() {
  if (!kit) return;
  const near = G.scale < 0.6 ? 0.7 : 1; // on a slow phone the plain shapes start sooner
  kit.forEach((L, kind) => {
    const to = FAR.map((d, i) => (i === 3 ? d : kind && i === 1 ? TWIGS : d) * (i < 3 ? near : 1));
    L.forEach(({ mat }, i) => mat.uniforms.uRange.value.set(i ? to[i - 1] : 0, to[i]));
  });
  him.value.copy(G.skier?.p ?? cam.position);
  him.value.y += 1;
  trees.shown = 0;
  for (const s of squares) {
    const d = Math.hypot(s.m[0] - cam.position.x, s.m[1] - cam.position.y, s.m[2] - cam.position.z);
    s.mesh.forEach((m, i) => {
      const r = kit[s.kind][i].mat.uniforms.uRange.value;
      m.visible = d - s.r < r.y && d + s.r > r.x;
      trees.shown += m.visible;
    });
  }
}
