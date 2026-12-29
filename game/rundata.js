// The figures of the last few runs: how fast each stretch was drawn, where he fell, what it was drawn on. They stay on this device until he copies them, with a button in the settings, and sends them to somebody. Nothing in them says who he is.
import { G } from './state.js';
import { $ } from './dom.js';
import { DAY } from './day.js';
import { GL } from './render.js';
import { HDR } from './hdr.js';
import { moved } from './feel.js';
import { howFast, stretches, inWords, time } from './howfast.js';

const KEPT = 'runs',
  RUNS = 5,
  FALLS = 40;
let runs = [],
  run, // the one he is on
  whose, // the game's own figures for it, which are new with every run
  down = false;
try {
  runs = JSON.parse(localStorage.getItem(KEPT)) ?? [];
} catch {}

// every picture
export function watch() {
  if (G.state !== 'play' || G.busy) return;
  const s = G.skier;
  if (whose !== G.stats) {
    whose = G.stats;
    run = { when: new Date().toISOString().slice(0, 16), day: DAY.k, from: G.from?.k, end: 'left', falls: [] };
    down = false;
  }
  const fell = !!(s.fall || s.lost);
  if (fell && !down && run.falls.length < FALLS)
    run.falls.push([s.lost || s.why, Math.round(time()), ...[s.p.y, s.p.x, s.p.z].map(Math.round)]);
  down = fell;
}
// writes it down. As often as you like: it is the same run until he sets off again
export function keep() {
  const h = run && whose === G.stats && howFast();
  if (!h) return;
  const r = v => (v === null ? null : +v.toFixed(1)),
    { slowest: w } = h;
  if (G.state === 'done') run.end = 'finished';
  Object.assign(run, {
    secs: Math.round(h.secs),
    average: r(h.average),
    slowest: { fps: r(w.fps), secs: Math.round(w.secs), alt: Math.round(w.alt), x: Math.round(w.x), z: Math.round(w.z) },
    first: r(h.first),
    last: r(h.last),
    smallest: h.smallest,
    hdr: !!HDR.live.value,
    help: [G.talk && 'radio', G.show && 'path'].filter(Boolean).join(' '),
    feel: moved(),
    skied: Math.round(G.stats.dist),
    rescues: G.stats.falls,
    parts: stretches(),
  });
  if (runs[0] !== run) runs = [run, ...runs].slice(0, RUNS);
  try {
    localStorage.setItem(KEPT, JSON.stringify(runs));
  } catch {}
}
addEventListener('visibilitychange', () => document.hidden && keep());

function text() {
  const info = GL.getExtension('WEBGL_debug_renderer_info');
  return JSON.stringify({
    chip: GL.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : GL.RENDERER),
    browser: navigator.userAgent,
    screen: [innerWidth, innerHeight, +devicePixelRatio.toFixed(2)],
    game: document.lastModified, // which version
    parts: 'secs, average, slowest 3 s, height, x, z, size %, camera',
    runs,
  });
}
async function copy() {
  const b = $('copyruns'),
    was = 'Copy run data',
    t = text();
  try {
    await navigator.clipboard.writeText(t);
    b.textContent = 'Copied. Now paste it in a message';
    setTimeout(() => (b.textContent = was), 4000);
  } catch {
    // some browsers refuse: then here it is, to be copied by hand
    $('runtext')?.remove();
    const a = Object.assign(document.createElement('textarea'), { id: 'runtext', readOnly: true, value: t, rows: 4 });
    b.after(a);
    a.focus();
    a.select();
  }
}
export function runsInit() {
  const p = document.createElement('div');
  p.id = 'runs';
  p.innerHTML = '<p id="ran" class="small"></p><button id="copyruns">Copy run data</button>';
  $('set').prepend(p);
  $('copyruns').onclick = copy;
  runsSay();
}
export function runsSay() {
  $('runs').hidden = !runs.length;
  if (runs.length) $('ran').textContent = inWords(runs[0]);
}
