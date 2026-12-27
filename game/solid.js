// Things people have built: a shape made of plain pieces, and the one material they all share. It is lit as the snow is (shaders.js), and its boards, stones, seams and windows are drawn by the shader, so a house is a few dozen triangles.
import * as THREE from 'three';
import { V3, scene } from './render.js';
import { COMMON } from './shaders.js';
import { NEAR, HALF } from './map.js';
import { terr } from './tiles.js';

export const PLAIN = 0,
  BOARDS = 1, // lying
  PLANKS = 2, // upright
  STONE = 3,
  CONCRETE = 4,
  METAL = 5, // sheets with a raised seam, and a little snow where they lie flat
  SNOW = 6,
  GLASS = 7, // from floor to roof
  TRACK = 8; // the bed of a railway, with its sleepers and rails drawn on it: metres across it, and along it
export const PLAINTRACK = 9, // the same without a toothed rail
  DRY = 10, // a wall of loose stones, with no mortar
  STREAM = 11, // its colour is how steep it is, and how wide
  LAKE = 12;

const VERT = /* glsl */ `
attribute vec3 tone; attribute vec4 face; attribute vec2 eave; varying vec3 vW,vN,vC; varying vec4 vF; varying vec2 vE;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
  vN=n; vC=tone; vF=face; vE=eave; vW=(modelMatrix*p).xyz;
  if(face.z>7.5&&face.z<9.5||face.z>10.5&&face.z<11.5) vW.y+=clamp((length(vW-cameraPosition)-50.)*.0045,0.,2.5); // far off the ground is drawn more coarsely, and must not hide it
  gl_Position=projectionMatrix*(viewMatrix*vec4(vW,1.)); }`;
