// Loose snow: flakes in the air, and what the skis throw up.
import * as THREE from 'three';
import { V3, scene, cam } from './render.js';
import { U } from './light.js';
import { MOUNTAIN, SET } from './day.js';
import { G } from './state.js';
import { clamp, ss } from './math.js';
import { TR } from './track.js';
import { T } from './core.js';
import { WIND } from './surface.js';
import { fills } from './moved.js';
import { dice } from './chance.js';

const v3 = new V3(),
  before = new V3();
const luck = dice('snow'),
  any = dice('powder');
const { gravity: FALLS, air: THICK, dust: DUST } = MOUNTAIN.world; // thick air holds the powder up; where there is next to none it flies in long arcs
// ice crystals turn as they fall: each is all but unseen, and flashes now and then, most of all towards the sun
const GLINT = MOUNTAIN.halo
  ? `float mu=max(dot(normalize(p-cameraPosition),uSun),0.); a*=.2+${(MOUNTAIN.halo * 9).toFixed(1)}*pow(.5+.5*sin(uTime*(1.5+4.*position.y)+position.x*400.),30.)*(.12+pow(mu,5.));`
  : '';
export let flakes, spray, low;
const MOST = 680, // grains a second, at the most
  HEAVY = SET.soft.heavy;
const SP = { n: 1700, i: 0, c: [], p: [], v: [], l: [] };
export function particles() {
  const n = 2600,
    a = new Float32Array(n * 3).map(() => luck());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  flakes = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        ...U,
        uOff: { value: new V3() },
        uA: { value: 0.5 },
        uC: { value: new V3() },
        uPx: { value: 1 },
        uL: { value: new V3() },
      },
      vertexShader:
        'uniform vec3 uOff,uC,uSun;uniform float uPx,uTime;varying float a;void main(){vec3 B=vec3(26.,16.,26.);vec3 p=(fract(position+(uOff-uC)/B)-.5)*B+uC;vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;a=smoothstep(.6,2.5,d)*(1.-smoothstep(8.,13.,d))*(.35+.65*position.x);' +
        GLINT +
        'gl_Position=projectionMatrix*v;gl_PointSize=uPx*(.010+.018*position.z)/max(d,.3);}',
      fragmentShader:
        'uniform float uA;uniform vec3 uL;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(uL,smoothstep(.5,.1,r)*a*uA);}',
    }),
  );
  flakes.frustumCulled = false;
  flakes.renderOrder = 6;
  scene.add(flakes);
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP.n * 3), 3));
  h.setAttribute(
    'kind',
    new THREE.BufferAttribute(
      new Float32Array(SP.n).map((_, i) => (i % 3 ? 0 : 1)),
      1,
    ),
  );
  h.setAttribute('life', new THREE.BufferAttribute(new Float32Array(SP.n), 1));
  for (let i = 0; i < SP.n; i++) {
    SP.p.push(new V3(0, -99, 0));
    SP.v.push(new V3());
    SP.l.push(0);
  }
  // one in three is a drifting puff, the rest are grains; the underside is blue with shade so it shows against white snow
  spray = new THREE.Points(
    h,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uPx: flakes.material.uniforms.uPx, uL: flakes.material.uniforms.uL },
      vertexShader:
        'attribute float life,kind;uniform float uPx;varying float a,k;void main(){vec4 v=viewMatrix*vec4(position,1.);a=clamp(life,0.,1.);k=kind;gl_Position=projectionMatrix*v;gl_PointSize=life<=0.?0.:k>3.5?uPx*(.05+.3*(.65-life))/max(-v.z,.4):k>2.5?max(1.5,uPx*(.006+.014*fract(position.x*7.3))/max(-v.z,.4)):k<-1.5?uPx*(.10+.15*fract(position.x*7.3))/max(-v.z,.4):k<-.5?uPx*(.035+.075*fract(position.x*7.3)*fract(position.z*5.1))/max(-v.z,.4):k>1.5?uPx*(.03+.07*fract(position.x*7.3))/max(-v.z,.4):uPx*mix(.018+.035*fract(position.x*7.3),.22+1.05*(1.-a),k)/max(-v.z,.4);}',
      fragmentShader:
        'uniform vec3 uL;varying float a,k;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(k<-1.5){float t=a*9.;q=mat2(cos(t),sin(t),-sin(t),cos(t))*q;q.y*=1.4+1.2*abs(sin(a*7.));if(max(abs(q.x+q.y*.4),abs(q.y-q.x*.25)*1.2)>.36||q.x+q.y>.44)discard;gl_FragColor=vec4(uL*mix(vec3(.62,.70,.86),vec3(1.12,1.11,1.08),.5+.5*sin(a*7.+1.)),1.);return;}if(k>2.5){float w=k-3.;gl_FragColor=vec4(uL*mix(vec3(1.08,1.07,1.04),vec3(.70,.78,.93),smoothstep(-.3,.4,q.y)),smoothstep(.5,.1*(1.-w),r)*min(1.,a*4.)*mix(.9,.4,w));return;}if(k>1.5){if(abs(q.x)+abs(q.y)*.7>.42)discard;gl_FragColor=vec4(uL*.13,1.);return;}if(k<-.5){if(max(abs(q.x)+abs(q.y)*.6,abs(q.y)+abs(q.x)*.3)>.44)discard;gl_FragColor=vec4(uL*mix(vec3(1.1,1.09,1.06),vec3(.55,.66,.88),smoothstep(-.25,.3,q.y+q.x*.4)),1.);return;}float t=smoothstep(-.32,.30,q.y+q.x*.25);vec3 c=uL*mix(vec3(1.12,1.10,1.06),vec3(.50,.62,.88),t*mix(.75,1.,k));gl_FragColor=vec4(c,smoothstep(.5,mix(.25,.0,k),r)*mix(min(1.,a*2.2)*.95,a*(1.-a*.4)*.62,k));}'.replace(
          /vec3\(\.(62,\.70|55,\.66|50,\.62),\.8[68]\)/g,
          c => (DUST ? 'vec3(.66,.6,.56)' : c),
        ), // blue in the shade, but only where it is snow
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 7;
  scene.add(spray);
  // grains blowing along just above the snow, close by. Each is as long as it moves while a film camera's shutter is open
  const N = 700,
    q = new THREE.InstancedBufferGeometry();
  q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  q.setIndex([0, 1, 2, 1, 3, 2]);
  q.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(any), 4));
  q.instanceCount = N;
  low = new THREE.Mesh(
    q,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uL: flakes.material.uniforms.uL,
        uOff: { value: new V3() },
        uP: { value: new V3() },
        uN: { value: new V3(0, 1, 0) },
        uGo: { value: new V3() },
        uA: { value: 0 },
        uPx: flakes.material.uniforms.uPx,
      },
      vertexShader: `attribute vec4 at; uniform vec3 uOff,uP,uN,uGo; uniform float uPx; varying float a,s;
void main(){ vec2 B=vec2(18.), c=cameraPosition.xz, h=(fract(at.xy+(uOff.xz-c)/B)-.5)*B+c, d=h-uP.xz; vec3 p=vec3(h.x,uP.y-dot(uN.xz,d)/uN.y+.02+.5*at.z*at.z*at.z,h.y);
 vec4 v=viewMatrix*vec4(p,1.), w=v+viewMatrix*vec4(uGo,0.); a=smoothstep(.5,1.4,-v.z)*(1.-smoothstep(5.,8.8,length(d)))*(.35+.65*at.w); s=position.x; if(w.z>-.3) a=0.;
 vec2 e=w.xy/min(w.z,-.3)-v.xy/min(v.z,-.3); e=length(e)>1e-5?normalize(e):vec2(0.,1.); vec4 m=mix(v,w,position.y); float r=max(.0025+.003*at.w,.8*-m.z/uPx); m.xy+=vec2(-e.y,e.x)*position.x*r; gl_Position=projectionMatrix*m; }`,
      fragmentShader:
        'uniform vec3 uL; uniform float uA; varying float a,s; void main(){ gl_FragColor=vec4(uL*vec3(.80,.86,.97),a*uA*(1.-s*s)); }',
    }),
  );
  low.frustumCulled = false;
  low.renderOrder = 6;
  scene.add(low);
}
const [LOW, HIGH] = MOUNTAIN.heights.flakes;
export function flakesStep(dt) {
  const u = flakes.material.uniforms;
  u.uC.value.copy(cam.position);
  u.uOff.value.x += dt * (4 + G.bank * 6 + G.gust * 5);
  u.uOff.value.y -= dt * 0.8;
  u.uOff.value.z += dt * (3 + G.gust * 3.7);
  u.uA.value = clamp((cam.position.y - LOW) / (HIGH - LOW), 0.12, 0.55) + G.bank * 0.4;
  u.uPx.value = G.H / (2 * Math.tan(cam.fov * 0.00873));
  const s = G.skier,
    q = low.material.uniforms,
    blow = (2.5 + 7 * G.gust) * THICK;
  if (dt > 0) {
    q.uOff.value.x += WIND[0] * blow * dt;
    q.uOff.value.z += WIND[1] * blow * dt;
    v3.set(WIND[0] * blow, 0, WIND[1] * blow)
      .addScaledVector(cam.position, -1 / dt)
      .addScaledVector(before, 1 / dt);
    q.uGo.value
      .copy(v3)
      .clampLength(0, 40)
      .multiplyScalar(1 / 100);
  }
  before.copy(cam.position);
  q.uP.value.copy(s.p);
  q.uN.value.copy(s.n);
  q.uA.value = (0.15 + 0.6 * G.gust) * (1 - s.stony);
  low.visible = G.state === 'play' && !s.air && !DUST;
  flakes.visible = ['play', 'scout', 'intro'].includes(G.state);
}
// the overhanging snow breaking up
function overhang(c, dt) {
  c.step(dt);
  for (const q of c.puffs)
    for (let k = 0; k < q.n; k++) {
      const i = (SP.i = (SP.i + 1) % SP.n),
        r = () => luck() - 0.5;
      SP.c[i] = 0;
      SP.p[i].copy(q.p).add(v3.set(r(), r() * 0.6, r()).multiplyScalar(q.wide * 1.6));
      SP.v[i].copy(q.v).add(v3.set(r() * 5, luck() * 2.5, r() * 5));
      SP.l[i] = 0.8 + luck() * 0.5;
    }
  c.puffs.length = 0;
  if (c.gone) {
    c.gone = false;
    const a = TR.g.attributes.position,
      A = a.array;
    for (let k = 0; k < Math.min(TR.all, TR.n); k++) {
      const o = k * TR.v * 3,
        h = c.near(A[o + 3], A[o + 5]);
      if (h && h.a > 0.1 && (c.off[h.i] || c.off[h.i + 1])) {
        A.fill(0, o, o + TR.v * 3);
        a.addUpdateRange(o, TR.v * 3);
        a.needsUpdate = true;
      }
    }
    TR.last = null;
  }
  for (const [k, f] of c.fx) G.skier.fx.push([k, f]);
  c.fx.length = 0;
}
// snow thrown up by someone else than him: where, how fast, and how wide it scatters
export function throwUp(p, v, wide) {
  const i = (SP.i = (SP.i + 1) % SP.n),
    r = () => luck() - 0.5;
  SP.c[i] = 0;
  SP.p[i].copy(p).add(v3.set(r() * 0.8, 0.05, r() * 0.8));
  SP.v[i].copy(v).add(v3.set(r(), luck() * 0.8, r()).multiplyScalar(wide));
  SP.l[i] = 0.7 + luck() * 0.4;
}
export function sprayStep(dt) {
  if (T.corn) overhang(T.corn, dt);
  const often = dt * 60; // some of it was found by eye, in grains for each picture of a phone that draws 60 a second
  const s = G.skier,
    m = s.moved;
  let k = 0;
  if (!s.held && !s.air) k = MOST * fills(m.much, 0.12) * dt;
  const puff = s.puff > 2;
  if (s.puff) {
    k += s.puff * 13;
    s.puff = 0;
  }
  const so = s.air ? 0 : s.soft * ss(0.8, 5, s.speed);
  k *= 1 - 0.8 * s.stony;
  if (s.fall)
    k = s.rag
      ? s.rag.touch
        ? k + (8 + s.speed * 0.65) * often
        : k * 0
      : Math.min(23, s.speed * 2.3) * often + (s.thump === true && k > 52 ? 18 : 0);
  k = Math.min(s.fall || s.thump === true || puff ? 44 : MOST * dt, k);
  /* a plume, but never so thick that it hides him */ const ski = s.yaw + s.yo, // it goes off their side, the way they are pushed
    rx = Math.cos(ski),
    rz = Math.sin(ski);
  let c = Math.floor(k + luck());
  while (c-- > 0) {
    const i = (SP.i = (SP.i + 1) % SP.n),
      a = luck() - 0.5;
    SP.c[i] = 0;
    SP.p[i].copy(s.p).add(new V3(Math.sin(ski) * a * 1.5 + (luck() - 0.5) * 0.3, 0.05, -Math.cos(ski) * a * 1.5 + (luck() - 0.5) * 0.3));
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.2 + luck() * 0.5)
      .addScaledVector(s.n, 0.5 + luck() * (1 + s.speed * 0.12));
    const out = (m.side || Math.sign(luck() - 0.5)) * luck() * Math.min(4, 0.4 + m.across * 0.55);
    SP.v[i].x += rx * out;
    SP.v[i].z += rz * out;
    SP.l[i] = 0.7 + luck() * 0.3;
    if (so > 0.1 && !s.fall) {
      const r = luck();
      if (r < so * HEAVY * 0.1) {
        SP.c[i] = SP.new = 2;
        SP.v[i].addScaledVector(s.n, r * 5);
      } /* clods */ else SP.l[i] += (so * 1.5) / HEAVY; // the lighter it is, the longer it hangs
    }
  }
  // his tips part the snow, and it curls off to both sides of them: fine grains, and in deep snow a low haze over them
  if (!s.held && !s.air && !s.fall && m.much)
    for (let c = Math.floor(1100 * fills(m.much - m.scrapes, 0.06) * dt + any()); c-- > 0;) {
      const i = (SP.i = (SP.i + 1) % SP.n),
        way = any() < 0.5 ? -1 : 1,
        at = way * (0.08 + any() * 0.2),
        on = 0.7 + any() * 0.3,
        out = way * any() * (0.4 + s.speed * 0.09);
      SP.c[i] = SP.new = any() < so * 0.75 ? 5 : 4;
      SP.p[i].copy(s.p).add(v3.set(Math.sin(ski) * on + rx * at, 0, -Math.cos(ski) * on + rz * at));
      SP.p[i].y += 0.02 - (s.n.x * (SP.p[i].x - s.p.x) + s.n.z * (SP.p[i].z - s.p.z)) / s.n.y;
      SP.v[i]
        .copy(s.v)
        .multiplyScalar(0.6 + any() * 0.35)
        .addScaledVector(s.n, 0.3 + any() * (0.4 + s.speed * 0.09));
      SP.v[i].x += rx * out;
      SP.v[i].z += rz * out;
      SP.l[i] = 0.35 + any() * 0.3;
    }
  for (let c = s.chips || 0; c-- > 0;) {
    const i = (SP.i = (SP.i + 1) % SP.n);
    SP.c[i] = SP.new = 1;
    SP.p[i].copy(s.p);
    const q = s.rag ? 1 : 0.35;
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.35)
      .addScaledVector(s.n, (1 + luck() * 5) * q)
      .add(new V3((luck() - 0.5) * 7, luck() * 2, (luck() - 0.5) * 7).multiplyScalar(q));
    SP.l[i] = 1;
  }
  s.chips = 0; // splinters of rock
  for (let c = s.plates || 0; c-- > 0;) {
    const i = (SP.i = (SP.i + 1) % SP.n),
      r = () => luck() - 0.5;
    SP.c[i] = SP.new = 3;
    SP.p[i].copy(s.p).add(v3.set(r() * 1.1, 0.05, r() * 1.1));
    SP.v[i]
      .copy(s.v)
      .multiplyScalar(0.35 + luck() * 0.4)
      .addScaledVector(s.n, 0.6 + luck() * (0.8 + s.speed * 0.12))
      .add(v3.set(r() * 3, 0, r() * 3));
    SP.l[i] = 0.8 + luck() * 0.4;
  }
  s.plates = 0; // slabs of crust
  for (let i = 0; i < SP.n; i++) {
    if (SP.l[i] <= 0) continue;
    SP.l[i] -= dt * (i % 3 ? 1.1 : 0.8);
    SP.v[i].y -= (FALLS + (4.2 - FALLS) * THICK) * dt;
    SP.v[i].x += 1.8 * THICK * dt;
    SP.v[i].multiplyScalar(1 - (0.15 + 1.05 * THICK) * dt);
    SP.p[i].addScaledVector(SP.v[i], dt);
  }
}
// for each picture, where the grains were a moment (back, s) before the last step: he is drawn that much behind it as well
export function sprayShow(back) {
  const was = spray.visible;
  spray.visible = SP.l.some(l => l > 0);
  if (!was && !spray.visible) return;
  const P = spray.geometry.attributes.position.array,
    L = spray.geometry.attributes.life.array,
    K = spray.geometry.attributes.kind.array;
  for (let i = 0; i < SP.n; i++) {
    P[i * 3] = SP.p[i].x - SP.v[i].x * back;
    P[i * 3 + 1] = SP.p[i].y - SP.v[i].y * back;
    P[i * 3 + 2] = SP.p[i].z - SP.v[i].z * back;
    L[i] = SP.l[i];
    K[i] = SP.c[i] > 3 ? SP.c[i] - 1 : SP.c[i] === 3 ? -2 : SP.c[i] === 2 ? -1 : SP.c[i] ? 2 : i % 3 ? 0 : 1;
  }
  const A = spray.geometry.attributes;
  A.position.needsUpdate = A.life.needsUpdate = true;
  if (SP.new) {
    A.kind.needsUpdate = true;
    SP.new = SP.l.some((l, i) => l > 0 && SP.c[i]);
  } // which are rock and which are snow
}
