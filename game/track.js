// The tracks his skis leave.
import * as THREE from 'three';
import { G } from './state.js';
import { U } from './light.js';
import { terr } from './tiles.js';
import { scene } from './render.js';
import { clamp, ss } from './math.js';
import { floor } from './core.js';
import { PR, printsBack } from './prints.js';

// ski track
export const TR = (G.track = { n: 5000, v: 12, /* corners in each piece */ i: 0, all: 0, last: null, g: null });
export function trackInit() {
  const g = (TR.g = new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 2), 2).setUsage(THREE.DynamicDrawUsage)); // uv holds metres across from the middle, and how much he was skidding
  g.setAttribute('heap', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 2), 2).setUsage(THREE.DynamicDrawUsage)); // how high the snow he pushed aside lies along it, m, with the side it lies on, and how much of what he went over is ice
  g.setAttribute('cut', new THREE.BufferAttribute(new Float32Array(TR.n * TR.v * 4), 4).setUsage(THREE.DynamicDrawUsage)); // the way across the track, x and z, how deep it is in metres, and how much of it is broken crust
  // It only darkens or lightens the snow already there, so it looks right in sun and in shade. In firm snow: two grooves, and a scrape where he skids. In deep snow it is a trench: each spot is moved along the line of sight to where the bottom would be seen,
  // and shaded by which way the side of the trench there faces the sun
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.MultiplyBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
      uniforms: { uSun: U.uSun, tD: terr.uniforms.tD },
      vertexShader:
        'attribute vec4 cut; attribute vec2 heap; varying vec2 u,hp; varying float d,h,cr; varying vec3 w,sd,near; void main(){u=uv;hp=heap;near=position-cameraPosition;h=cut.z;cr=cut.w;sd=vec3(cut.x,0.,cut.y);w=position;vec4 p=viewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform vec3 uSun; uniform sampler2D tD; varying vec2 u,hp; varying float d,h,cr; varying vec3 w,sd,near; float la=.34,ra=.34; // la, ra: how high the snow lies along the left and the right of a trench, 1 is as high as that is deep. near: the place as seen from the camera. The place itself is thousands of metres, too large a number to tell two pixels apart by, and it showed as a woven grid
    vec2 hs(vec2 p){ p=mod(p,411.); return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    vec4 slab(vec2 p){ vec2 c=floor(p),f=fract(p),at=vec2(0.),v; float a=9.,b=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ vec2 q=vec2(float(i),float(j)); v=q+hs(c+q)*.9-f; float l=dot(v,v); if(l<a){ b=a; a=l; at=c+q; } else if(l<b) b=l; } return vec4(hs(at+3.7)-.5,sqrt(b)-sqrt(a),hs(at+9.1).x); } // broken into plates: which way each leans, how far from its edge, and a number of its own
    float bump(float x,float r){ x/=r; return exp(-x*x*x*x); }
    float dug(float x,float s,float n){ float a=abs(x)+n*.05, W=.085+h*.10+s*.34, g=max(bump(a-.175,W),bump(a,W)*smoothstep(.05,.3,h+s*.3)); float lip=exp(-pow((a-.175-W-.085)/.075,2.)); return -g*(1.-.35*s-n*.25)+lip*((x<0.?la:ra)*(1.+clamp(n,-.3,.6)*2.3)); } // 1 is as deep as the skis went; the snow pushed out lies along both sides
    void main(){ float x=abs(u.x),f=max(fwidth(u.x),.004),q=abs(x-.175),W=.29+u.y*.56, ice=hp.y, sk=smoothstep(.05,.3,u.y), side=hp.x<0.?-1.:1., hh=abs(hp.x);
    vec3 N=normalize(cross(dFdx(near),dFdy(near))); if(N.y<0.) N=-N; vec3 S=normalize(sd-N*dot(sd,N)), L=normalize(uSun); float l0=dot(N,L), ls=clamp(l0*4.,0.,1.), low=max(l0,0.)*.84+.10, far=dot(L,S)/max(l0,.08); // ls: is the snow here in the sun at all
    // running on their edges his skis cut two thin lines
    float gw=mix(.021,.009,ice), gr=smoothstep(gw+f,gw-min(f,gw*.8),q)*min(1.,gw*2./f)*(1.-sk), rim=smoothstep(.022+f,.0,abs(q-gw-.02))*min(1.,.02/f)*(1.-sk);
    vec3 c=vec3(1.)-vec3(.42,.36,.26)*gr*(1.-ice)+vec3(.09)*rim*(1.-ice)+vec3(.22,.20,.17)*gr*ice;
    // across his way they plane a band, scratched the way he went, and the snow from it lies in a bank along one side
    if(sk>0.){ float s1=texture2D(tD,vec2(u.x*.9,.37)).g-.5, s2=texture2D(tD,vec2(u.x*3.3,.71)).r-.5, come=texture2D(tD,w.xz/5.3).r+texture2D(tD,w.xz/1.9).b-.5, near1=1.-smoothstep(.012,.05,f), lines=(s1*1.6+s2*1.4*near1)*(.35+1.3*come);
      float crumb=(texture2D(tD,w.xz/.9).g-.5)*near1+(texture2D(tD,w.xz/3.1).r-.5), band=smoothstep(W+.03,W-.06-f,x+crumb*.05)*sk;
      c*=1.-band*(1.-ice)*(vec3(.105,.085,.05)+vec3(.11,.10,.07)*lines); c+=band*ice*vec3(.24,.22,.18)*smoothstep(.08,.5,lines+u.y*.08);
      float H=hh*(1.+crumb*1.3), wd=.075+hh*1.1, a=(u.x*side-W-wd*.6)/wd, B=H*exp(-a*a)*sk, sl=-2.*a/wd*B*side, sh=0.; if(B>.0005||hh>.01){ float a2=((u.x+sign(far)*min(abs(far)*hh*.55,.3))*side-W-wd*.6)/wd; sh=smoothstep(.0,.03,H*exp(-a2*a2)*sk-B)*step(.25,abs(far)); }
      float lit=clamp((max(dot(normalize(N-S*sl*1.15+vec3(crumb,0.,-crumb)*.5*smoothstep(.0,.03,B)),L),0.)*.84+.10)/low,.5,1.2)*(1.-.34*sh), r1=mix(1.-.05*abs(sl),mix(1.,lit,smoothstep(.0,.35,low)),ls)*(1.-.12*smoothstep(.02,.0,abs(u.x*side-W+.02))*smoothstep(.0,.03,hh));
      c*=vec3(r1)*mix(vec3(1.),vec3(.93,.98,1.07),clamp(1.-r1,0.,1.)*1.6); }
    float k=smoothstep(.02,.07,h); if(k>0.){ float h1=h*(1.-.5*sk), up=hh/max(h1,.03); /* a skid spreads the snow wider and shallower */ la=mix(.34,side<0.?up*1.3:.12,sk); ra=mix(.34,side<0.?.12:up*1.3,sk);
      vec3 V=normalize(-near); float vn=max(dot(V,N),.42);
      vec4 t1=texture2D(tD,w.xz/4.3+w.y*.09), t2=texture2D(tD,w.xz/1.6+w.y*.21); float fine=1.-smoothstep(.01,.05,f), n=(t1.g-.5)*1.7+(t2.g-.5)*1.1*fine, e=max(f*.8,.02), y=dug(u.x,sk,n); y=dug(u.x-dot(V,S)/vn*y*h1*.8,sk,n); float x1=u.x-dot(V,S)/vn*min(y,0.)*h1*.8;
      float sl=(dug(x1+e,sk,n)-dug(x1-e,sk,n))/(2.*e)*h1; vec3 M=normalize(N-S*sl*1.1+vec3(t2.b-.5,0.,t2.a-.5)*(.35+.65*fine)*1.0*smoothstep(.05,.4,abs(y)));
      float a=max(dot(M,L),0.)*.84+.10, b=low, deep=max(-y,0.);
      float sh=smoothstep(.0,.10,(dug(x1+sign(far)*min(abs(far)*h1*.6,.22),sk,n)-y)*h1-abs(1./max(abs(far),.05))*.04)*step(.25,abs(far)); // the near side throws its shadow across
      float r=mix(1.-.16*deep*min(1.,h*5.)-.10*abs(sl)*.5,mix(1.,clamp(a/b,.45,1.22),smoothstep(.0,.35,b))*(1.-.40*sh*deep)*(1.-.10*deep),ls); vec3 z=vec3(r)*mix(vec3(1.),vec3(.93,.98,1.07),clamp(1.-r,0.,1.)*1.6);
      float edge=1.-smoothstep(.75,1.,abs(u.x)/(W+.42)), br=cr*(1.-smoothstep(.05,.18,f)); z=mix(vec3(1.),z,edge);
      if(br>.01){ vec2 p=(w.xz+(t1.rg-.5)*.16)*4.6; vec4 q=slab(p); float in_=1.-smoothstep(.62,.72,abs(u.x)/(W+.42)+(q.w-.5)*.55), gap=(1.-smoothstep(.03,.03+f*7.+.05,q.z))*(1.-smoothstep(.03,.12,f)*.6); // whole plates lie in the track and along its edges, so the edge is jagged
        float lit=clamp(.84+(q.x*L.x+q.y*L.z)*1.3*ls+(q.w-.5)*.30,.48,1.1); vec3 y3=z*mix(vec3(1.),vec3(lit)*mix(vec3(1.),vec3(.94,.98,1.05),clamp(1.-lit,0.,1.)*2.),.85)*(1.-gap*.55); z=mix(z,y3,in_*br); }
      c=mix(c,z,k); }
    gl_FragColor=vec4(mix(vec3(1.),c,1.-smoothstep(mix(30.,90.,k),mix(150.,420.,k),d)),1.); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 2;
  g.setDrawRange(0, 0);
  scene.add(m);
}
// rub out the tracks, and the line on the map, made after a mark; each safe spot carries the mark from when it was saved
export function trackBack(m) {
  const a = TR.g.attributes.position;
  for (let k = Math.max(m.seg, TR.all - TR.n + 1); k <= TR.all; k++) a.array.fill(0, (k % TR.n) * TR.v * 3, ((k % TR.n) + 1) * TR.v * 3);
  TR.all = m.seg;
  TR.i = m.seg % TR.n;
  TR.last = null;
  a.clearUpdateRanges();
  a.addUpdateRange(0, a.array.length);
  a.needsUpdate = true;
  TR.g.setDrawRange(0, Math.min(TR.all, TR.n) * TR.v);
  printsBack(m.prints ?? 0);
  if (G.path) G.path.length = Math.min(G.path.length, m.path);
  G.skier.mark = m;
}
TR.show = () => TR.g.setDrawRange(0, Math.min(TR.all + (TR.last ? 1 : 0), TR.n) * TR.v);
export function trackAdd() {
  track1();
  TR.show();
  G.skier.mark = { seg: TR.all, path: G.path.length, prints: PR.all };
}
function trackEnd() {
  if (!TR.all) return;
  const a = TR.g.attributes.cut,
    k = ((TR.all - 1) % TR.n) * TR.v;
  for (const q of [2, 4, 5, 8, 10, 11]) a.array[(k + q) * 4 + 2] = 0;
  a.addUpdateRange(k * 4, TR.v * 4);
  a.needsUpdate = true;
} // a trench runs out where he leaves the snow, and is not cut off square
export function layEnd() {
  if (TR.last) trackEnd();
  TR.last = null;
}
function track1() {
  const s = G.skier,
    p = s.p;
  const on = s.climb === 'walk'; // sliding one ski past the other. When he steps up sideways each ski leaves a print of its own (prints.js)
  if (s.air || s.fall || s.held || (s.climb && !on) || s.stony > 0.5) {
    if (!s.held) layEnd();
    if (s.foot && !s.held) passed(p);
    return;
  }
  const L = s.speed || 1;
  if (!lay(p, s.n, s.v.x / L, s.v.z / L, { ...s.moved, deep: s.sink * 1.15, ice: s.slick }, s.crust)) return;
  passed(p);
}
// his own way, for the map
const passed = p => {
  const g = G.path;
  if (!g.length || Math.hypot(g[g.length - 1][0] - p.x, g[g.length - 1][1] - p.z) > 25) g.push([p.x, p.z]);
};
// the next piece of track, to p: n the way the slope faces, vx and vz the way he is going, m what his skis did there (moved.js), crust how much of it is broken crust. True once the piece is long enough
export function lay(p, n, vx, vz, { lies, deep, row = 0, side = 0, ice = 0 }, crust) {
  const far = TR.last ? Math.hypot(p.x - TR.last.x, p.z - TR.last.z) : 9;
  if (far < 0.02) return false;
  const sl = TR.last ? clamp(lies, TR.last.sl - far * 1.4, TR.last.sl + far * 1.4) : lies, // it widens and narrows as his skis come round
    h = Math.min(deep, TR.last ? Math.max(TR.last.h, 0) + far * 0.12 : 0),
    w = 0.29 + sl * 0.56,
    heap = Math.min(0.3, Math.sqrt(row * 0.3)) * (1 - ice) * (side > 0 ? -1 : 1), // it lies about three times as wide as it is high. Across the track is counted to the left
    wd = w + 0.42 * Math.max(ss(0.01, 0.03, h), ss(0.06, 0.3, sl));
  // left edge, middle, right edge. Each lies on the snow, but never far from the slope he is on: beside a sharp edge the ground may drop straight away
  const e = [-wd, 0, wd].map(q => {
      const x = p.x + vz * q,
        z = p.z - vx * q,
        y = p.y - (n.x * (x - p.x) + n.z * (z - p.z)) / n.y;
      return [x, clamp(floor(x, z, p.y + 0.3), y - 0.22, y + 0.22) + 0.035, z];
    }),
    c = { x: p.x, z: p.z, e, w: wd, sl, h, up: [heap, ice], k: [vz, -vx, h, crust * (h > 0.02 ? 1 : 0)] };
  if (TR.last && far < 6) {
    const g = TR.g.attributes,
      o = TR.last,
      l = o.e,
      V = TR.v,
      put = (a, k, v) => {
        a.array.set(v, TR.i * V * k);
        a.addUpdateRange(TR.i * V * k, V * k);
        a.needsUpdate = true;
      },
      U0 = [
        [-o.w, o.sl],
        [0, o.sl],
        [o.w, o.sl],
      ],
      U1 = [
        [-wd, sl],
        [0, sl],
        [wd, sl],
      ],
      quad = (A, B) => [0, 1].flatMap(i => [...A[i], ...A[i + 1], ...B[i + 1], ...A[i], ...B[i + 1], ...B[i]]),
      K0 = [o.k, o.k, o.k],
      K1 = [c.k, c.k, c.k];
    put(g.position, 3, quad(l, e));
    put(g.uv, 2, quad(U0, U1));
    put(g.cut, 4, quad(K0, K1));
    put(g.heap, 2, quad([o.up, o.up, o.up], [c.up, c.up, c.up]));
    if (far < 0.55) return false;
    /* the newest piece grows with him until it is long enough */ TR.i = ++TR.all % TR.n;
  }
  TR.last = c;
  return true;
}
