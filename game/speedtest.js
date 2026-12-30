// How long this device takes to draw a picture, and what each part of it costs: open a descent with &speed after its name. It stands him in two places, leaves out or changes one thing at a time, and shows the times to be photographed.
// Every picture is waited for, so the time is the graphics chip's own, however often the screen changes. The rounds go through all of it in turn, so a phone that slows down as it warms up slows all of them alike.
import { G } from './state.js';
import { R, GL, scene } from './render.js';
import { terr, settle } from './tiles.js';
import { clouds, resize } from './picture.js';
import { HDR, hdrDone } from './hdr.js';
import { sky } from './light.js';
import { low, spray } from './snowfall.js';
import { SHARP } from './crisp.js';

const ROUNDS = window.quick ? 1 : 5,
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
const CRISP = SHARP.most;
const FILM = 'HDR as a film frame'; // only at the very end, as a browser that cannot do it may give up on HDR altogether
const all = (...ways) => [() => ways.forEach(w => w[0]()), () => ways.forEach(w => w[1]())],
  edges = opt('samples', 2),
  light = opt('lean', true),
  coarse = [() => mesh(1.2), () => mesh(LOD)],
  noClouds = [() => (skip = m => m === clouds), () => (skip = null)];
// what is changed, how, and how to put it back. Without HDR but for the first two: waiting for WebGPU as well hides the small differences
const WAYS = [
  ...(HDR.on ? [['With HDR', () => bright(1), () => bright(0)]] : []),
  ['Without HDR', () => {}, () => {}],
  ['Drawn at 76% size', () => size(0.76), () => size(1)],
  ['76%, not sharpened', () => (size(0.76), (SHARP.most = 0)), () => (size(1), (SHARP.most = CRISP))],
  ['Drawn at 50% size', () => size(0.5), () => size(1)],
  ['Edges half as smooth', ...edges],
  ['Lighter number format', ...light],
  ...[2, 8].filter(n => n !== deep()).map(n => [`Ground read ${n} deep, not ${deep()}`, () => look(n), () => look(deep())]),
  ['Coarser ground mesh', ...coarse],
  ['Edges, format and mesh', ...all(edges, light, coarse)],
  ['No clouds', ...noClouds],
  ['No ground', ...hide(isGround)],
  ['Only ground and sky', ...hide(o => !isGround(o) && o !== sky)],
  [
    'Next to nothing',
    ...all(
      noClouds,
      hide(() => true),
    ),
  ],
  ...(HDR.on ? [[FILM, () => (bright(1), (HDR.film = true)), () => (bright(0), (HDR.film = false))]] : []),
];

const STEEP = 0.16; // how far down his line
const FAST = 14; // m/s, as a good run goes
// which way his line goes there
const face = d => {
  const a = G.along(d),
    b = G.along(d + 8);
  return Math.atan2(b[0] - a[0], a[1] - b[1]);
};
// keeps him on his line at that speed, turning left and right all the way
function onLine(s, d, speed, secs) {
  const a = G.along(d),
    b = G.along(d + 8),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    left = Math.floor(secs / 0.75 + 0.5) % 2; // by the clock, or a slow phone would hold each turn so long that it brought him right round
  if (s.fall || s.lost || Math.hypot(a[0] - s.p.x, a[1] - s.p.z) > 15) s.place(a[0], a[1], face(d));
  s.v.x = ((b[0] - a[0]) / l) * speed;
  s.v.z = ((b[1] - a[1]) / l) * speed;
  G.K.arrowleft = left;
  G.K.arrowright = 1 - left;
}

