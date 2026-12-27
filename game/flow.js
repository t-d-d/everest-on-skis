// From one screen to the next: setting off, falling, the night, the rope, the map, the pause, the end.
import { railwayReset } from './railway.js';
import { MOUNTAIN, DAY } from './day.js';
import { signOff } from './signs.js';
import { surpriseEnd } from './surprise.js';
import { along, T, hudAlt } from './core.js';
import { G, tilt, drone } from './state.js';
import { guard, look } from './input.js';
import { PLACES, MORNING, START, place, stageEnd, nextStage, nameOf, GRADES, END, ENDS, ROPE, measurePlaces } from './places.js';
import { take } from './pistes.js';
import { tiltAsk } from './phone.js';
import { snd, radio, arrive } from './voice.js';
import { fade, hud, note, toast } from './hud.js';
import { trackBack, TR } from './track.js';
import { tread, arrived } from './trodden.js';
import { snap, shotAt, shotList, camera } from './cameras.js';
import { sunStep } from './light.js';
import { settle } from './tiles.js';
import { shotStart, shot, shotEnd } from './shots.js';
import { $ } from './dom.js';
import { mapHome, VIEW } from './overview.js';
import { mine } from './maplines.js';
import { V3 } from './render.js';

const { top } = MOUNTAIN;
// on the line, d metres down it, facing the way it goes
function standAt(d, to, foot) {
  const a = along(d),
    b = along(to);
  G.skier.place(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])), foot);
}
// what goes with his way, once that has changed (pistes.js)
export function newWay() {
  measurePlaces();
  shotList();
}
// set off from the place called k
export async function begin(k) {
  if (G.busy) return;
  G.busy = true;
  guard();
  const p = place(k);
  tiltAsk();
  homeOff();
  snd.on ? snd.again() : snd.start();
  await Promise.all([fade(0), Promise.race([snd.c.resume().catch(() => {}), new Promise(r => setTimeout(r, 800))])]);
  G.from = p;
  if (p.way) {
    take(p.way);
    newWay();
  }
  G.to = stageEnd(p);
  G.morning = k in MORNING;
  G.maxD = p.d;
  G.hours = START[k];
  trackBack({ seg: 0, path: 0 });
  T.corn?.reset();
  const first = p === PLACES[0];
  standAt(p.d + (first ? 0.2 : 0), p.d + 14, p.foot);
  tread();
  if (!first && p.k !== ROPE?.rope.to) arrived(p.d);
  G.crew.reset(G.morning, p);
  railwayReset(p.d, G.to.d);
  G.path = [];
  G.stats = { t0: 0, max: 0, falls: 0, off: 0, dist: 0, top: G.skier.p.y };
  G.skier.trick.reset();
  surpriseEnd();
  $('score').textContent = '';
  G.seen = new Set(PLACES.filter(q => q.d < p.d + (p.way ? 120 : -5)).map(q => q.k));
  G.focus = G.skier.p;
  G.state = 'play';
  G.bankT = 0;
  G.top = first ? 1 : 0;
  G.bank = G.top * DAY.weather.ridge;
  TR.last = null;
  look.x = look.y = 0;
  tilt.zero();
  G.zoom = 1;
  snap();
  drone.plan(0, shotAt(), 0, true);
  camera(0.016);
  hud();
  sunStep(true);
  settle(60);
  if (G.shots ?? (!G.manual && !matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const s = shotStart(p, nameOf(G.to));
    settle(60);
    fade(1, 1200);
    await s;
    tilt.zero();
    G.state = 'play';
    if (!shot.skip) G.fade = 1;
    else {
      snap();
      settle(20);
    }
    shotEnd();
    hud();
  }
  G.busy = false;
  G.keysT = 16;
  radio.reset();
  signOff();
  radio.on = G.talk;
  await fade(1, 1400);
  G.seen.add(k);
  if (G.state === 'play') arrive({ ...p, n: p.asStart ?? p.n, to: nameOf(G.to) });
}
export function recover() {
  if (G.state !== 'play' || G.home) return;
  G.stats.falls += G.skier.lost ? 1 : 0;
  trackBack(G.skier.recover());
  tread();
  snap();
}
// He falls a lot, so a tap skips the rest of it, once there has been time to see what happened
let rush = null, // set while he is being put back: call it and the waiting is over
  hurried = false;
const wait = ms =>
  new Promise(r => {
    const t = setTimeout(r, hurried ? 0 : ms);
    rush = () => {
      hurried = true;
      clearTimeout(t);
      r();
    };
  });
export const canHurry = () => G.state === 'play' && !G.home && (G.busy ? !!rush : G.skier.fall > 0 && G.downT > 0.8);
export async function hurry() {
  if (!canHurry()) return;
  const s = G.skier;
  localStorage.setItem(SKIPS, 9); // he knows now
  if (G.busy) return rush();
  hurried = true;
  if (s.rag) {
    s.lost = s.why;
    return;
  }
  // a small one, from which he gets up where he is: the rest of it goes by in the dark
  G.busy = true;
  await fade(0, 180);
  for (let t = 0; t < 14 && s.fall && !s.rag && !s.lost; t += 0.011) s.step(0.011, { steer: 0, go: false, back: 0, stop: true });
  if (s.rag) s.lost = s.why;
  s.fx.length = 0;
  G.busy = false;
  if (s.lost) return;
  hurried = false;
  tread();
  snap();
  await fade(1, 300);
}
// tell him so, the first few times
const SKIPS = 'skips';
let told = false;
export function hint() {
  const s = G.skier;
  if (!s.fall) told = false;
  else if (!told && s.rag && G.downT > 1.1) {
    told = true;
    const n = +(localStorage.getItem(SKIPS) || 0);
    if (n > 3) return;
    localStorage.setItem(SKIPS, n + 1);
    toast(document.body.classList.contains('touch') ? 'Tap to skip' : 'Click to skip');
  }
}
export async function lost() {
  if (G.busy) return;
  G.busy = true;
  radio.stop();
  const w = G.skier.rag ? '' : G.skier.lost;
  await wait(650);
  await fade(0, hurried ? 220 : 500);
  if (w) {
    $('card').textContent = w + '. Back to your last safe stop.';
    $('card').classList.add('on');
  }
  G.stats.falls++;
  trackBack(G.skier.recover());
  tread();
  snap();
  await wait(w ? 1500 : 500);
  rush = null;
  $('card').classList.remove('on');
  await fade(1, hurried ? 350 : 700);
  hurried = false;
  G.busy = false;
}
// darkness catches him at this place, and he goes on in the morning
export async function night(p) {
  G.busy = true;
  radio.stop();
  await fade(0, 1600);
  $('card').textContent = p.night.text;
  $('card').classList.add('on');
  G.morning = true;
  G.hours = MORNING[p.k];
  G.crew.reset(true, p);
  standAt(p.d + 25, p.d + 45);
  G.bank = 0;
  G.bankT = 0;
  TR.last = null;
  snap();
  camera(0.016);
  sunStep(true);
  settle(60);
  await new Promise(r => setTimeout(r, 4200));
  $('card').classList.remove('on');
  await fade(1, 2200);
  G.busy = false;
  arrive({ ...p, n: p.night.n });
}
// rock that cannot be skied: skis off, down the rope, and on from the foot of it
export async function abseil(q) {
  G.busy = true;
  radio.stop();
  radio.place(q);
  await fade(0, 900);
  $('card').textContent = q.rope.text;
  $('card').classList.add('on');
  const p = place(q.rope.to);
  G.maxD = p.d;
  G.hours = DAY.times[p.k];
  standAt(p.d + 4, p.d + 18);
  tread();
  TR.last = null;
  snap();
  camera(0.016);
  sunStep(true);
  settle(60);
  await new Promise(r => setTimeout(r, 4600));
  $('card').classList.remove('on');
  await fade(1, 1600);
  G.busy = false;
  G.seen.add(p.k);
  arrive(p);
}
// the last metres: once he reaches the crowd he pulls up by himself, they applaud, and then come the figures
export function homeOff() {
  if (G.home) {
    G.cam = G.camWas;
    G.home = 0;
  }
  G.arr = G.there = 0;
}
export function finish() {
  mapHome();
  G.state = 'done';
  mine();
  const p = G.from,
    next = nextStage(p, G.to);
  $('end').textContent = ENDS.includes(G.to) ? (G.to.done ?? DAY.done) : G.to.n.split(',')[0];
  $('next').hidden = !next;
  $('again').classList.toggle('main', !next);
  if (next)
    $('next').innerHTML =
      `<b>${G.to === END ? 'All the way from the ' + next.n.toLowerCase() : 'On to ' + nameOf(stageEnd(next))}</b><span class="grade ${next.grade}">${GRADES[next.grade]}</span>`;
  const s = G.stats,
    m = Math.floor(s.t0 / 60),
    f = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  $('stats').innerHTML =
    f('Descent', Math.round(hudAlt(s.top) - hudAlt(G.skier.p.y)).toLocaleString('en-GB') + ' m') +
    f('Skied', (s.dist / 1000).toFixed(1) + ' km') +
    f('Time on skis', m + ' min ' + Math.round(s.t0 % 60) + ' s') +
    f('Top speed', Math.round(s.max * 3.6) + ' km/h') +
    f('Rescues', s.falls) +
    (G.skier.trick.total
      ? f('Tricks', G.skier.trick.total.toLocaleString('en-GB') + (G.skier.trick.best > 1 ? `, best run ×${G.skier.trick.best}` : ''))
      : '') +
    f(p.way ? 'Furthest from a piste' : 'Furthest from his line', Math.round(s.off) + ' m');
  hud();
}
export function map(on) {
  if (on) {
    mine();
    mapHome();
    G.state = 'map';
    look.x = look.y = 0;
  } else {
    G.state = 'play';
    G.zoom = 1;
    look.x = look.y = 0;
    tilt.zero();
    snap();
  }
  hud();
}
export function pause(on) {
  radio.stop();
  tilt.zero();
  G.state = on ? 'pause' : 'play';
  on ? snd.pause(true) : snd.on && snd.again();
  hud();
} // going on makes a new way out for the sound, so a pause cures any silence
export function menu() {
  landed();
  sunStep(true);
}
// the start screen, from the opening flight: in the same light, so the shadows need not be drawn again. On a phone that is a stutter
export function landed() {
  radio.stop();
  G.state = 'menu';
  G.zoom = 1;
  G.hours = VIEW.hours;
  G.bank = 0;
  G.focus = new V3(top.x, top.alt + 1, top.z);
  snd.pause(false);
  look.x = look.y = 0;
  note();
  hud();
}
