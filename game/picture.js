// From the scene to the finished picture: cloud, glow, exposure, frost.
import * as THREE from 'three';
import { MOUNTAIN } from './day.js';
import { R, GL, forget, cam, HF, mk, val, V3, scene, pass } from './render.js';
import { G, afar } from './state.js';
import { clamp, ss, lerp } from './math.js';
import { QUAD_V, CLOUD_F, GLOW_F, SOFT_F, MIST_F, FINAL_V, FINAL_F } from './shaders.js';
import { U, UL } from './light.js';
import { eye } from './eye.js';
import { HDR, past, hdrShow } from './hdr.js';
import { SHARP, crisp, sharpened } from './crisp.js';
import { frameNo } from './tiles.js';
import { base } from './core.js';
import { HEAD, GOGGLES } from './cameras.js';

export let rt, // the picture, before cloud and light are laid over it
  clouds,
  final,
  glow,
  glowM,
  soft,
  softM,
  mist,
  mistM,
  cl = [];
const { heights } = MOUNTAIN,
  { glare, frost } = heights,
  GLARE = ss(...glare, MOUNTAIN.top.alt); // in the views from afar it is as on the top, however high the drone is, so that nothing brightens or darkens as it flies
function forgetMSAA() {
  const b = R.properties.get(rt).__webglMultisampledFramebuffer;
  if (!b) return;
  R.state.bindFramebuffer(GL.READ_FRAMEBUFFER, b);
  forget(GL.READ_FRAMEBUFFER, GL.COLOR_ATTACHMENT0, GL.DEPTH_ATTACHMENT);
  R.state.bindFramebuffer(GL.READ_FRAMEBUFFER, null);
}
export function resize() {
  const w = innerWidth,
    h = innerHeight,
    dp = devicePixelRatio || 1,
    full = Math.min(dp, 1.75),
    fine = Math.max(1, G.scale);
  G.most = clamp(
    Math.min(dp / full, Math.sqrt(4e6 / (w * h)) / full),
    1,
    1.6,
  ); /* the finest worth drawing: one for each dot of the screen, up to 4 million */
  const d = full * Math.min(G.scale, G.most),
    W = Math.max(2, Math.round(w * d)),
    Hh = Math.max(2, Math.round(h * d));
  R.setSize(W, Hh, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  G.W = W;
  G.H = Hh;
  if (!clouds) return;
  rt && (rt.depthTexture.dispose(), rt.dispose());
  cl.forEach(c => c.dispose());
  rt = new THREE.WebGLRenderTarget(W, Hh, {
    type: HF,
    samples: G.opt.samples || (G.scale > 0.7 ? 4 : 2),
    depthTexture: new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType),
  });
  if (G.opt.lean) Object.assign(rt.texture, { format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' }); // half the memory of the usual kind, and a phone has to move it all twice a frame
  const k = G.scale > 0.8 ? 2.5 * fine : 3.2,
    gw = 4 * fine;
  /* clouds and glow are soft, so they gain nothing from the finest sizes */ glow?.dispose();
  glow = new THREE.WebGLRenderTarget(Math.ceil(W / gw), Math.ceil(Hh / gw), {
    type: HF,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  soft?.dispose();
  soft = new THREE.WebGLRenderTarget(glow.width, glow.height, { type: HF, depthBuffer: false });
  cl = [0, 1].map(() => {
    const t = new THREE.WebGLRenderTarget(Math.ceil(W / k), Math.ceil(Hh / k), { type: HF, depthBuffer: false, count: 2 });
    Object.assign(t.textures[1], { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    return t;
  });
  mist?.dispose();
  mist = new THREE.WebGLRenderTarget(cl[0].width, cl[0].height, { type: HF, depthBuffer: false, count: 2 });
  Object.assign(mist.textures[1], { format: THREE.RedFormat, type: THREE.UnsignedByteType });
  mistM.uniforms.uCell.value = k;
  G.cut = 2;
}

export function pictureInit() {
  clouds = mk(
    QUAD_V,
    CLOUD_F,
    {
      ...U,
      uAmb: UL.uAmb,
      ...val({
        tDepth: null,
        tHist: null,
        tDist: null,
        tN: null,
        uInv: new THREE.Matrix4(),
        uPrev: new THREE.Matrix4(),
        uCam: new V3(),
        uSeaIn: 0,
        uSeaOut: 0,
        uBank: 0,
        uBankY: 7000,
        uDark: 0,
        uFrame: 0,
        uKeep: 0,
        uHalf: 0,
        uSteps: 20,
      }),
    },
    { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false },
  );
  glowM = mk(QUAD_V, GLOW_F, val({ tC: null, tCl: null, uPx: new THREE.Vector2(), uExp: 1 }), {
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  softM = mk(QUAD_V, SOFT_F, val({ tG: null, uGPx: new THREE.Vector2() }), { depthTest: false, depthWrite: false, toneMapped: false });
  mistM = mk(
    QUAD_V,
    MIST_F,
    val({ tCl: null, tDepth: null, tDist: null, uEye: new THREE.Vector4(), uPx: new THREE.Vector2(), uCell: 2.5 }),
    { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, toneMapped: false },
  );
  final = mk(
    FINAL_V,
    sharpened(HDR.on ? past(FINAL_F) : FINAL_F),
    {
      uLive: HDR.live,
      uSharp: SHARP.u,
      ...val({
        tMist: null,
        tEdge: null,
        tG: null,
        tDepth: null,
        tDist: null,
        uEye: new THREE.Vector4(),
        uPop: 1,
        tC: null,
        tCl: null,
        uPx: new THREE.Vector2(),
        uSunS: new V3(),
        uExp: 0.8,
        uFade: 1,
        uVig: 0.4,
        uFrost: 0,
        uGog: 0,
        uTime: 0,
      }),
    },
    { depthTest: false, depthWrite: false, toneMapped: false },
  );
}
const PV = new THREE.Matrix4(),
  PP = new THREE.Matrix4(),
  v3 = new V3();
let ci = 0;
// the noise the clouds are made of, from the second thread
export function cloudShape(noise) {
  const t = new THREE.Data3DTexture(noise, 48, 48, 48);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  clouds.uniforms.tN.value = t;
}
// draws the scene, then cloud, glow and the look of the film over it
export function picture(dt) {
  const u = clouds.uniforms,
    f = final.uniforms;
  PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  R.setRenderTarget(rt);
  R.clear();
  R.render(scene, cam);
  forgetMSAA();
  u.tDepth.value = rt.depthTexture;
  u.tHist.value = cl[ci].texture;
  u.tDist.value = cl[ci].textures[1];
  u.uInv.value.copy(PV).invert();
  u.uPrev.value.copy(PP);
  u.uCam.value.copy(cam.position);
  u.uFrame.value = frameNo % 64;
  u.uKeep.value = G.cut > 0 ? 0 : 0.86;
  u.uSteps.value = G.steps;
  u.uHalf.value = G.opt.half ? 1 : 0;
  if (G.cut > 0) G.cut--;
  ci ^= 1;
  pass(clouds, cl[ci]);
  PP.copy(PV);
  v3.copy(cam.position).addScaledVector(U.uSun.value, 9e4).project(cam);
  let vis = 0;
  if (v3.z < 1 && Math.abs(v3.x) < 1.3 && Math.abs(v3.y) < 1.3) {
    vis = 1;
    const s = U.uSun.value,
      l = Math.hypot(s.x, s.z),
      p = cam.position;
    for (let t = 15; t < 9000; t *= 1.25)
      if (base(p.x + (s.x / l) * t, p.z + (s.z / l) * t) > p.y + (s.y / l) * t) {
        vis = 0;
        break;
      }
  }
  G.fl = (G.fl || 0) + (vis - (G.fl || 0)) * Math.min(1, dt * 7);
  f.uSunS.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, G.fl * ss(-0.02, 0.2, U.uSun.value.y) * 2.2);
  f.tC.value = rt.texture;
  f.tCl.value = cl[ci].texture;
  f.tDist.value = cl[ci].textures[1];
  f.tDepth.value = rt.depthTexture;
  {
    const t = Math.tan((cam.fov * Math.PI) / 360);
    f.uEye.value.set(t * cam.aspect, t, cam.near, cam.far);
  }
  f.uPx.value.set(1 / cl[ci].width, 1 / cl[ci].height);
  {
    const m = mistM.uniforms;
    for (const k of ['tCl', 'tDist', 'tDepth', 'uEye', 'uPx']) m[k].value = f[k].value;
    pass(mistM, mist);
    f.tMist.value = mist.texture;
    f.tEdge.value = mist.textures[1];
  }
  f.uFade.value = G.fade;
  crisp();
  f.uExp.value = lerp(1.3, 0.84, ss(-0.05, 0.45, U.uSun.value.y)) * lerp(1, 0.5, afar() ? GLARE : ss(...glare, cam.position.y));
  /* the camera stops down for sunlit snow and a thin, dark sky */ f.uExp.value *= eye(dt, f, f.uExp.value);
  const hi = G.skier.g.visible ? clamp((G.skier.p.y - frost[0]) / (frost[1] - frost[0]), 0, 1) : 0;
  f.uVig.value = 0.16 + hi * 0.16 + hi * G.skier.exert * 0.3;
  G.fog = Math.max(0, (G.fog || 0) - dt * 0.7);
  f.uFrost.value = (G.cam === HEAD || G.cam === GOGGLES) && G.state === 'play' ? hi * (0.16 + G.fog * 0.4) : 0;
  f.uGog.value = G.cam === GOGGLES && ['play', 'pause'].includes(G.state) && !G.home && !G.skier.rag ? 1 : 0;
  f.uTime.value = U.uTime.value % 100;
  const gu = glowM.uniforms;
  gu.tC.value = f.tC.value;
  gu.tCl.value = f.tCl.value;
  gu.uExp.value = f.uExp.value;
  {
    const e = Math.max(1, G.scale);
    gu.uPx.value.set(e / rt.width, e / rt.height);
  }
  pass(glowM, glow);
  const so = softM.uniforms;
  so.tG.value = glow.texture;
  so.uGPx.value.set(1 / glow.width, 1 / glow.height);
  pass(softM, soft);
  f.tG.value = soft.texture;
  pass(final, null);
  hdrShow();
}
