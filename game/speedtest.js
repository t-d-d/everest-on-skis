// How long this device takes to draw a picture, and what each part of it costs: open a descent with &speed after its name. It stands him in two places, leaves out or changes one thing at a time, and shows the times to be photographed.
// Every picture is waited for, so the time is the graphics chip's own, however often the screen changes. The rounds go through all of it in turn, so a phone that slows down as it warms up slows all of them alike.
import { G } from './state.js';
import { R, GL, scene } from './render.js';
import { terr, settle } from './tiles.js';
import { clouds, resize } from './picture.js';
import { HDR, hdrDone } from './hdr.js';
import { sky } from './light.js';

const ROUNDS = window.quick ? 1 : 3,
  EACH = 5, // pictures timed each time round
  SPOTS = [0.07, 0.5]; // how far down his line: high up, and half-way
const px = new Uint8Array(4),
  next = () => new Promise(requestAnimationFrame),
  mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
// wait until everything asked for is drawn
function drawn() {
  GL.bindFramebuffer(GL.READ_FRAMEBUFFER, null);
  R.state.bindFramebuffer(GL.READ_FRAMEBUFFER, null);
  GL.readPixels(0, 0, 1, 1, GL.RGBA, GL.UNSIGNED_BYTE, px);
}
// how carefully the pattern of the ground is read where it is seen at a flat angle
const look = n => {
  const e = R.extensions.get('EXT_texture_filter_anisotropic');
  R.state.bindTexture(GL.TEXTURE_2D, R.properties.get(terr.uniforms.tD.value).__webglTexture);
  if (e) GL.texParameterf(GL.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, n);
};
const deep = () => terr.uniforms.tD.value.anisotropy,
  LOD = G.lod,
  mesh = k => {
    G.lod = k;
    settle();
  };
const size = k => {
    G.scale = k;
    resize();
  },
  opt = (k, v) => {
    const was = G.opt[k];
    return [() => ((G.opt[k] = v), resize()), () => ((G.opt[k] = was), resize())];
  };
// leave out what is not wanted, by its material
const draw = R.render.bind(R);
let skip = null;
R.render = (sc, c) => {
  if (sc !== scene && skip && skip(sc.children[0]?.material)) return;
  draw(sc, c);
};
const isGround = o => o.material === terr || o.material?.fragmentShader === terr.fragmentShader;
const hide = which => {
  let gone = [];
  return [
    () => {
      gone = [];
      scene.traverse(o => (o.isMesh || o.isPoints || o.isSprite ? o.visible && which(o) && gone.push([o, o.layers.mask]) : 0));
      gone.forEach(([o]) => (o.layers.mask = 0));
    },
    () => gone.forEach(([o, m]) => (o.layers.mask = m)),
  ];
};
const bright = on => {
  HDR.live.value = on;
  const el = document.getElementById('bright');
  if (el) el.style.display = on ? '' : 'none';
};
const WAYS = [
  ['As it is', () => {}, () => {}],
  ...(HDR.on ? [['Without HDR', () => bright(0), () => bright(1)]] : []),
  ['Drawn at 76% size', () => size(0.76), () => size(1)],
  ['Drawn at 50% size', () => size(0.5), () => size(1)],
  ['Edges half as smooth', ...opt('samples', 2)],
  ['Lighter number format', ...opt('lean', true)],
  ...[2, 4, 8].filter(n => n !== deep()).map(n => [`Ground read ${n} deep, not ${deep()}`, () => look(n), () => look(deep())]),
  ['Coarser ground mesh', () => mesh(1.2), () => mesh(LOD)],
  ['No clouds', () => (skip = m => m === clouds), () => (skip = null)],
  ['No ground', ...hide(isGround)],
  ['Only ground and sky', ...hide(o => !isGround(o) && o !== sky)],
];

export async function speedTest() {
  const el = document.createElement('pre');
  el.id = 'speedtest';
  el.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;margin:0;z-index:20;padding:16px 16px calc(24px + env(safe-area-inset-bottom));background:rgba(5,20,50,.88);color:#fff;font:13px/1.55 ui-monospace,monospace;white-space:pre-wrap';
  document.body.append(el);
  const say = t => (el.textContent = t);
  say('Speed test: about half a minute. Leave the phone alone.');
  while (G.busy) await next();
  await G.begin(G.STARTS[0].k);
  while (G.busy || G.state !== 'play') await next();
  G.radio.stop();
  G.manual = true;
  G.fade = 1;
  const free = {},
    times = SPOTS.map(() => WAYS.map(() => []));
  size(1);
  // as it is played: how often a new picture comes
  for (const [name, on, off] of WAYS.slice(0, HDR.on ? 2 : 1)) {
    on();
    const t = [];
    for (let i = 0, last = await next(); i < 90; i++) {
      G.frame(1 / 60);
      const now = await next();
      if (i > 20) t.push(now - last);
      last = now;
    }
    off();
    free[name] = t.reduce((a, b) => a + b) / t.length;
  }
  const s = G.skier;
  for (const [i, part] of SPOTS.entries()) {
    const a = G.along(G.T.line.len * part),
      b = G.along(G.T.line.len * part + 14);
    s.place(a[0], a[1], 0);
    s.yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    G.state = 'play';
    G.camSnap();
    G.frame(1e-3);
    settle(60);
    for (let r = 0; r < ROUNDS; r++)
      for (const [j, [name, on, off]] of WAYS.entries()) {
        say(`Speed test: place ${i + 1} of ${SPOTS.length}, round ${r + 1} of ${ROUNDS}\n${name}`);
        on();
        for (let n = -2; n < EACH; n++) {
          if (n < 1) await next();
          const t = performance.now();
          G.draw(1e-3);
          drawn();
          await hdrDone();
          if (n >= 0) times[i][j].push(performance.now() - t);
        }
        off();
      }
  }
  const info = GL.getExtension('WEBGL_debug_renderer_info'),
    chip = info ? GL.getParameter(info.UNMASKED_RENDERER_WEBGL) : '?',
    m = times.map(t => t.map(mid)),
    first = times.map(t => mid(t[0].slice(0, EACH))),
    last = times.map(t => mid(t[0].slice(-EACH)));
  say(
    `${chip}\n${G.W} by ${G.H}, screen ${devicePixelRatio.toFixed(2)}, HDR ${HDR.on ? 'on' : HDR.able ? 'off' : 'not here'}\n` +
      Object.entries(free)
        .map(([k, v]) => `Played, ${k.toLowerCase()}: ${(1000 / v).toFixed(0)} a second\n`)
        .join('') +
      '\nMilliseconds a picture, at two places\n' +
      WAYS.map(([k], j) => m.map(v => v[j].toFixed(1).padStart(6)).join('') + '  ' + k).join('\n') +
      `\n\nFirst round ${first.map(v => v.toFixed(1)).join(', ')}. Last ${last.map(v => v.toFixed(1)).join(', ')}` +
      '\nDone. Take a screenshot of this.',
  );
  el.dataset.done = 1;
}