export async function speedTest() {
  const el = document.createElement('pre');
  el.id = 'speedtest';
  el.style.cssText =
    'position:fixed;left:0;right:0;bottom:0;margin:0;z-index:20;padding:16px 16px calc(24px + env(safe-area-inset-bottom));background:rgba(5,20,50,.88);color:#fff;font:13px/1.55 ui-monospace,monospace;white-space:pre-wrap';
  document.body.append(el);
  const say = t => (el.textContent = t);
  say('Speed test: about a minute. Leave the phone alone.');
  while (G.busy) await next();
  await G.begin(G.STARTS[0].k);
  while (G.busy || G.state !== 'play') await next();
  G.radio.stop();
  G.manual = true;
  G.rare = false;
  G.fade = 1;
  const free = [],
    times = SPOTS.map(() => WAYS.map(() => []));
  size(1);
  // as it is played: fast and in turns down a steep stretch, with his eye getting used to the light and the path on the ground. How often a new picture comes, and how long the game itself is busy with each. Then the same with one thing left out, first of all the skiing
  const s = G.skier,
    from = G.T.line.len * STEEP,
    show = G.show,
    keep = [() => {}, () => {}];
  G.opt.eye = G.show = true;
  for (const [name, [on, off], speed = FAST] of [
    [`skiing, HDR ${HDR.on ? 'on' : 'off'}`, keep],
    ['standing there', keep, 0],
    ...(HDR.on ? [['HDR off', [() => bright(0), () => bright(1)]]] : []),
    ['75% size', [() => size(0.75), () => size(1)]],
    ['no snow thrown up', hide(o => o === spray || o === low)],
    ['no tracks', hide(o => o.geometry === G.track.g)],
    ['no skier, nobody', hide(o => o.isSkinnedMesh || o.isInstancedMesh || G.skier.g.getObjectById(o.id))],
    ['no clouds', noClouds],
    ['skiing again', keep],
  ]) {
    bright(HDR.on ? 1 : 0);
    say(`Speed test: ${name}`);
    let d = from;
    const [x, z] = G.along(d);
    s.place(x, z, face(d));
    G.camSnap();
    settle();
    G.frame(1e-3);
    on();
    const t = [],
      js = [];
    let fell = 0;
    for (let i = 0, last = await next(); i < (window.quick ? 26 : 200); i++) {
      const a = performance.now(),
        dt = Math.min(0.05, (a - last) / 1000 || 1 / 60);
      d += speed * dt;
      if (speed) onLine(s, d, speed, (d - from) / speed);
      G.frame(dt);
      if (speed) fell += s.fall || s.lost ? 1 : 0;
      js.push(performance.now() - a);
      const now = await next();
      if (i > 20) t.push(now - last);
      last = now;
    }
    G.K.arrowleft = G.K.arrowright = 0;
    off();
    free.push(
      `${(1000 / (t.reduce((a, b) => a + b) / t.length)).toFixed(0).padStart(3)} a second, ${mid(js).toFixed(1).padStart(4)}  ${name}${fell ? ' (fell)' : ''}`,
    );
  }
  G.opt.eye = false;
  G.show = show;
  bright(0);
  for (const [i, part] of SPOTS.entries()) {
    const a = G.along(G.T.line.len * part),
      b = G.along(G.T.line.len * part + 14);
    G.busy = true;
    s.place(a[0], a[1], 0);
    s.yaw = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
    G.state = 'play';
    G.camSnap();
    G.frame(1e-3);
    settle(60);
    for (let r = 0; r < ROUNDS; r++)
      for (const [j, [name, on, off]] of WAYS.entries()) {
        if (name === FILM && !(i === SPOTS.length - 1 && r === ROUNDS - 1)) continue;
        say(`Speed test: place ${i + 1} of ${SPOTS.length}, round ${r + 1} of ${ROUNDS}\n${name}`);
        on();
        for (let n = -2; n < EACH; n++) {
          if (n < 1) await next();
          const t = performance.now();
          try {
            G.draw(1e-3);
          } catch (e) {
            if (name !== FILM) throw e;
            console.warn('no film frame:', e);
            break;
          }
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
    plain = WAYS.findIndex(([k]) => k === 'Without HDR'),
    first = times.map(t => mid(t[plain].slice(0, EACH))),
    last = times.map(t => mid(t[plain].slice(-EACH)));
  say(
    `${chip}\n${G.W} by ${G.H}, screen ${devicePixelRatio.toFixed(2)}, HDR ${HDR.on ? 'on' : HDR.able ? 'off' : 'not here'}\n` +
      'Pictures a second, and ms of the game itself\n' +
      free.join('\n') +
      '\n\nMilliseconds a picture, at two places\n' +
      WAYS.map(([k], j) => m.map(v => (v[j]?.toFixed(1) ?? '-').padStart(6)).join('') + '  ' + k).join('\n') +
      `\n\nFirst round ${first.map(v => v.toFixed(1)).join(', ')}. Last ${last.map(v => v.toFixed(1)).join(', ')}` +
      '\nDone. Take a screenshot of this.',
  );
  el.dataset.done = 1;
}
