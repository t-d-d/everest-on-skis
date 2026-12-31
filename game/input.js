// Keys, fingers and mouse. What they do is up to the rest of the game: main.js fills in act.
import { G, drone } from './state.js';
import { cv } from './render.js';
import { $ } from './dom.js';
import { clamp } from './math.js';
import { toast } from './hud.js';
import { FEEL } from './feel.js';

export const act = {}; // { nextCam, nthCam, hurry, hop, skis, flying, scout, map, pause, recover, skip, back, zoomBy, mapZoom, mapSlide }
export const K = {};
export const inp = { steer: 0, go: false, back: 0, fore: 0, stop: false, throw: 0, flick: null, hold: false }; // throw: how much of his weight he has thrown over since the last step, to his right (1 is all of it) or left. flick, hold: a trick, see tricks.js
export const look = { x: 0, y: 0, t: 9 }; // how far the player has turned the view, and how long ago
let drag = null,
  stick = null;
export const dragging = () => !!drag;
// A thumb put down and held still where it landed stops him. Once it has moved it only steers, until it is lifted
// How far over the thumb is steers. How quickly it goes over throws his weight: slowly none, for the snow under his skis takes up what little there is, and from there the quicker, the more. So there is no line to cross between the two.
// ALL: this much of the way from one side to the other counts as all of it, 2 being the whole of it
const ALL = 1.5;
const throwStep = t => {
  const l = stick.way,
    x = stick.dx,
    none = Math.min(0.9, FEEL.quick / FEEL.slow); // what goes over in that time at the slow pace, as a part of ALL
  l.push([t, x]);
  while (l[1] && l[1][0] < t - FEEL.quick * 1000) l.shift(); // the first is where it was when that time began
  let far = 0;
  for (const q of l) if (Math.abs(x - q[1]) > Math.abs(far)) far = x - q[1];
  const way = Math.sign(far),
    now = clamp((Math.abs(far) / ALL - none) / (1 - none), 0, 1) * way;
  // a throw grows as the thumb goes, and each bit of it counts once
  if (!now || now * stick.gave < 0) stick.gave = 0;
  if (Math.abs(now) <= Math.abs(stick.gave)) return;
  inp.throw += now - stick.gave;
  stick.gave = now;
};
const SLACK = 0.07; // of its whole way to the side, before it steers
const STILL = { after: 0.25, within: 0.22 }; // seconds, and how far of its whole way it may tremble
// One button hops and does the tricks, so that what steers only ever steers: a tap hops, and in the air a quick move of the thumb from there does one, any way.
// On a keyboard, an arrow pressed while B is down. Kept there, he goes on turning
const WAYS = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] },
  FAR = 26, // pixels, within
  QUICK = 170, // ms
  flicked = { keys: new Set(), from: null, x: 0, y: 0 },
  trail = []; // where that thumb has just been
let thumb = null; // the one on Hop
const flickStep = e => {
  trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
  while (trail[0].t < e.timeStamp - QUICK) trail.shift();
  if (!act.flying()) return void trail.splice(0, trail.length - 1); // on the snow none of it counts
  // from the place in that time which was furthest from here
  let a = null,
    far = FAR;
  for (const q of trail) {
    const l = Math.hypot(e.clientX - q.x, e.clientY - q.y);
    if (l > far) [a, far] = [q, l];
  }
  if (!a) return;
  const x = (e.clientX - a.x) / far,
    y = (e.clientY - a.y) / far,
    o = flicked.from;
  trail.length = 0;
  trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
  if (o && x * flicked.x + y * flicked.y > 0.7) return; // the same flick, still going
  if (o && Math.hypot(e.clientX - o.x, e.clientY - o.y) < FAR) return void (flicked.from = null); // the thumb coming back to where it was
  inp.flick = { x, y };
  Object.assign(flicked, { from: a, x, y });
};
let tuck = 0; // seconds for which he goes on as he took off, after a trick, whatever the thumb is doing
// for what he does only standing still. Escape, and back twice on a phone, pause at any time: somebody may be at the door
const still = () => document.body.hasAttribute('data-still') || void toast('Stop first');
addEventListener('keydown', e => {
  if (e.target.closest?.('input')) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
    if (G.state === 'play' || G.state === 'scout') e.preventDefault();
  }
  if (e.repeat) return;
  K[k] = 1;
  act.skip();
  if (G.state === 'play') {
    if (WAYS[k] && K.b && act.flying()) {
      inp.flick = { x: WAYS[k][0], y: WAYS[k][1] };
      flicked.keys.add(k);
    }
    if (e.shiftKey && WAYS[k]?.[0]) inp.throw += WAYS[k][0];
    if (k === 'b') act.hop();
    if (k === 'x') act.skis();
    if (k === 'c') act.nextCam();
    if (k >= '1' && k <= '4') act.nthCam(+k - 1);
    if (k === ' ' || k === 'enter') act.hurry();
    if (k === 'f') act.scout();
    if (k === 'm') still() && act.map(true);
    if (k === 'backspace') act.recover();
    if (k === 'h') document.body.classList.toggle('clean');
    if (k === 'escape' || (k === 'p' && still())) act.pause(true);
  } else if (G.state === 'scout') act.back();
  else if (G.state === 'map') {
    if (k === '+' || k === '=') act.zoomBy(-0.55);
    if (k === '-') act.zoomBy(0.55);
    if (k === 'm' || k === 'escape') act.map(false);
  } else if (G.state === 'pause') {
    if (k === 'escape' || k === 'p') act.pause(false);
  }
});
addEventListener('keyup', e => (K[e.key.toLowerCase()] = 0));
addEventListener('blur', () => {
  for (const k in K) K[k] = 0;
});
// two fingers on the map: spread to zoom, move together to slide the map
const pts = new Map(),
  big = () => G.state === 'map' || G.state === 'done' || G.state === 'menu',
  two = () => {
    const [a, b] = [...pts.values()];
    return [Math.hypot(a.x - b.x, a.y - b.y) || 1, (a.x + b.x) / 2, (a.y + b.y) / 2];
  };
