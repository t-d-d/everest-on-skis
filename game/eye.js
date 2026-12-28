// His eye. The sun and the height set the exposure (picture.js), and on top of that the picture slowly gets used to what is in it, as an eye does: quicker into the light than into the shade, and never all the way.
import * as THREE from 'three';
import { R, cam, mk, val, pass } from './render.js';
import { G, afar } from './state.js';
import { clamp, lerp, ss } from './math.js';
import { U } from './light.js';
import { HDR } from './hdr.js';
import { QUAD_V } from './shaders.js';

const USUAL = -1.5, // the light it is happy with, as a power of two: sunlit snow is about -0.5, a face in the shade about -2.7
  SHADE = { much: 0.6, most: 0.75, secs: 3 }, // in the dark: how far it goes towards the usual, at most how far, and how slowly
  LIGHT = { much: 0.35, most: 0.32, secs: 1 },
  DUSK = 0.3, // once the sun is down it goes no further than this, or night would look like day
  EVERY = 0.15; // seconds between looks
// The picture is measured in N by N spots, most in the middle, where he is heading. Each is read back as one byte, from 2^LOW to 2^(LOW + SPAN)
const N = 16,
  LOW = -8,
  SPAN = 12,
  W = Array.from({ length: N * N }, (_, i) => {
    const x = (((i % N) + 0.5) / N) * 2 - 1,
      y = ((Math.floor(i / N) + 0.5) / N) * 2 - 1;
    return 0.15 + Math.exp(-(x * x + y * y) * 2.2);
  });
// how much light there is in a spot, the mean of 64 looks, and how many of them went past him: his own dark suit is not what he sees
const METER_F = /* glsl */ `precision highp float; varying vec2 vU; uniform mediump sampler2D tC,tCl; uniform highp sampler2D tDepth; uniform vec2 uNear; uniform float uExp,uHim;
void main(){ float s=0.,n=0.; for(int j=0;j<8;j++) for(int i=0;i<8;i++){ vec2 u=vU+(vec2(float(i),float(j))-3.5)/${N * 8}.; vec4 k=texture2D(tCl,u); vec3 c=(min(texture2D(tC,u).rgb,vec3(24.))*(1.-k.a)+k.rgb)*uExp;
    float past=uNear.x*uNear.y/(uNear.y-texture2D(tDepth,u).r*(uNear.y-uNear.x))>uHim?1.:0.; n+=past; s+=past*clamp(log2(dot(c,vec3(.2126,.7152,.0722))+1e-4)+${-LOW}.,0.,${SPAN}.); }
  gl_FragColor=vec4(s/max(n,1.)/${SPAN}.,n/64.,0.,1.); }`;
const spots = new Uint8Array(N * N * 4);
let to,
  meter,
  busy = false,
  fresh = true, // he has only just got here: used to it already
  next = 0,
  want = 1,
  now = 1;
// how much brighter to draw it, for the light that was seen
function wanted() {
  let s = 0,
    all = 0;
  W.forEach((w, i) => {
    w *= spots[i * 4 + 1];
    all += w;
    s += w * spots[i * 4];
  });
  if (all < 500) return want; // his face is in the snow
  const off = USUAL - (LOW + (SPAN * s) / all / 255),
    most = lerp(DUSK, SHADE.most, ss(-0.05, 0.12, U.uSun.value.y));
  // with HDR bright snow keeps its shape without being darkened
  return 2 ** clamp(off * (off > 0 ? SHADE : LIGHT).much, HDR.live.value ? 0 : -LIGHT.most, most);
}
function look({ tC, tCl, tDepth }, exposure) {
  to ??= new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  meter ??= mk(QUAD_V, METER_F, val({ tC: null, tCl: null, tDepth: null, uNear: new THREE.Vector2(), uHim: 0, uExp: 1 }), {
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const u = meter.uniforms;
  u.tC.value = tC.value;
  u.tCl.value = tCl.value;
  u.tDepth.value = tDepth.value;
  u.uNear.value.set(cam.near, cam.far);
  u.uHim.value = cam.position.distanceTo(G.skier.p) + 1.5;
  u.uExp.value = exposure;
  pass(meter, to);
  busy = true;
  // without waiting for the graphics card, which would hold up the picture
  R.readRenderTargetPixelsAsync(to, 0, 0, N, N, spots)
    .then(() => {
      want = wanted();
      if (fresh || G.fade < 0.1) now = want;
      fresh = false;
    })
    .catch(() => {})
    .finally(() => (busy = false));
}
// how many times as bright to draw this picture. u: what it is made of; exposure: by the sun and the height
export function eye(dt, u, exposure) {
  if (afar() || (G.manual && !G.opt.eye)) {
    fresh = true;
    return (now = want = 1);
  }
  if (G.state === 'pause') return now;
  if ((next -= dt) <= 0 && !busy) {
    next = EVERY;
    look(u, exposure);
  }
  now *= (want / now) ** (1 - Math.exp(-dt / (want < now ? LIGHT : SHADE).secs));
  return now;
}
