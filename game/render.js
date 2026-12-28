// The renderer: the canvas, the scene, the camera, and drawing a whole picture through one shader.
import * as THREE from 'three';
import { $ } from './dom.js';
import { dbg } from './state.js';
import { HDR } from './hdr.js';

export const V3 = THREE.Vector3;
export const cv = $('view');
export let R;
try {
  const o = {
      alpha: HDR.on, // where hdr.js is told how bright each spot is
      premultipliedAlpha: true, // so that hdr.js gets the picture just as it is
      depth: false,
      stencil: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: dbg,
    },
    context = cv.getContext('webgl2', o);
  if (!context) throw new Error('no WebGL 2');
  R = new THREE.WebGLRenderer({
    canvas: cv,
    context,
    ...o,
  }); /* see-through canvases and a second depth buffer cost phones time and are not used */
} catch (e) {
  $('msg').textContent = 'This browser could not start 3D graphics (WebGL 2). Try Chrome, Edge or Safari with hardware acceleration on.';
  throw e;
}
// wide-colour screens (most recent phones) get the wider range, which makes strong colours stronger
try {
  const gl = R.getContext();
  if ('drawingBufferColorSpace' in gl && matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3';
} catch {}
// solid things first, then the ground from near to far, so that ground hidden behind other ground is never coloured in
R.setOpaqueSort(
  (a, b) =>
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    (a.object.near ?? -1e9) - (b.object.near ?? -1e9) ||
    a.material.id - b.material.id ||
    a.z - b.z ||
    a.id - b.id,
);
R.autoClear = false;
R.debug.checkShaderErrors = dbg;
/* asking makes the game stop and wait each time something new comes into view */ R.setPixelRatio(1);
export const HF = THREE.HalfFloatType;
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(60, 1, 0.25, 95000);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const qs = new THREE.Scene();
qs.add(quad);
// phones draw in small tiles and copy each to and from main memory: tell them which pictures need not be fetched or kept
export const GL = R.getContext();
export const forget = (t, ...a) => GL.invalidateFramebuffer(t, a);
export function pass(mat, target, sc) {
  quad.material = mat;
  if (sc) {
    target.scissor.set(...sc);
    target.scissorTest = true;
  }
  R.setRenderTarget(target);
  /* reads the scissor, so that comes first */ if (target && !sc)
    forget(GL.FRAMEBUFFER, ...target.textures.map((t, i) => GL.COLOR_ATTACHMENT0 + i));
  R.render(qs, quadCam);
  if (sc) target.scissorTest = false;
}
// a material from the text of its two shaders, and its uniforms from plain values
export const mk = (v, f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: u, ...o });
export const val = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
// a picture made of numbers
export const tex = (d, w, h, f = THREE.RGBAFormat, t = THREE.UnsignedByteType, mip = true, rep = false) => {
  const x = new THREE.DataTexture(d, w, h, f, t);
  x.magFilter = THREE.LinearFilter;
  x.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  x.generateMipmaps = mip;
  x.anisotropy = mip ? 8 : 1;
  if (rep) x.wrapS = x.wrapT = THREE.RepeatWrapping;
  x.needsUpdate = true;
  return x;
};
export function setFov(f, near) {
  if (innerWidth < innerHeight) f = Math.min(100, f * 1.25);
  if (Math.abs(cam.fov - f) > 0.05 || cam.near !== near) {
    cam.fov = f;
    cam.near = near;
    cam.updateProjectionMatrix();
  }
}

// A browser keeps a page that was left, in case he comes back. With another mountain open, a phone has no graphics memory for both: so this one lets go of it, and starts again if he does
addEventListener('pagehide', e => e.persisted && R.forceContextLoss());
addEventListener('pageshow', e => e.persisted && location.reload());
