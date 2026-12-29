// A trial, off until it is chosen in the settings: on a screen that can show light brighter than white, sunlit snow and glints are.
// The game is drawn as ever, by WebGL, which cannot reach such a screen. How far past white each spot goes is put in the picture's fourth channel, and WebGPU, which can, does only the last step.
import { $ } from './dom.js';

const KEPT = 'hdr';
let asked = false;
try {
  asked = localStorage.getItem(KEPT) === '1';
} catch {}
// a browser may have WebGPU and yet not say so of the screen, or the other way round. It takes both
const able = !!navigator.gpu && matchMedia('(dynamic-range: high)').matches;
export const HDR = { able, on: able && asked, live: { value: 0 } }; // live: 1 once WebGPU is showing the picture. Until then, and if it ever fails, what WebGL drew is on the screen
export function choose(on) {
  localStorage.setItem(KEPT, on ? '1' : '0');
  sessionStorage.setItem('chosen', '1'); // straight back to the start screen
  location.reload();
}

// The picture is handed over as if already multiplied by its fourth channel, which it is not. So the browser has nothing to work out, and copies it as it is. Asked for the plain colours it multiplied them and divided them again: that took time, and where the channel was nothing the colour was lost, and the sun was black.
// Sunlit snow is about 1 before the tone curve squeezes it under white, a glint on ice 7 and more. Snow goes to about one and a half times white, and what is brighter
// rises ever more slowly from there, so that ice shines and still has its ripples, and no patch of it glares like a lamp beside the snow. Only the sun itself goes past three times
const PAST = `float y=max(light-.45,0.), over=.75*y*y/(y*y+.5)+1.6*y/(y+6.), sun=uSunS.z>0.?smoothstep(.07,.03,length((vU-uSunS.xy)*asp)):0.;`;
export function past(shader) {
  const curve = 'c=clamp(mix(aces(c),byL,.45),0.,1.);',
    end = 'gl_FragColor=vec4(c*uFade,1.); }';
  if (!shader.includes(curve) || !shader.includes(end)) throw new Error('the last shader has changed: hdr.js must follow it');
  return shader
    .replace('void main(){', 'uniform float uLive; void main(){ float light;')
    .replace(curve, `light=L; ${curve} ${PAST}`)
    .replace(end, 'gl_FragColor=vec4(c*uFade,1.-uLive*uFade*.25*log2(1.+over+1.2*sun*smoothstep(1.7,7.,light))); }');
}
const WGSL = /* wgsl */ `@group(0) @binding(0) var t: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2. - 1., f32(i & 2u) * 2. - 1., 0., 1.); }
fn linear(c: vec3f) -> vec3f { return select(pow((c + .055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(.04045)); }
fn coded(c: vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1. / 2.4)) - .055, c * 12.92, c <= vec3f(.0031308)); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { let c = textureLoad(t, vec2i(p.xy), 0); return vec4f(coded(linear(c.rgb) * exp2((1. - c.a) * 4.)), 1.); }`;

let gpu = null;
export async function hdrInit(cv, colorSpace) {
  if (!HDR.on) return;
  const el = document.createElement('canvas');
  el.id = 'bright';
  const stop = why => {
    console.warn('no HDR:', why);
    gpu = null;
    HDR.live.value = 0;
    el.remove();
    const say = $('hdrsay');
    if (say) say.textContent = 'HDR could not start here, so this is the normal picture.';
  };
  try {
    const card = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!card) return stop('no graphics card for it');
    const device = await card.requestDevice(),
      to = el.getContext('webgpu'),
      format = 'rgba16float';
    device.lost.then(i => stop(i.message));
    device.onuncapturederror = e => stop(e.error.message);
    to.configure({ device, format, colorSpace, toneMapping: { mode: 'extended' } });
    if (to.getConfiguration && to.getConfiguration().toneMapping?.mode !== 'extended') return stop('the browser does not go past white');
    const module = device.createShaderModule({ code: WGSL }),
      pipe = await device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module },
        fragment: { module, targets: [{ format }] },
        primitive: {},
      });
    cv.after(el);
    gpu = { cv, el, device, to, pipe, colorSpace };
    HDR.live.value = 1;
  } catch (e) {
    stop(e.message);
  }
}
export const hdrDone = () => gpu && HDR.live.value && gpu.device.queue.onSubmittedWorkDone(); // for the speed test
// the other way to hand it over, only timed so far (speedtest.js): as a frame of a video, which WebGPU may read where it is
const FILM = WGSL.replace('texture_2d<f32>', 'texture_external').replace('vec2i(p.xy), 0)', 'vec2u(p.xy))');
function hdrFilm() {
  const { cv, el, device, to, colorSpace } = gpu;
  if (!gpu.film) {
    const module = device.createShaderModule({ code: FILM });
    gpu.film = device.createRenderPipeline({
      layout: 'auto',
      vertex: { module },
      fragment: { module, targets: [{ format: 'rgba16float' }] },
      primitive: {},
    });
  }
  [el.width, el.height] = [cv.width, cv.height];
  const frame = new VideoFrame(cv, { timestamp: 0 }),
    resource = device.importExternalTexture({ source: frame, colorSpace });
  show(gpu.film, device.createBindGroup({ layout: gpu.film.getBindGroupLayout(0), entries: [{ binding: 0, resource }] }), device, to);
  frame.close();
}
function show(pipe, from, device, to) {
  const work = device.createCommandEncoder(),
    p = work.beginRenderPass({ colorAttachments: [{ view: to.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
  p.setPipeline(pipe);
  p.setBindGroup(0, from);
  p.draw(3);
  p.end();
  device.queue.submit([work.finish()]);
}
// straight after WebGL has drawn the picture, before the browser takes it away
export function hdrShow() {
  if (!gpu || !HDR.live.value) return;
  if (HDR.film) return hdrFilm();
  const { cv, el, device, to, pipe, colorSpace } = gpu,
    size = [cv.width, cv.height];
  if (!gpu.tex || el.width !== cv.width || el.height !== cv.height) {
    [el.width, el.height] = size;
    gpu.tex?.destroy();
    gpu.tex = device.createTexture({
      size,
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    gpu.from = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: gpu.tex.createView() }] });
  }
  device.queue.copyExternalImageToTexture({ source: cv }, { texture: gpu.tex, colorSpace, premultipliedAlpha: true }, size);
  show(pipe, gpu.from, device, to);
}
