// One step of a run: the skier, his crew, the clock, the places he comes to, and the last metres.
import { Risky } from './risky.js';
import { END, clockFor, PLACES, ROPE, place } from './places.js';
import { MOUNTAIN } from './day.js';
import { G } from './state.js';
import { radio, snd, arrive } from './voice.js';
import { snap, camSign, HEAD, GOGGLES, DRONE } from './cameras.js';
import { look, readInput, inp } from './input.js';
import { fade, toast, note, trickSay } from './hud.js';
import { homeOff, finish, lost, hint, abseil, night, newWay } from './flow.js';
import { on, turned } from './pistes.js';
import { pisteShow } from './forks.js';
import { sprayStep } from './snowfall.js';
import { sluffStep } from './sluff.js';
import { trackAdd } from './track.js';
import { printStep } from './prints.js';
import { progress, T, hudAlt } from './core.js';
import { surpriseStep } from './surprise.js';
import { signStep } from './signs.js';
import { $ } from './dom.js';

function homeStep(dt) {
  const b = END,
    s = G.skier,
    near = Math.hypot(s.p.x - b.x, s.p.z - b.z) < 110;
  if (!near && !G.home) {
    G.arr = 0;
    return;
  }
  if (!G.arr && !G.home) radio.place(b);
  G.arr = (G.arr || 0) + dt;
  if (s.fall || s.lost) return;
  if (!G.home) {
    const a = (b.tx - s.p.x) * b.ux + (b.tz - s.p.z) * b.uz,
      d = Math.hypot(b.tx - s.p.x, b.tz - s.p.z);
    if (d < 1.5 + (s.speed * s.speed) / 20 || (a < 0 && d < 30) || (s.held && d < 26 && G.arr > 2) || G.arr > 60) {
      G.home = 0.001;
      G.camWas = G.cam;
      if (G.cam === HEAD || G.cam === GOGGLES) snap();
      G.cam = DRONE;
      G.homeA = Math.atan2(b.ux, -b.uz) + 2.75;
      look.x = look.y = 0;
      camSign(G.camWas);
    }
    return;
  }
  G.home += dt;
  if (G.home > 9 && !G.busy) {
    G.busy = true;
    fade(0, 900).then(() => {
      homeOff();
      finish();
      G.busy = false;
      fade(1, 900);
    });
  }
}
const noises = () => {
  for (const [k, f] of G.skier.fx) snd.hit(k, f);
  G.skier.fx.length = 0;
};
// what came of his last trick, and his score once he has one
let told = false; // how to face forwards again, the first time he lands backwards
const scored = () => {
  const t = G.skier.trick,
    w = t.news;
  if (w) {
    t.news = null;
    trickSay(w);
    if (t.rear && !told) {
      told = true;
      setTimeout(
        () =>
          t.rear &&
          toast(document.body.classList.contains('touch') ? 'Swipe sideways from Hop to turn round' : 'B and ← or → turns him round'),
        1500,
      );
    }
  }
  const s = t.total ? `${t.total.toLocaleString('en-GB')}${t.combo > 1 ? ` ×${t.combo}` : ''}` : '';
  if ($('score').textContent !== s) $('score').textContent = s;
};
export const flying = () =>
  MOUNTAIN.freestyle && G.state === 'play' && !G.busy && !G.home && !G.skier.fall && (G.skier.air > 0 || G.skier.jumps > 0 || G.skier.dips);
