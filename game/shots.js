// Two flights of the drone: ahead down the line to see what is coming, and the opening shot at each start.
import { G } from './state.js';
import { toast, hud, note, fade } from './hud.js';
import { progress, T, along, height } from './core.js';
import { ss, lerp } from './math.js';
import { V3, cam, setFov } from './render.js';
import { ct, cp, snap } from './cameras.js';
import { END, nameOf } from './places.js';
import { MOUNTAIN } from './day.js';
import { radio } from './voice.js';
import { $ } from './dom.js';

// Ahead: the whole way down from where he stands, slowly at first, as that is what comes next, and then faster. A tap or a key brings you back
const SC = { d0: 0, t: 0, all: 0, L: 0, end: 0, over: false };
const RUN = { up: 0.35, down: 0.12 }; // over which part of the time it gathers speed, and slows down again
export function scout() {
  if (!G.talk && !G.show) return toast('No drone. You are finding your own way');
  if (!G.skier.held && G.skier.speed > 0.8) return toast('Stop first, then send the drone');
  G.state = 'scout';
  const d0 = progress(G.skier.p.x, G.skier.p.z).d,
    end = Math.min(END.d, T.line.len),
    L = Math.max(20, end - d0 - 110); // it comes to rest a little short, with the end in view
  radio.stop();
  Object.assign(SC, { t: 0, d0, L, end, all: Math.min(70, Math.max(6, 9 * (L / 620) ** 0.62)), over: false });
  ct.copy(G.skier.p);
  hud();
  note(`Down to ${nameOf(END)}`, matchMedia('(pointer:coarse)').matches ? 'Tap to come back' : 'Press any key to come back', 4000);
}
export function scoutEnd() {
  if (G.state !== 'scout' || SC.over || SC.t < 0.4) return;
  SC.over = true;
  fade(0, 160).then(() => {
    if (G.state === 'scout') G.state = 'play';
    snap();
    note();
    hud();
    fade(1, 250);
  });
}
export function scoutCam(dt) {
  SC.t += dt;
  const u = Math.min(1, SC.t / SC.all),
    { up, down } = RUN,
    v = 1 / (1 - (up + down) / 2),
    gone = u < up ? (v * u * u) / 2 / up : u < 1 - down ? v * (u - up / 2) : 1 - (v * (1 - u) ** 2) / 2 / down,
    fast = ((v * SC.L) / SC.all) * Math.min(1, u / up, (1 - u) / down), // m/s
    at = SC.d0 + gone * SC.L,
    // along his line, with its corners cut the more the faster it goes
    on = d => {
      const w = new V3();
      for (let i = -2; i < 3; i++) {
        const a = along(Math.min(SC.end, Math.max(SC.d0, d + i * (6 + fast * 0.3))));
        w.x += a[0] / 5;
        w.z += a[1] / 5;
      }
      return w;
    },
    w = on(at),
    t = on(at + 75 + fast * 0.9);
  // clear of what lies ahead, and higher when it is fast
  let ground = height(w.x, w.z, 8);
  for (let i = 1; i < 5; i++) {
    const a = w.clone().lerp(t, i / 5);
    ground = Math.max(ground, height(a.x, a.z, 8));
  }
  w.y = ground + 26 + fast * 0.3;
  t.y = height(t.x, t.z, 8) + 2;
  cp.lerp(w, 1 - Math.exp(-dt * 2.4));
  ct.lerp(t, 1 - Math.exp(-dt * 2.6));
  cp.y = Math.max(cp.y, height(cp.x, cp.z, 8) + 9);
  cam.position.copy(cp);
  cam.up.set(0, 1, 0);
  cam.lookAt(ct);
  setFov(58, 0.25);
  if (SC.t > SC.all + 2.5) scoutEnd();
}

// The opening shot at each start: a drone sweeps round him and swoops in to where your camera sits, so you take over without a cut.
export const SHOT = 8.5;
export let shot = null;
const SOME_SHOT = { turn: 140, far: 1200, up: 12, look: [MOUNTAIN.top.x, MOUNTAIN.top.alt, MOUNTAIN.top.z] }; // for a place that has none of its own
export function shotStart(p, to) {
  // the end of the shot is wherever the chosen camera would stand
  const c = G.skier.p.clone();
  c.y += 1;
  const o = cp.clone().sub(c),
    D = o.length(),
    q = p.shot ?? SOME_SHOT,
    a = Math.atan2(o.x, -o.z);
  shot = {
    t: 0,
    c,
    end: cp.clone(),
    at: G.cam === 2 ? cam.getWorldDirection(new V3()).multiplyScalar(cp.distanceTo(ct)).add(cp) : ct.clone(),
    fov: cam.fov,
    D,
    el: Math.asin(o.y / D),
    a,
    q,
    L: new V3(...q.look),
    lift: 0,
  };
  G.state = 'intro';
  $('tn').textContent = p.n;
  $('th').textContent = p.alt.toLocaleString('en-GB') + ' m' + (to ? ', down to ' + to : '');
  hud();
  shotCam(0);
  shot.lift = shot.need;
  shotCam(0);
  return new Promise(r => (shot.done = r));
}
export function shotCam(dt) {
  const s = shot,
    u = Math.min(1, (s.t += dt) / SHOT),
    E = 0.5 * u * (1 - u) * (1 - u) + u * u * (3 - 2 * u),
    D = Math.exp(lerp(Math.log(s.q.far), Math.log(s.D), E)),
    el = lerp(s.q.up / 57.3, s.el, E),
    a = s.a + (s.q.turn / 57.3) * (1 - E);
  const p = new V3(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)).multiplyScalar(D).add(s.c);
  s.need = 0; // keep clear of the mountain, looking a little ahead so it rises early and gently
  for (let i = 0; i < 6; i++) {
    const A = a - (s.q.turn / 57.3) * i * 0.03 * (1 - E),
      g = height(s.c.x + Math.sin(A) * Math.cos(el) * D, s.c.z - Math.cos(A) * Math.cos(el) * D, 8);
    s.need = Math.max(s.need, g + Math.min(60, D * 0.1) - p.y);
  }
  s.lift += (s.need - s.lift) * (1 - Math.exp(-dt * 2.5));
  p.y += s.lift * (1 - ss(0.9, 1, u));
  p.y = Math.max(p.y, height(p.x, p.z, 4) + Math.min(6, 0.9 + D * 0.03));
  const w = ss(0.12, 0.66, u),
    d0 = s.L.clone().sub(p).normalize(),
    d1 = s.at.clone().sub(p).normalize();
  cam.position.copy(p);
  cam.up.set(0, 1, 0);
  cam.lookAt(d0.lerp(d1, w).normalize().add(p));
  setFov(s.fov && lerp(46, s.fov / (innerWidth < innerHeight ? 1.25 : 1), ss(0.4, 1, u)), 0.25);
  if (u >= 1) s.done?.();
}
export const shotEnd = () => (shot = null);
// a tap, or a key
export function shotSkip() {
  if (G.state === 'intro' && shot && !shot.skip) {
    shot.skip = true;
    fade(0, 160).then(() => shot.done());
  }
}