// face: metres along the wall, metres above its eaves, what it is made of, and which window along the wall this is (below 0: none). eave: metres below the edge of the roof, and how far that stands out
const FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D tSh; uniform vec3 uZen,uHz; uniform vec4 uLamp; varying vec3 vW,vN,vC; varying vec4 vF; varying vec2 vE;
float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn1(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y); }
float line(float x,float w,float px){ float d=abs(fract(x)-.5); return smoothstep(.5-w-px,.5-w+px,d)*sat(1.5-px*4.); } // a joint every whole step, gone once it is too fine to see
void main(){
  vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float kind=floor(vF.z+.5); vec2 q=vF.xy, px=fwidth(q)+1e-4; vec3 alb=vC; float glass=0., glow=0., snow=0.;
  if(kind==1.||kind==2.){ vec2 b=kind==1.?q.yx/vec2(.15,3.7):q/vec2(.17,2.9); float p=(kind==1.?px.y:px.x)/.15; float r=floor(b.x); alb*=mix(1.,.72+.5*h1(vec2(r,floor(b.y+h1(vec2(r,3.))))),sat(1.4-p)); alb*=1.-.6*line(b.x,.05,p); }
  else if(kind==3.){ float y=q.y/.27, r=floor(y), x=q.x/.52+h1(vec2(r,1.))*7.+.18*sin(y*5.+r), p=max(px.x/.5,px.y/.27), k=h1(vec2(floor(x),r)); alb*=mix(1.,.55+.85*k,sat(1.4-p)); alb=mix(alb,alb*vec3(1.12,1.,.8),step(.6,fract(k*7.))*sat(1.4-p)); alb*=1.-.5*max(line(x,.05,p),line(y,.09,p)); }
  else if(kind==10.){ float y=q.y/.15+.22*sin(q.x*1.9)+.1*sin(q.x*5.3), r=floor(y), x=q.x/.34+h1(vec2(r,1.))*9.+.25*sin(y*3.+r*2.), k=h1(vec2(floor(x),r)), p=max(px.x/.34,px.y/.15); // stones of every size, with dark gaps between, and moss and snow in some
    float gap=max(line(x,.09,p),line(y,.1,p)); alb*=mix(1.,.5+.95*k,sat(1.5-p)); alb=mix(alb,alb*vec3(.86,1.06,.72),step(.7,fract(k*7.3))*sat(1.5-p)); alb*=1.-.8*gap; snow=max(.8*step(.93,fract(k*13.7))*(1.-gap)*sat(1.4-p),smoothstep(-.1,.02,q.y)); }
  else if(kind==4.){ alb*=(.93+.14*h1(floor(q/vec2(2.4,1.2))))*(1.-.28*max(line(q.x/2.4,.006,px.x/2.4),line(q.y/1.2,.012,px.y/1.2))); }
  else if(kind==5.){ alb*=1.-.35*line(q.x/.5,.05,px.x/.5); snow=smoothstep(.93,.985,N.y+.03*sin(vW.x*.9+vW.z*.7)); }
  else if(kind==6.) snow=1.;
  else if(kind==7.){ float m=max(line(q.x/1.25,.035,px.x/1.25),line(q.y/2.6+.5,.02,px.y/2.6)); glass=1.-m; alb=vC; }
  else if(kind==8.||kind==9.){ float x=abs(q.x), y=q.y/.92, sl=sat(1.6-px.y*1.6), ra=.034/max(px.x,.034);
    float stone=h1(floor(q*9.)), big=.5+.25*sin(q.y*1.7+3.*sin(q.x*1.9+q.y*.31))+.25*sin(q.y*4.3+q.x*5.); alb=vC*mix(.8,.45+.8*stone,sat(1.5-px.x*12.));
    float tie=smoothstep(.36+px.y,.36-px.y,abs(fract(y)-.5)*1.0+.18)*step(x,.78); alb=mix(alb,vec3(.075,.06,.05)*(.7+.6*h1(vec2(floor(y),2.))),tie*sl);
    snow=smoothstep(.95,1.4,x+.22*sin(q.y*.7)+.14*sin(q.y*2.3+q.x*4.))+.75*smoothstep(.5,.8,big*.75+stone*.25)*(1.-tie*sl)*(1.-smoothstep(.02,.3,px.x)); snow=min(1.,snow+.12);
    float r=max(smoothstep(.034+px.x,.034-px.x*.5,abs(x-.4))*ra,(9.-kind)*.7*smoothstep(.06+px.x,.06-px.x*.5,x)*ra); alb=mix(alb,vec3(.16,.155,.15),r); snow*=1.-r; }
  if(kind>10.5){ // water: dark, with the sky in it, and white where a stream runs steeply
    bool lake=kind>11.5; float far=length(cameraPosition-vW); vec2 w=lake?vW.xz*.55+vec2(uTime*.5,-uTime*.35):vec2(q.x*2.6,q.y*1.3-uTime*2.4);
    vec2 g=vec2(vn1(w)-vn1(w+vec2(.35,0.)),vn1(w)-vn1(w+vec2(0.,.35)))+.6*vec2(vn1(w*2.7+4.)-vn1(w*2.7+vec2(4.4,4.)),vn1(w*2.7+4.)-vn1(w*2.7+vec2(4.,4.4)));
    if(!lake&&abs(q.x)/(vC.g*2.)>.66+.42*vn1(vec2(q.y*1.7+(q.x>0.?40.:0.),q.y*.23))) discard; // the snow hangs in over its edges
    N=normalize(vec3(g.x*(lake?.22:.5),1.,g.y*(lake?.22:.5))); if(lake) N=normalize(mix(N,vec3(0.,1.,0.),smoothstep(40.,900.,far)*.8));
    float foam=lake?0.:smoothstep(.66-.2*vC.r,.9-.16*vC.r,vn1(vec2(q.x*7.,q.y*1.3-uTime*2.4))*.5+vn1(vec2(q.x*15.+3.,q.y*3.4-uTime*4.6))*.5)*smoothstep(.05,.35,vC.r)*sat(1.5-far*.012)+(lake?0.:sat(far*.012-.5)*vC.r*.25);
    float sh2=texture2D(tSh,(vW.xz+${HALF.toFixed(1)})/${NEAR.size.toFixed(1)}).r, c=1.-sat(dot(N,V)); vec3 day2=sunColor()*.335, r=reflect(-V,N); r.y=abs(r.y)+.015; r=normalize(r);
    vec3 deep=(lake?vec3(.010,.024,.032):vec3(.030,.034,.030))*(day2*sh2*max(uSun.y,0.)*1.6+uZen*1.1); float f=.02+.98*c*c*c*c*c; f*=lake?.8:.7;
    vec3 o=mix(deep,skyColor(r,3000.)*.78,f)+sunColor()*pow(sat(dot(r,uSun)),lake?500.:260.)*(lake?5.:2.)*sh2*(f+.05); o=mix(o,vec3(.8,.85,.88)*(day2*sh2*.8+(uZen+uHz*.4)*.8),foam*.8);
    gl_FragColor=vec4(aerial(o,cameraPosition,vW),1.); return; }
  if(vF.w>=0.){ vec2 w=vec2(fract(vF.w)-.5,fract(-q.y/2.75)-.52), pw=fwidth(vec2(vF.w,q.y/2.75))+1e-4; float on=step(.2,-q.y)*step(.45,vE.x);
    vec2 in1=smoothstep(vec2(.30,.27)+pw,vec2(.30,.27)-pw,abs(w)), in2=smoothstep(vec2(.265,.225)+pw,vec2(.265,.225)-pw,abs(w)); float bar=smoothstep(.008+pw.x,.018+pw.x,abs(w.x));
    alb=mix(alb,kind==4.?vec3(.62,.62,.60):vec3(.10,.055,.03),in1.x*in1.y*on); glass=max(glass,in2.x*in2.y*bar*on); glow=step(.45,h1(floor(vec2(vF.w,-q.y/2.75))+7.)); }
  float s=texture2D(tSh,(vW.xz+${HALF.toFixed(1)})/${NEAR.size.toFixed(1)}).r, sh=s;
  if(vE.y>0.) sh*=smoothstep(-.06,.06,vE.x-vE.y*uSun.y/max(.04,dot(uSun.xz,N.xz))); // the eaves shade the wall
  if(snow>0.) alb=mix(alb,vec3(.90,.925,.955)*.86,snow);
  float ndl=dot(N,uSun), dif=mix(sat(ndl),sat(ndl*.84+.16),snow), up=.5+.5*N.y;
  vec3 day=sunColor()*.335, bounce=day*s*max(uSun.y,0.)*.55*(1.-up), amb=(mix(uHz*.8,uZen*1.7+uHz*.3,up)*.95+sunColor()*.045)*.66;
  if(vE.y>0.) amb*=mix(.62,1.,smoothstep(0.,1.6,vE.x));
  vec3 col=alb*(day*dif*sh+amb+bounce);
  if(glass>0.){ vec3 r=reflect(-V,N); float f=1.-sat(dot(N,V)); f=.06+.6*f*f*f*f*f; vec3 seen=r.y>0.02?skyColor(r,3000.)*.8:(uHz*.2+day*s*.16); float sp=pow(sat(dot(r,uSun)),900.)*30.*sh;
    vec3 g=vec3(.012,.015,.018)*(amb+day*sh)+seen*f+sunColor()*sp*f+glow*uLamp.w*vec3(2.2,1.25,.5); col=mix(col,g,glass); }
  gl_FragColor=vec4(aerial(col,cameraPosition,vW),1.); }`;
let mat;
const material = () =>
  (mat ??= new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
    uniforms: Object.fromEntries(['uSun', 'uSunC', 'uTime', 'uZen', 'uHz', 'uLamp', 'tSh'].map(k => [k, terr.uniforms[k]])),
  }));

const X = new V3(),
  Y = new V3(),
  Z = new V3();
export class Solid {
  // o: what its places are counted from
  constructor(o = [0, 0, 0]) {
    this.o = o;
    this.P = [];
    this.N = [];
    this.C = [];
    this.F = [];
    this.E = [];
  }
  // a triangle or a flat piece with more corners, all listed round its edge
  piece(pts, c, { kind = PLAIN, uv, n, bays, eave } = {}) {
    if (!n) {
      X.set(...pts[1].map((v, i) => v - pts[0][i]));
      Y.set(...pts.at(-1).map((v, i) => v - pts[0][i]));
      Z.crossVectors(X, Y).normalize();
      n = [Z.x, Z.y, Z.z];
    }
    for (let i = 2; i < pts.length; i++)
      for (const k of [0, i - 1, i]) {
        this.P.push(pts[k][0] - this.o[0], pts[k][1] - this.o[1], pts[k][2] - this.o[2]);
        this.N.push(...(Array.isArray(n[0]) ? n[k] : n));
        this.C.push(...c);
        this.F.push(...(uv ? uv[k] : [0, 0]), kind, bays ? bays[k] : -1);
        this.E.push(...(eave ? eave[k] : [0, 0]));
      }
  }
  // a beam from a to b, w wide across (to the side given) and h high
  beam(a, b, w, h, c, side, kind = PLAIN) {
    const d = new V3(...b).sub(new V3(...a)),
      l = d.length(),
      s = side ? new V3(...side) : Math.abs(d.y) > 0.9 * l ? new V3(1, 0, 0) : new V3(-d.z, 0, d.x);
    s.addScaledVector(d, -s.dot(d) / l / l).normalize();
    const u = new V3().crossVectors(s, d).normalize(),
      at = (e, i, j) => [0, 1, 2].map(k => e[k] + (s.getComponent(k) * i * w + u.getComponent(k) * j * h) / 2),
      R = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
    R.forEach((p, i) => {
      const q = R[(i + 1) % 4],
        t = i % 2 ? h : w,
        uv =
          kind === BOARDS || kind === METAL
            ? [0, 1, 2, 3].map(k => [k > 1 ? l : 0, k % 3 ? t : 0])
            : [0, 1, 2, 3].map(k => [k % 3 ? t : 0, k > 1 ? l : 0]);
      this.piece([at(a, ...p), at(a, ...q), at(b, ...q), at(b, ...p)], c, { kind, uv });
    });
    this.piece(
      R.map(p => at(a, ...p)),
      c,
    );
    this.piece(
      R.map(p => at(b, ...p)),
      c,
    );
  }
  // a round post or pipe from a to b
  tube(a, b, r0, r1, c, n = 8) {
    const d = new V3(...b).sub(new V3(...a)).normalize(),
      s = new V3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
      u = new V3().crossVectors(d, s),
      way = i => [0, 1, 2].map(k => s.getComponent(k) * Math.cos((i / n) * 6.2832) + u.getComponent(k) * Math.sin((i / n) * 6.2832)),
      at = (e, w, r) => e.map((v, k) => v + w[k] * r);
    for (let i = 0; i < n; i++) {
      const p = way(i),
        q = way(i + 1);
      this.piece([at(a, p, r0), at(a, q, r0), at(b, q, r1), at(b, p, r1)], c, { n: [p, q, q, p] });
    }
  }
  // a wheel about an axle through m
  wheel(m, axle, r, w, c, rim = c, spokes = 0) {
    const a = m.map((v, k) => v - (axle[k] * w) / 2),
      b = m.map((v, k) => v + (axle[k] * w) / 2),
      n = r > 0.6 ? 20 : 10;
    this.tube(a, b, r, r, rim, n);
    const s = new V3(...(Math.abs(axle[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
      t = new V3(...axle).cross(s),
      at = (e, i, k) => e.map((v, j) => v + (s.getComponent(j) * Math.cos(i) + t.getComponent(j) * Math.sin(i)) * k);
    if (!spokes)
      return [a, b].forEach(e =>
        this.piece(
          Array.from({ length: n }, (_, i) => at(e, (i / n) * 6.2832, r)),
          c,
          { n: axle },
        ),
      );
    for (let i = 0; i < n; i++)
      for (const e of [a, b])
        this.piece(
          [
            at(e, (i / n) * 6.2832, r),
            at(e, ((i + 1) / n) * 6.2832, r),
            at(e, ((i + 1) / n) * 6.2832, r * 0.82),
            at(e, (i / n) * 6.2832, r * 0.82),
          ],
          c,
          { n: axle },
        );
    for (let i = 0; i < spokes; i++) this.beam(m, at(m, (i / spokes) * 6.2832, r * 0.9), w * 0.7, r * 0.16, c, axle);
  }
  // a rounded cabin: rings [height, half its width, half its length, colour of what is above it, made of], from the bottom up
  hull(rings, round = 0.3, m = [0, 0, 0]) {
    const N = 4,
      ring = ([y, w, l]) =>
        [
          [1, 1],
          [-1, 1],
          [-1, -1],
          [1, -1],
        ].flatMap(([i, j], q) =>
          Array.from({ length: N }, (_, k) => {
            const a = ((q + k / (N - 1)) * Math.PI) / 2,
              r = Math.min(round, w, l);
            return [m[0] + i * (w - r) + Math.cos(a) * r, m[1] + y, m[2] + j * (l - r) + Math.sin(a) * r];
          }),
        );
    rings.forEach((r, i) => {
      const a = ring(r);
      if (!i || i === rings.length - 1) this.piece(a, r[3], { n: [0, i ? 1 : -1, 0], kind: i ? (r[4] ?? PLAIN) : PLAIN });
      if (i === rings.length - 1) return;
      const b = ring(rings[i + 1]);
      a.forEach((p, k) => {
        const e = (k + 1) % a.length;
        this.piece([p, a[e], b[e], b[k]], r[3], { kind: r[4] ?? PLAIN, uv: r[4] === GLASS ? Array(4).fill([0.6, 0.6]) : null });
      });
    });
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      put = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    put('position', this.P, 3);
    put('normal', this.N, 3);
    put('tone', this.C, 3);
    put('face', this.F, 4);
    put('eave', this.E, 2);
    return g;
  }
  stand() {
    if (!this.P.length) return;
    const m = new THREE.Mesh(this.geometry(), material());
    m.position.set(...this.o);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    scene.add(m);
    return m;
  }
  // many of the same, which move
  many(n, o) {
    const m = new THREE.InstancedMesh(this.geometry(), material(), n);
    m.position.set(...o);
    m.updateMatrix();
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(m);
    return m;
  }
}
