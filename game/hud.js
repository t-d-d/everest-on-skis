// Messages, and what shows on which screen.
import { keep, runsSay } from './rundata.js';
import { $ } from './dom.js';
import { G } from './state.js';
import { lerp } from './math.js';

let toastT, noteT;
export function toast(t) {
  const e = $('toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), 1900);
}
let trickT;
export function trickSay(w) {
  const e = $('trick');
  e.innerHTML = w.good
    ? `<b>${w.name}</b><span>+${w.points.toLocaleString('en-GB')}${w.times > 1 ? ` ×${w.times}` : ''}</span>`
    : '<b>Failed</b>';
  e.className = '';
  void e.offsetWidth; // so that the same one twice moves twice
  e.className = w.good ? 'on' : 'on bad';
  clearTimeout(trickT);
  trickT = setTimeout(() => (e.className = ''), w.good ? 1700 : 1100);
}
export function note(h, b, ms = 9500) {
  const e = $('note');
  clearTimeout(noteT);
  if (!h) return e.classList.remove('on');
  $('nh').textContent = h;
  $('nb').textContent = b;
  e.classList.add('on');
  noteT = setTimeout(() => e.classList.remove('on'), ms);
}
export function hud() {
  document.body.dataset.state = G.state;
  if (['menu', 'done', 'pause'].includes(G.state)) {
    keep();
    runsSay();
  }
  const own = !G.talk && !G.show;
  document.body.dataset.guide = own ? 'own' : (G.talk ? 'radio ' : '') + (G.show ? 'path' : '');
  if (G.state === 'pause') $('tomenu').before($('help'), $('opts'), $('feel'));
  else if (G.state === 'menu') {
    $('set').prepend($('help'), $('opts'), $('feel'));
  }
  /* one set of settings, on whichever screen is up */ G.routeM?.forEach(
    m => (m.visible = G.state === 'done' || (!own && (G.state === 'menu' || G.state === 'map'))),
  );
  if (G.boots) G.boots.visible = !own;
  if (G.mine) G.mine.visible = G.state === 'map' || G.state === 'done';
  G.wandM?.forEach(m => (m.visible = G.show));
  if (G.skier) G.skier.g.visible = G.state !== 'menu';
  G.cut = 2;
}
let fadeN = 0;
export const fade = async (to, ms = 700) => {
  const a = G.fade,
    t0 = performance.now();
  await new Promise(r => {
    const me = ++fadeN,
      f = () => {
        if (me !== fadeN) return r();
        /* a newer fade takes over */ const k = Math.min(1, (performance.now() - t0) / ms);
        G.fade = lerp(a, to, k);
        k < 1 ? setTimeout(f, 16) : r();
      };
    f();
  });
};
G.fade = 1;