export const hop = () => {
  if (G.state === 'play' && !G.busy && !G.home && !G.arr) G.skier.hop();
};
// skis off, or on again
export const skis = () => {
  if (G.state === 'play' && !G.busy && !G.home && !G.arr && G.skier.swap()) G.keysT = G.skier.foot ? 9 : 0; // what the keys do on foot
};
export const pace = dt => {
  G.downT = G.skier.fall ? G.downT + dt : 0;
  if (G.skier.slow > 0) {
    G.skier.slow -= dt;
    return dt * 0.28;
  }
  return dt;
}; // slow motion as the first bone goes
// the button for it: while he stands, and all the time on foot
const kit = () => {
  const s = G.skier,
    b = $('bskis'),
    t = s.foot ? 'Skis on' : 'Skis off';
  document.body.toggleAttribute('data-foot', s.foot);
  b.hidden = !(s.foot || s.held) || !!s.fall || !!G.home || !!G.arr;
  if (b.title !== t) b.setAttribute('aria-label', (b.title = t));
};
// Standing still, he has the buttons for all that takes your eyes off the snow: the map, the drone, his skis, and the pause. While he moves there is only the camera's
let moved = 0; // when he last did
const standing = () => {
  const s = G.skier,
    t = performance.now(),
    down = s.fall || s.lost || G.busy;
  if (down || (!s.held && s.speed > 0.3)) moved = t;
  document.body.toggleAttribute('data-still', !down && (s.held || t - moved > 600)); // stuck, he stands too
};
let hT = 0;
const risky = new Risky();
export function game(dt) {
  readInput(dt);
  const n = Math.max(1, Math.ceil(dt / 0.0056)); // 180 steps a second, on a fast phone or a slow one, so that he skis alike on both
  if (G.busy && G.skier.lost) {
    if (G.skier.rag) {
      for (let i = 0; i < n; i++) G.skier.ragStep(dt / n);
      sprayStep(dt);
      sluffStep(dt);
      noises();
    }
    return;
  }
  if (G.home) {
    inp.stop = G.skier.speed > 0.3;
    inp.steer = inp.back = 0;
    inp.go = false;
  }
  G.skier.rocks.update(G.skier.p);
  if (!G.busy) for (let i = 0; i < n; i++) G.skier.step(dt / n, inp);
  if (!(G.skier.jumps > 0)) inp.flick = null; // a quick thumb may be ahead of him: it waits until he is off the snow
  inp.throw = 0;
  surpriseStep(dt);
  scored();
  trackAdd();
  printStep();
  sprayStep(dt);
  sluffStep(dt);
  const s = G.stats;
  if (!G.skier.held) {
    s.t0 += dt;
    s.dist += G.skier.speed * dt;
  }
  if (!G.skier.fall && !G.skier.air) s.max = Math.max(s.max, G.skier.speed);
  homeStep(dt);
  if (!G.busy && !G.arr) radio.update(dt, G.skier, G.bank * (1 - (G.top || 0)), G.crew);
  signStep(dt);
  noises();
  hint();
  if (G.skier.said) {
    toast(G.skier.said);
    G.skier.said = null;
  }
  if (G.skier.lost) return lost();
  if ((hT -= dt) > 0) return;
  hT = 0.12;
  if (T.way && turned(G.skier.p.x, G.skier.p.z)) {
    // onto another piste
    newWay();
    G.maxD = 0;
  }
  const p = progress(G.skier.p.x, G.skier.p.z),
    off = T.climb ? Math.min(p.off, progress(G.skier.p.x, G.skier.p.z, T.climb).off) : p.off; // from the nearer of the two known lines
  if (!G.arr) s.off = Math.max(s.off, p.off);
  if (p.off < 350) G.maxD = Math.max(G.maxD, p.d);
  let g = clockFor(G.maxD);
  G.hours = g > G.hours ? Math.min(g, G.hours + 0.004) : G.hours;
  let near = PLACES[0];
  for (const q of PLACES) if (G.maxD >= q.d - 30) near = q;
  $('alt').textContent = Math.round(hudAlt(G.skier.p.y)).toLocaleString('en-GB');
  $('spd').textContent = Math.round(G.skier.speed * 3.6);
  $('spd').dataset.risk = ['', 'amber', 'red'][risky.step(0.12, G.skier)];
  $('slope').textContent = Math.round(G.skier.slope) + '°';
  {
    const a = Math.min(68, G.skier.slope) / 57.3,
      l = Math.min(26, 23 / Math.tan(Math.max(0.01, a))),
      h = l * Math.tan(a);
    $('wedge').firstChild.setAttribute('d', `M2 ${(24.5 - h).toFixed(1)}V24.5H${(2 + l).toFixed(1)}Z`);
  }
  standing();
  kit();
  if (T.way) pisteShow(p.off < (on(p.d).p.shown ? 140 : 60) ? on(p.d).p : null);
  else $('place').textContent = near.n;
  if (ROPE && !G.busy && !G.skier.taken && !G.skier.fall && !G.skier.lost && Math.hypot(ROPE.x - G.skier.p.x, ROPE.z - G.skier.p.z) < 260) {
    const a = progress(G.skier.p.x, G.skier.p.z),
      f = place(ROPE.rope.to);
    if (a.d > ROPE.d - 12 && a.d < f.d - 15 && a.off < 70) {
      G.seen.add(ROPE.k);
      return abseil(ROPE);
    }
  } // anywhere on the bare rock, however he came to it
  for (const q of PLACES)
    if (!G.seen.has(q.k) && Math.hypot(q.x - G.skier.p.x, q.z - G.skier.p.z) < (q.minor ? 70 : 110) && !q.rope) {
      G.seen.add(q.k);
      if (q.night && !G.morning) return night(q);
      if (q !== END) arrive(q);
      if (q.rumble) snd.rumble();
    }
  if (G.show && off > 190 && !G.offSaid && !T.way) {
    G.offSaid = true;
    note('You are off the known lines', 'Stop with Space and press M for the map, or F to send the drone.');
  }
  if (off < 90) G.offSaid = false;
  $('line').textContent = !G.show || G.arr || T.way ? '' : off < 60 ? '' : Math.round(off / 10) * 10 + ' m from a known line';
}
