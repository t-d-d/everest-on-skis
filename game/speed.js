// How finely it is drawn.
import { G } from './state.js';
import { clamp, lerp } from './math.js';
import { resize } from './picture.js';
import { drew } from './howfast.js';
import { watch } from './rundata.js';

let fps = 16;
// How finely it is drawn follows how fast this device can draw it. Too slow: go straight to about the right size, while the opening shot is still running.
// A little too slow: a little smaller, a step at a time, but for that alone never under three quarters. Smooth movement matters more than the last bit of sharpness, and below that it shows.
// Smooth for a while: try one step finer again, so a busy moment does not leave it soft for good. If that step was too much, wait three times as long before the next try.
// A fast phone goes on past full size, towards one point for each dot of its screen. That is a luxury, so there the rule is strict: late frames put it straight back, and it is a good while before the next try.
export const Q = { n: 0, late: 0, calm: 0, more: 3, t: 0, good: 0, wait: 10, up: 99, lod: G.lod, steps: G.steps };
const SMOOTH = 20, // ms a picture: 50 a second. Slower than this it gives up some size
  LEAST = 0.75; // but no more than this for it
export const clock = raw => {
  fps += (Math.min(120, raw) - fps) * 0.04;
  drew(raw);
  watch();
};
export function tune(dt) {
  if (!['play', 'intro', 'fly'].includes(G.state)) return;
  if (Q.run !== G.stats) {
    // a new run: it may go better, or the phone has cooled down
    Q.run = G.stats;
    Q.wait = 10;
  }
  if (finer(dt)) return;
  Q.up += dt;
  Q.good = fps < 19 ? Q.good + dt : 0;
  if ((Q.t += dt) < 2) return;
  Q.t = 0;
  let k = 0;
  if (fps > 27 && G.scale > 0.46) {
    k = clamp(Math.sqrt(21 / fps), 0.6, 0.9);
    if (Q.up < 12) Q.wait *= 3;
    Q.up = 99;
  } else if (fps > SMOOTH && G.scale > LEAST) {
    k = Math.max(0.9, LEAST / G.scale);
    if (Q.up < 12) Q.wait *= 3;
    Q.up = 99;
  } else if (Q.good > Q.wait && G.scale < 1) {
    k = G.scale < LEAST ? 1.25 : 1.12;
    Q.up = 0;
  }
  if (!k) return;
  G.scale = clamp(G.scale * k, 0.45, 1);
  Q.n = Q.late = Q.calm = 0;
  const e = clamp((1 - G.scale) / 0.33, 0, 1);
  G.steps = Math.round(lerp(Q.steps, 12, e));
  G.lod = lerp(Q.lod, 1.7, e);
  Q.good = 0;
  fps = 18;
  resize();
}
function finer(dt) {
  // true while it is past full size, or has just gone there
  if (G.scale < 1 || G.most < 1.05) return false;
  const past = G.scale > 1;
  if (++Q.n <= 15) return past;
  /* changing size is itself a late frame or two */ const late = dt > 0.021;
  Q.late += late;
  Q.calm += dt;
  if (past && Q.late >= 6 && Q.late > (Q.n - 15) * 0.05) {
    G.scale = Math.max(1, G.scale / 1.2);
    if (G.scale < 1.05) G.scale = 1;
    Q.more = Math.max(45, Q.more * 3);
    Q.n = Q.late = Q.calm = Q.t = Q.good = 0;
    fps = 18;
    resize();
    return true;
  }
  if (Q.calm > Q.more) {
    const ok = Q.late < (Q.n - 15) * 0.02;
    Q.n = 15;
    Q.late = Q.calm = 0;
    if (ok && G.scale < G.most) {
      G.scale *= 1.2;
      if (G.scale > G.most * 0.92) G.scale = G.most;
      Q.n = 0;
      resize();
      return true;
    }
  }
  return past;
}