let pinch = null;
for (const n of ['pointerup', 'pointercancel'])
  addEventListener(n, e => {
    if (big()) pinchStep();
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
  });
cv.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
});
export const pinchStep = () => {
  if (!pinch || pts.size !== 2) return;
  const q = two();
  if (Math.abs(pinch[0] / q[0] - 1) > 0.004) act.mapZoom(pinch[0] / q[0], q[1], q[2]);
  else q[0] = pinch[0];
  act.mapSlide(q[1] - pinch[1], q[2] - pinch[2]);
  pinch = q;
}; // once a frame, when both fingers have reported
addEventListener('pointerup', () => {
  act.skip();
  if (G.state === 'scout') act.back();
});
// a tap on the picture, begun once he is down, skips the rest of a fall. A finger that was already there, or that stays, does not
{
  let tap = null;
  addEventListener(
    'pointerdown',
    e => (tap = e.target === cv ? { x: e.clientX, y: e.clientY, t: e.timeStamp, ok: act.canHurry() } : null),
    true,
  );
  addEventListener('pointerup', e => {
    if (tap?.ok && e.timeStamp - tap.t < 400 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 16) act.hurry();
    tap = null;
  });
}
const press = e => {
  if (e.pointerType !== 'mouse' && big()) {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size > 1) {
      drag = null;
      pinch = pts.size === 2 ? two() : null;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
      return;
    }
  }
  if (e.pointerType !== 'mouse' && G.state === 'play' && !stick && !drag) {
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp, still: 0, way: [[e.timeStamp, 0]], gave: 0 };
    $('stick').style.cssText = `left:${e.clientX}px;top:${e.clientY}px;display:block`;
  } else {
    drag ??= { at: new Map() };
    if (stick && e.timeStamp - stick.t < 250 && Math.hypot(stick.dx, stick.dy) < 0.3) {
      drag.at.set(stick.id, [stick.x + stick.dx * 55, stick.y + stick.dy * 55]);
      noStick();
    }
    /* two fingers together look around; one that joins later looks while the first still steers */ drag.at.set(e.pointerId, [
      e.clientX,
      e.clientY,
    ]);
    drag.t ??= e.timeStamp;
    drag.most = Math.max(drag.most || 0, drag.at.size);
  }
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
};
cv.addEventListener('pointerdown', press);
// Hop: it hops as it is pressed, and then follows the thumb a little way
{
  const hop = $('bhop'),
    put = e => (thumb = Object.assign(thumb, { x: e.clientX, y: e.clientY }));
  hop.addEventListener('pointerdown', e => {
    act.hop();
    thumb = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
    put(e);
    flicked.from = null;
    trail.length = 0;
    trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    try {
      hop.setPointerCapture(e.pointerId);
    } catch {}
  });
  hop.addEventListener('pointermove', e => {
    if (thumb?.id !== e.pointerId) return;
    flickStep(e);
    put(e);
    const x = e.clientX - thumb.x0,
      y = e.clientY - thumb.y0,
      k = Math.min(1, 22 / (Math.hypot(x, y) || 1));
    hop.style.transform = `translate(${x * k}px,${y * k}px)`;
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'])
    hop.addEventListener(n, e => {
      if (thumb?.id !== e.pointerId) return;
      thumb = flicked.from = null;
      hop.style.transform = '';
    });
}
// the buttons are where a thumb may come down to steer. A tap there presses the button, a drag from there skis.
// A browser sends no click for a second finger, so while he plays, taps are told apart here: they work with the other thumb down, and if they slide a little
{
  const TAP = { slide: 12, quick: 300, far: 30 }, // pixels, ms, and pixels for a quick one
    at = new Map();
  let ours = false; // this touch is dealt with here, and the browser's own click is not wanted
  $('btns').addEventListener('pointerdown', e => {
    ours = e.pointerType === 'touch' && G.state === 'play';
    const b = e.target.closest('button');
    if (ours && b) at.set(e.pointerId, { b, x: e.clientX, y: e.clientY, t: e.timeStamp, slid: false });
  });
  $('btns').addEventListener('pointermove', e => {
    const a = at.get(e.pointerId);
    if (!a || a.slid || Math.hypot(e.clientX - a.x, e.clientY - a.y) < TAP.slide) return;
    a.slid = true;
    press({ pointerType: e.pointerType, pointerId: e.pointerId, clientX: a.x, clientY: a.y, timeStamp: e.timeStamp });
  });
  addEventListener(
    'pointerup',
    e => {
      const a = at.get(e.pointerId);
      at.delete(e.pointerId);
      if (a && (!a.slid || (e.timeStamp - a.t < TAP.quick && Math.hypot(e.clientX - a.x, e.clientY - a.y) < TAP.far))) a.b.click();
    },
    true,
  );
  addEventListener('pointercancel', e => at.delete(e.pointerId), true);
  $('btns').addEventListener(
    'touchend',
    e => {
      if (ours && e.cancelable) e.preventDefault();
    },
    { passive: false },
  );
}

cv.addEventListener('pointermove', e => {
  if (stick?.id === e.pointerId) {
    stick.dx = clamp((e.clientX - stick.x) / 55, -1, 1);
    stick.dy = clamp((e.clientY - stick.y) / 55, -1, 1);
    throwStep(e.timeStamp);
    if (Math.hypot(stick.dx, stick.dy) > STILL.within) stick.still = -1; // it steers from now on
    $('nub').style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)`;
  } else if (drag?.at.has(e.pointerId)) {
    const a = drag.at.get(e.pointerId),
      k = 1 / drag.at.size,
      dx = (e.clientX - a[0]) * k,
      dy = (e.clientY - a[1]) * k,
      fly = G.cam === 2 && G.state === 'play' && !G.home,
      gap = () => {
        const [p, q] = [...drag.at.values()];
        return Math.hypot(p[0] - q[0], p[1] - q[1]) + 20;
      },
      was = drag.at.size === 2 ? gap() : 0;
    a[0] = e.clientX;
    a[1] = e.clientY;
    drag.way = (drag.way || 0) + Math.hypot(dx, dy);
    if (fly) {
      drone.turn(dx * 0.006, dy * 0.0035);
      if (was) drone.zoom(was / gap());
    } else {
      look.x += dx * 0.0045;
      look.y = clamp(look.y + dy * 0.0035, -1.1, 1.1);
      look.t = 0;
    }
  }
});
const noStick = () => {
    stick = null;
    $('stick').style.display = 'none';
    $('nub').style.transform = '';
  },
  up = e => {
    if (stick?.id === e.pointerId) noStick();
    if (drag?.at.delete(e.pointerId) && !drag.at.size) {
      if (e.type === 'pointerup' && drag.most === 2 && e.timeStamp - drag.t < 320 && !(drag.way > 14)) {
        if (e.timeStamp - tapT < 600) droneHome();
        tapT = e.timeStamp;
      }
      drag = null;
    }
  };
let tapT = -1e4;
const droneHome = () => {
  if (G.cam === 2 && G.state === 'play' && !G.home) {
    drone.home();
    toast('Drone back to its own shots');
  }
};
cv.addEventListener('dblclick', droneHome); // two fingers tapped twice, or a double click
// left is always his own left, whichever side the camera is on
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
// A page cannot turn off the phone's back swipe, so a spare history entry soaks it up. While playing: once is ignored, twice quickly pauses. From the pause or menu screen, back leaves as usual.
let backT = -1e9;
export const guard = () => {
  try {
    if (!history.state?.ski) history.pushState({ ski: 1 }, '');
  } catch {}
};
for (const t of ['pointerup', 'keydown'])
  addEventListener(
    t,
    () => {
      if (['play', 'map', 'scout'].includes(G.state)) guard();
    },
    true,
  );
addEventListener('popstate', () => {
  if (history.state?.ski) return;
  const twice = performance.now() - backT < 2000;
  backT = performance.now();
  if (G.state === 'intro') {
    act.skip();
    guard();
  } else if (G.state === 'map') {
    act.map(false);
    guard();
  } else if (G.state === 'scout') {
    act.back();
    guard();
  } else if (G.state === 'play') {
    if (twice) {
      act.pause(true);
      toast('Back again to leave');
    } else {
      guard();
      toast('Swipe back again to pause');
    }
  } else if (G.state === 'pause') toast('Back again to leave');
  else history.back();
});
cv.addEventListener(
  'touchstart',
  e => {
    const x = e.changedTouches[0].clientX;
    if (e.cancelable && (x < 32 || x > innerWidth - 32)) e.preventDefault();
  },
  { passive: false },
); // iPhone Safari: no swipe from the screen edge
cv.addEventListener(
  'wheel',
  e => {
    if (big()) act.mapZoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY);
    else if (G.cam === 2) drone.zoom(Math.exp(e.deltaY * 0.001));
    else G.zoom = clamp((G.zoom || 1) * Math.exp(e.deltaY * 0.001), 0.6, 1.9);
    e.preventDefault();
  },
  { passive: false },
);
// a key that did the trick does not steer or brake as well, in the air or after it, until it is pressed again
const rest = () => {
  for (const k of flicked.keys) K[k] = 0;
  flicked.keys.clear();
  flicked.from = null;
};
let tricking = false;
export function readInput(dt = 0) {
  const o = flicked.from,
    on = !!G.skier?.trick.on;
  if (!on && !tricking && !inp.flick && !act.flying?.()) {
    flicked.from = null;
    flicked.keys.clear();
  }
  inp.hold = [...flicked.keys].some(k => K[k]) || !!(o && thumb && (thumb.x - o.x) * flicked.x + (thumb.y - o.y) * flicked.y > FAR * 0.7);
  if (tricking && !on) {
    rest();
    if (tuck) tuck = 1.2;
  } else if (on && !tricking) tuck = inp.go ? 9 : 0;
  tricking = on;
  if (on || inp.flick) {
    inp.steer = inp.back = 0;
    inp.fore = tuck ? 1 : 0;
    inp.go = !!tuck || (inp.go && !on);
    inp.stop = false;
    return;
  }
  tuck = G.skier?.held || G.skier?.fall ? 0 : Math.max(0, tuck - dt);
  let s = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0),
    u = K.arrowup || K.w,
    b = K.arrowdown || K.s ? 1 : 0;
  if (stick?.still >= 0) stick.still += dt;
  const stop = stick?.still > STILL.after;
  $('stick').classList.toggle('stop', stop && !G.skier?.held);
  if (stick && !stop) {
    if (Math.abs(stick.dx) > SLACK) s = (Math.sign(stick.dx) * (Math.abs(stick.dx) - SLACK)) / (1 - SLACK); // from nothing, with no jump
    if (stick.dy < -0.45) u = 1;
    b = clamp((stick.dy - 0.25) / 0.75, 0, 1);
  }
  const soon = k => 1 - (1 - k) ** ((dt || 1 / 60) * 60); // as quick on a slow phone as on a fast one
  inp.steer += (s - inp.steer) * soon(0.16);
  if (Math.abs(inp.steer) < 0.01) inp.steer = 0;
  if (b || inp.stop) tuck = 0;
  const y = u || b || !stick || stop ? (u ? 1 : 0) - b : 0,
    fore = stick && !stop ? -stick.dy : y; // 1 all the way forward, -1 right back, and nothing in between is a step
  inp.fore += ((tuck > 0 ? 1 : fore) - inp.fore) * soon(0.16);
  inp.go = !!u || tuck > 0;
  inp.back += (b - inp.back) * soon(b > inp.back ? 0.1 : 0.25);
  if (inp.back < 0.02) inp.back = 0;
  inp.stop = !!K[' '] || stop;
}
