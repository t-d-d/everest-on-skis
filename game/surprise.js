// Once in 500 jumps, by luck alone, something nobody expects: a huge fart, an umbrella, a giant eagle, or a snowboarder who cuts across his line.
// None of them can hurt him: where he would come down is looked at first, and if it is no good, the surprise is kept for the next jump that suits it
import * as THREE from 'three';
import { V3, cam } from './render.js';
import { MOUNTAIN } from './day.js';
import { G } from './state.js';
import { END } from './places.js';
import { floor, floorNormal, height, out, rockAt, along, progress, T } from './core.js';
import { clamp, ss, wrap } from './math.js';
import { U } from './light.js';
import { flakes, throwUp } from './snowfall.js';
import { snd } from './voice.js';
import { toast } from './hud.js';
import { join, box, rod, ball, ring, cap } from './figure.js';
import { others } from './between.js';
import { dice } from './chance.js';

export const ODDS = 500,
  KINDS = ['fart', 'umbrella', 'eagle', 'boarder'],
  SOON = 0.35; // seconds in the air, at the least, for one of them to reach him. After a shorter hop it waits for his next jump
const { gravity: GRAV, suit: SUIT, dust: DUST } = MOUNTAIN.world,
  UP = new V3(0, 1, 0),
  BLAST = 10.5 * Math.sqrt(GRAV / 9.81); // as high on every mountain
const luck = dice('surprise'), // whether, and which
  looks = dice('cloud'),
  sound = dice('sound');
let due = '', // it has come up, and waits for a jump that suits it
  start = null, // { kind, t }: in a moment, in this jump
  flying = false,
  bird, // the eagle: its parts, and what it is doing
  brolly,
  rider,
  cloud;

// ---- is it fair? -------------------------------------------------------------------------
// somewhere he can land and ski on from
// v: how he comes down, so that there is room ahead of him too
export function fine(x, z, v) {
  const l = v ? Math.hypot(v.x, v.z) || 1 : 1,
    reach = v ? 6 + l * 1.1 : 0;
  for (let a = -6; a <= 6; a += 1.5)
    for (let b = -6; b <= 6; b += 1.5) {
      height(x + a, z + b, 1);
      if (out.carve > 0.05) return false;
      if (Math.abs(a) < 4 && Math.abs(b) < 4 && rockAt(x + a, z + b) > 0.35) return false;
    }
  for (let d = 1; d < reach; d += 1.2)
    for (const w of [-1.5, 0, 1.5]) {
      height(x + (v.x * d - v.z * w) / l, z + (v.z * d + v.x * w) / l, 1);
      if (out.carve > 0.05) return false;
    }
  const y = floor(x, z);
  if (floorNormal(x, z, 3, y).y < Math.cos(44 / 57.3) || T.corn?.near(x, z)) return false;
  return !(G.skier.rocks?.near({ x, y, z }, 3) ?? []).some(b => Math.hypot(b.x - x, b.z - z) < b.r + 2.5);
}
// where he comes down if nothing else happens to him
function lands(v0, move) {
  const s = G.skier,
    o = { p: s.p.clone(), v: v0, yaw: s.yaw, air: s.air },
    dt = 0.04;
  for (let t = 0; t < 14; t += dt) {
    if (move) move(dt, o);
    else o.v.y -= GRAV * dt;
    o.p.addScaledVector(o.v, dt);
    if (o.p.y <= floor(o.p.x, o.p.z, o.p.y)) return fine(o.p.x, o.p.z, o.v);
  }
  return false;
}
// room before the end, and no place on the way that starts something of its own
const room = m => {
  const d = progress(G.skier.p.x, G.skier.p.z).d;
  return END.d - d > m && !G.PLACES.some(q => (q.night || q.rope) && !G.seen.has(q.k) && q.d > d - 130 && q.d < d + m);
};

// ---- the four of them -------------------------------------------------------------------
// He is carried over the ground: this far above it, whatever it does under him
const rise = (dt, o, high, more) => {
  const ahead = 0.6,
    y0 = floor(o.p.x, o.p.z, o.p.y),
    y1 = floor(o.p.x + o.v.x * ahead, o.p.z + o.v.z * ahead, o.p.y + 3),
    want = (y1 - y0) / ahead + more + (high - (o.p.y - y0)) * 1.3;
  o.v.y += (clamp(want, -9, 9) - o.v.y) * Math.min(1, dt * 5);
};
const turnTo = (o, yaw, k) => (o.yaw = wrap(o.yaw + wrap(yaw - o.yaw) * Math.min(1, k)));

function fart() {
  const s = G.skier,
    v = s.v.clone();
  v.y = Math.max(v.y, 0) + BLAST;
  if (!lands(v.clone())) return false;
  s.v.copy(v);
  s.taken = { kind: 'fart', t: 0, toots: [0.95, 1.3, 1.55] };
  s.shake = 1;
  s.liftV += 6;
  snd.odd('fart', 1.5);
  puff(34, 1);
  toast('MEGA FART!');
  return true;
}
function umbrella() {
  const s = G.skier,
    v = Math.hypot(s.v.x, s.v.z),
    a = v > 1 ? Math.atan2(s.v.x, -s.v.z) : Math.atan2(s.n.x, -s.n.z);
  // a gust takes him up, and then he sinks as he drifts along
  const drift = () => {
    let t = 0;
    return (dt, o) => {
      t += dt;
      const sp = Math.hypot(o.v.x, o.v.z),
        w = sp + (5.5 - sp) * Math.min(1, dt * 1.6),
        q = a + Math.sin(t * 1.1) * 0.35;
      o.v.x = Math.sin(q) * w;
      o.v.z = -Math.cos(q) * w;
      const up = 7 * ss(0, 1.7, t) - Math.max(0, t - 1.9) * 1.55;
      rise(dt, o, up, t < 1.9 ? 0 : -1.55);
      turnTo(o, q, dt * 2);
    };
  };
  if (!lands(s.v.clone(), drift())) return false;
  const move = drift();
  s.again = false;
  const ride = (s.taken = {
    kind: 'umbrella',
    t: 0,
    room: 2.5,
    hang: 0,
    move: (dt, o) => {
      move(dt, o);
      ride.hang = Math.sin(ride.t * 2.3) * 0.2 * ss(0, 1, ride.t);
    },
    // one hand up on the handle, the other out for balance
    hands: (h, sh, side, up) => {
      const k = ss(0, 0.2, ride.t);
      h.lerp(
        side > 0
          ? sh
              .clone()
              .addScaledVector(up, 0.5)
              .add(new V3(-0.12, 0, -0.1))
          : sh.clone().add(new V3(-0.42, 0.1 + 0.12 * Math.sin(ride.t * 5), -0.1)),
        k,
      );
    },
  });
  Object.assign(brolly, { on: true, t: 0, off: 0 });
  snd.odd('pop', 1.4);
  toast('An umbrella?!');
  return true;
}
function eagle() {
  const s = G.skier,
    here = progress(s.p.x, s.p.z);
  if (here.off > 160) return false;
  let to = null;
  for (const m of [170, 190, 150, 210, 130, 230]) {
    const [x, z] = along(here.d + m);
    if (fine(x, z) && floor(x, z) < s.p.y + 2) {
      to = { x, z };
      break;
    }
  }
  if (!to) return false;
  s.again = false;
  const ride = (s.taken = {
    kind: 'eagle',
    t: 0,
    room: 7.5,
    hang: 0,
    grab: Math.min(0.55, s.airLeft() * 0.6),
    move(dt, o) {
      const t = ride.t - ride.grab;
      if (t < 0) {
        o.v.y -= GRAV * dt;
        return;
      }
      const dx = to.x - o.p.x,
        dz = to.z - o.p.z,
        left = Math.hypot(dx, dz) || 1,
        a = Math.atan2(dx, -dz),
        sp = Math.hypot(o.v.x, o.v.z),
        w = sp + (Math.min(19, 6 + left * 0.3) - sp) * Math.min(1, dt * 1.5),
        b = sp > 1 ? Math.atan2(o.v.x, -o.v.z) : o.yaw,
        q = b + wrap(a - b) * Math.min(1, dt * (left < 40 ? 6 : 2.2));
      o.v.x = Math.sin(q) * w;
      o.v.z = -Math.cos(q) * w;
      rise(dt, o, Math.min(17, 2 + t * 7, 1.8 + left * 0.2), 0);
      turnTo(o, q, dt * 2.5);
      ride.hang = Math.sin(t * 2.6) * 0.22 - 0.12;
      if (left < 4 || t > 22) {
        // and lets go
        s.taken = { kind: 'dropped', t: 0 };
        o.v.y = Math.min(o.v.y, 0);
        bird.left = 0;
        s.liftV += 5;
        snd.odd('scream', 0.5, 0, 1.06);
      }
    },
    // both arms going
    hands: (h, sh, side) => {
      if (ride.t > ride.grab)
        h.lerp(
          sh.clone().add(new V3(side * 0.38, 0.12 + 0.24 * Math.sin(ride.t * 11 + side), -0.2 + 0.12 * Math.cos(ride.t * 9 + side * 2))),
          0.9,
        );
    },
  });
  Object.assign(bird, { on: true, t: 0, left: -1, beat: 0, side: s.lean > 0 ? -1 : 1 });
  bird.p.set(0, 0, 0);
  snd.odd('scream', 1.1);
  toast('GIANT EAGLE!');
  return true;
}
function boarder() {
  const s = G.skier;
  if (s.air || s.held || s.fall || s.climb || s.speed < 5 || s.slope < 6) return false;
  const d = Math.atan2(s.v.x, -s.v.z),
    side = luck() < 0.5 ? -1 : 1,
    ahead = s.speed * CROSS;
  for (let k = -1; k <= 4; k++) {
    const x = s.p.x + Math.sin(d) * (ahead + 8) + Math.cos(d) * side * k * -6,
      z = s.p.z - Math.cos(d) * (ahead + 8) + Math.sin(d) * side * k * -6;
    height(x, z, 1);
    if (out.carve > 0.05 || rockAt(x, z) > 0.5) return false;
  }
  Object.assign(rider, { on: true, t: 0, d, side, lean: 0, said: false, sky: false, fall: -3 });
  place(rider, 0.001);
  rider.p.y = floor(rider.p.x, rider.p.z);
  return true;
}
const DO = { fart, umbrella, eagle, boarder };
// for the tests: this one, at the next chance
export const bring = kind => {
  surpriseEnd();
  due = kind;
};
export const now = () => ({ due, eagle: bird.on, umbrella: brolly.on, boarder: rider.on ? rider : null, cloud: cloud.L.some(l => l > 0) });

// ---- when ------------------------------------------------------------------------------------
// each jump is one throw of the dice: his own hop, or half a second off the ground
export const throwDice = (r = luck) => (r() < 1 / ODDS ? KINDS[Math.floor(r() * KINDS.length)] : '');
// a new run: whatever was still in the air is gone
export function surpriseEnd() {
  start = null;
  flying = false;
  bird.on = brolly.on = rider.on = false;
  cloud.L.fill(0);
}
export function surpriseStep(dt) {
  if (!MOUNTAIN.freestyle) return;
  const s = G.skier,
    busy = G.busy || G.home || G.arr || s.fall || s.lost;
  if (s.taken) s.taken.t += dt;
  if (s.air && !flying && !busy) {
    flying = true;
    const left = s.airLeft();
    if (s.hopped || left > 0.5) {
      if (!due && G.rare) due = throwDice();
      if (due && due !== 'boarder' && left > SOON && !s.taken && room(due === 'eagle' ? 330 : 150)) {
        start = { kind: due, t: due === 'eagle' ? 0 : Math.min(0.3, left * 0.5) };
      }
    }
  }
  if (!s.air) {
    flying = false;
    start = null;
    if (due === 'boarder' && !busy && !rider.on && room(150) && boarder()) due = '';
  }
  if (start && (start.t -= dt) <= 0) {
    if (!busy && DO[start.kind]()) due = '';
    start = null;
  }
  const r = s.taken;
  if (r?.kind === 'fart' && r.t < 0.7 && looks() < dt * 60 * (1 - r.t)) puff(1, 0.6);
  if (r?.kind === 'fart' && r.toots.length && r.t > r.toots[0]) {
    r.toots.shift();
    snd.odd('toot', 0.8, 0, 0.85 + sound() * 0.5);
    puff(5, 0.4);
  }
  if (bird.on) birdStep(dt, s);
  if (brolly.on) brollyStep(dt, s);
  if (rider.on) riderStep(dt, s);
  cloudStep(dt);
}

// ---- the cloud -----------------------------------------------------------------------------
const PUFFS = 80;
function puff(n, big) {
  const s = G.skier,
    back = new V3(-Math.sin(s.yaw), 0, Math.cos(s.yaw));
  while (n-- > 0) {
    const i = (cloud.i = (cloud.i + 1) % PUFFS),
      r = () => looks() - 0.5;
    cloud.P[i]
      .copy(s.p)
      .add(new V3(r() * 0.4, 0.75 + r() * 0.3, r() * 0.4))
      .addScaledVector(back, 0.35);
    cloud.V[i]
      .copy(s.v)
      .multiplyScalar(0.75)
      .addScaledVector(back, (0.5 + looks() * 3) * big)
      .add(new V3(r() * 5, -1 - looks() * 6, r() * 5).multiplyScalar(big));
    cloud.L[i] = 1;
    cloud.B[i] = (0.9 + looks() * 0.9) * (0.5 + big * 0.5);
  }
}
function cloudStep(dt) {
  const { P, V, L } = cloud;
  for (let i = 0; i < PUFFS; i++) {
    if (L[i] <= 0) continue;
    L[i] -= dt / 4;
    V[i].multiplyScalar(Math.exp(-dt * 1.1));
    V[i].y += dt * 0.5;
    P[i].addScaledVector(V[i], dt);
    const y = height(P[i].x, P[i].z, 1) + 0.3;
    if (P[i].y < y) P[i].y = y;
  }
}
function cloudShow(back) {
  const { P, V, L, B, points } = cloud,
    was = points.visible;
  points.visible = L.some(l => l > 0);
  if (!was && !points.visible) return;
  const a = points.geometry.attributes;
  for (let i = 0; i < PUFFS; i++) {
    a.position.setXYZ(i, P[i].x - V[i].x * back, P[i].y - V[i].y * back, P[i].z - V[i].z * back);
    a.life.setXY(i, L[i], B[i]);
  }
  a.position.needsUpdate = a.life.needsUpdate = true;
}

// ---- the bird ---------------------------------------------------------------------------------
const NECK = 1.62; // where its claws hold him, m above his skis
function birdStep(dt, s) {
  const b = bird,
    r = s.taken?.kind === 'eagle' ? s.taken : null;
  b.t += dt;
  if (!r && b.left < 0) b.left = 0; // he was put somewhere else meanwhile
  const hold = s.p.clone().addScaledVector(UP, NECK);
  let yaw = s.yaw,
    work = 1;
  if (r && r.t < r.grab) {
    // down out of the sky from behind him
    const k = 1 - r.t / r.grab,
      f = new V3(Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    b.p
      .copy(hold)
      .addScaledVector(f, -17 * k)
      .add(new V3(-f.z * 5 * k * b.side, 11 * k * k + 1.5 * k, f.x * 5 * k * b.side));
    work = 0.15;
    b.dive = k;
  } else if (r) {
    b.p.copy(hold);
    b.v.copy(s.v);
    b.dive = 0;
    work = s.v.y > 0.5 ? 1.25 : s.v.y < -4 ? 0.35 : 0.8;
    if (b.held !== r) {
      b.held = r;
      s.fx.push(['thud', 0.5]);
      s.shake = 0.7;
    }
  } else {
    b.left += dt;
    b.held = null;
    b.v.y += (6 - b.v.y) * Math.min(1, dt * 1.2);
    const a = Math.atan2(b.v.x, -b.v.z) + dt * 0.35 * b.side,
      sp = Math.max(9, Math.hypot(b.v.x, b.v.z)) + dt * 3;
    b.v.x = Math.sin(a) * sp;
    b.v.z = -Math.cos(a) * sp;
    b.p.addScaledVector(b.v, dt);
    yaw = a;
    work = 1.1;
    if (b.left > 14) b.on = false;
  }
  const w = b.beat;
  b.beat += dt * (3.4 + work * 3.6);
  b.work = (b.work ?? 1) + (work - (b.work ?? 1)) * Math.min(1, dt * 4);
  if (Math.floor(w / 6.283) !== Math.floor(b.beat / 6.283) && b.left < 5)
    snd.odd('flap', 0.75 * Math.min(1, b.work), 0, 0.85 + sound() * 0.2);
  const turn = wrap(yaw - b.yaw);
  b.yaw = b.t <= dt * 1.5 ? yaw : wrap(b.yaw + turn * Math.min(1, dt * 5));
  b.bank += (clamp(turn * 1.6, -0.6, 0.6) - b.bank) * Math.min(1, dt * 3);
}

// ---- the umbrella -------------------------------------------------------------------------------
function brollyStep(dt, s) {
  const b = brolly;
  b.t += dt;
  if (s.taken?.kind === 'umbrella') return;
  // he has let go of it, and the wind has it
  if (!b.off)
    b.v
      .copy(s.v)
      .multiplyScalar(0.5)
      .add(new V3(2, 3, 1.5));
  b.off += dt;
  b.v.y += dt * 1.5;
  b.v.x += dt * 4;
  b.v.z += dt * 2.6;
  b.g.position.addScaledVector(b.v, dt);
  b.g.rotateX(dt * 2.2);
  b.g.rotateZ(dt * 1.4);
  if (b.off > 7) b.on = false;
}

// ---- the snowboarder -----------------------------------------------------------------------------
const CROSS = 2; // seconds until he is right in front of him
// Until he has crossed he is placed from the skier, so that he never hits him, whatever the skier does. After that he goes his own way
function place(r, dt) {
  const s = G.skier,
    k = r.t / CROSS,
    a = 22 * (1 - k),
    f = -4 + (10 + s.speed * 0.15) * Math.sin(Math.min(1, k * 1.5) * 1.5708), // he comes up beside him first, so he is seen coming
    fx = Math.sin(r.d),
    fz = -Math.cos(r.d),
    x = s.p.x + fx * f - fz * r.side * a,
    z = s.p.z + fz * f + fx * r.side * a;
  if (r.t > 0) r.v.set((x - r.p.x) / dt, 0, (z - r.p.z) / dt);
  else r.v.set(s.v.x, 0, s.v.z);
  r.p.x = x;
  r.p.z = z;
}
function riderStep(dt, s) {
  const r = rider;
  r.t += dt;
  if (r.t < CROSS * 1.12) {
    if (s.speed > 3 && !s.air) r.d = wrap(r.d + wrap(Math.atan2(s.v.x, -s.v.z) - r.d) * Math.min(1, dt * 1.2));
    place(r, dt);
  } else {
    // round onto his other edge and off down the hill
    const n = floorNormal(r.p.x, r.p.z, 4, r.p.y),
      down = Math.atan2(n.x, -n.z),
      a = Math.atan2(r.v.x, -r.v.z),
      want = down - r.side * (0.5 + 0.75 * Math.sin((r.t - CROSS) * 1.1)),
      b = a + clamp(wrap(want - a), -1.3 * dt, 1.3 * dt),
      sp = Math.hypot(r.v.x, r.v.z),
      w = sp + (Math.max(17, s.speed + 2) - sp) * Math.min(1, dt * 0.6); // never so slow that he is caught up
    r.v.set(Math.sin(b) * w, 0, -Math.cos(b) * w);
    r.p.x += r.v.x * dt;
    r.p.z += r.v.z * dt;
    // the skier may have turned after him: he keeps out of his way, and more so the nearer he is
    const dx = r.p.x - s.p.x,
      dz = r.p.z - s.p.z,
      l = Math.hypot(dx, dz) || 1,
      more = Math.max(3.5 - l, l < 7 ? (7 - l) * 2.5 * dt : 0);
    if (more > 0) {
      r.p.x += (dx / l) * more;
      r.p.z += (dz / l) * more;
    }
  }
  if (r.t > CROSS - 0.35 && !r.said) {
    r.said = true;
    toast('“Sorryyy!”');
  }
  const y = floor(r.p.x, r.p.z, r.p.y);
  const y0 = r.p.y;
  r.fall -= GRAV * dt;
  r.p.y += r.fall * dt;
  r.sky = r.p.y > y + 0.04;
  if (!r.sky) {
    r.p.y = y;
    r.fall = r.t <= dt * 1.5 ? 0 : clamp((y - y0) / dt, -14, 2.5);
  } // he follows the snow, and flies off a sharp edge
  const a = Math.atan2(r.v.x, -r.v.z),
    turn = r.t > dt * 1.5 ? wrap(a - r.yaw) / dt : 0;
  r.yaw = a;
  r.lean += (clamp(turn * 0.45 + (r.t < CROSS * 1.12 ? -r.side * 0.35 : 0), -0.85, 0.85) - r.lean) * Math.min(1, dt * 5);
  const n = floorNormal(r.p.x, r.p.z, 1.6, r.p.y);
  r.n.lerp(new V3(n.x, n.y, n.z), r.t <= dt * 1.5 ? 1 : Math.min(1, dt * 8)).normalize();
  if (!r.sky) {
    const o = -Math.sign(r.lean) || 1, // snow goes out of the turn
      v = new V3(Math.cos(a) * o * 3.5, 1.6 + Math.abs(r.lean) * 2, Math.sin(a) * o * 3.5).addScaledVector(r.v, 0.35);
    for (let k = (30 + 190 * Math.abs(r.lean)) * dt + looks(); k >= 1; k--) throwUp(r.p, v, 2.4);
  }
  if ((r.next -= dt) <= 0 || r.t <= dt * 1.5) {
    r.next = 0.55;
    swish(r, s);
  }
  if (r.t > 16 || r.p.distanceTo(s.p) > 260) r.on = false;
}
// as it is heard from where the camera is
function swish(r, s) {
  const { x, z } = cam.position,
    pan = clamp((r.p.x - x) * Math.cos(s.yaw) + (r.p.z - z) * Math.sin(s.yaw), -8, 8) / 9;
  snd.odd('swish', 1.1 * clamp(9 / r.p.distanceTo(cam.position), 0, 1), pan, 0.9 + sound() * 0.25);
}

// ---- drawn ----------------------------------------------------------------------------------------
// after he is in his place for this picture
export function surpriseShow() {
  const s = G.skier,
    seen = !['menu', 'map', 'load', 'fly', 'wait', 'intro'].includes(G.state);
  if (!seen) bird.on = brolly.on = rider.on = false;
  cloudShow(G.behind);
  bird.g.visible = bird.on;
  brolly.g.visible = brolly.on;
  rider.g.visible = rider.on;
  bird.dark.visible = rider.dark.visible = false;
  if (bird.on) shade(bird.dark, bird.p, 1, [5, 9], bird.yaw, 0.42);
  if (rider.on) shade(rider.dark, rider.p, 0.5, [2, 1.2], rider.yaw, 0.4);
  if (bird.on) {
    const b = bird,
      k = b.work ?? 1,
      up = Math.sin(b.beat) * 0.62 * Math.min(1, k + 0.12) + 0.12,
      tip = Math.sin(b.beat - 0.9) * 0.5 * Math.min(1, k + 0.1) - 0.05,
      dive = Math.max(0, b.dive || 0);
    b.g.position.copy(b.p);
    b.g.position.y += -Math.sin(b.beat - 0.4) * 0.16 * k;
    b.g.rotation.set(-0.5 * dive * (1 - dive) * 2 + 0.06, -b.yaw, -b.bank, 'YXZ');
    b.wings.forEach((w, i) => {
      const q = i ? 1 : -1;
      w[0].rotation.set(0, q * dive * 0.55, q * up);
      w[1].rotation.set(0, -q * dive * 0.9, q * tip);
    });
  }
  if (brolly.on && !brolly.off) {
    const b = brolly,
      h = s.arms[1][2].getWorldPosition(new V3()),
      o = b.t < 0.32 ? ss(0, 0.2, b.t) * (1 + 0.35 * Math.sin(ss(0.12, 0.32, b.t) * Math.PI)) : 1;
    b.g.position.copy(h);
    b.g.quaternion
      .setFromAxisAngle(new V3(Math.cos(s.yaw), 0, Math.sin(s.yaw)), -(s.taken?.hang || 0) * 1.2)
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, b.t * 0.25));
    b.top.scale.set(0.1 + 0.9 * o, 1.5 - 0.5 * o, 0.1 + 0.9 * o);
  }
  if (rider.on) {
    const r = rider,
      f = new V3(Math.sin(r.yaw), 0, -Math.cos(r.yaw)),
      n = r.n;
    f.addScaledVector(n, -f.dot(n)).normalize();
    const x = new V3().crossVectors(f, n).normalize();
    r.g.position.copy(r.p);
    r.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, f.negate()));
    r.g.rotateZ(-r.lean * 0.75);
    // he waves as he goes by
    const w = ss(CROSS - 0.6, CROSS - 0.2, r.t) * (1 - ss(CROSS + 1.6, CROSS + 2.2, r.t));
    r.arm.rotation.set(0, 0, w * (2.3 + 0.35 * Math.sin(r.t * 13)));
  }
}
// a soft shadow on the snow, where the sun puts it
function shade(q, p, up, size, yaw, dark) {
  const sun = U.uSun.value;
  q.visible = sun.y > 0.08;
  if (!q.visible) return;
  let x = p.x,
    z = p.z,
    y = floor(x, z);
  for (let i = 0; i < 3; i++) {
    const k = Math.min(60, Math.max(0, p.y + up - y) / sun.y);
    x = p.x - sun.x * k;
    z = p.z - sun.z * k;
    y = height(x, z, 1);
  }
  const n = floorNormal(x, z, 1.5, y + 1),
    m = new V3(n.x, n.y, n.z),
    f = new V3(Math.sin(yaw), 0, -Math.cos(yaw));
  f.addScaledVector(m, -f.dot(m)).normalize();
  q.position.set(x, y, z).addScaledVector(m, 0.12);
  q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, new V3().crossVectors(m, f), m));
  q.scale.set(size[0], size[1], 1);
  q.material.uniforms.a.value = dark * ss(0.08, 0.25, sun.y);
}
// from one point to another, as a part for join()
const limb = (a, b, r, col, r2) => {
  const p = new V3(...a),
    d = new V3(...b).sub(p),
    l = d.length(),
    e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return [r2 ? rod(r, l, r2) : cap(r, l), col, p.addScaledVector(d, l / 2).toArray(), [1, 1, 1], [e.x, e.y, e.z]];
};
// long flat feathers side by side, each a thin blade with a pale root and a dark end. from, to: [x, z] of its two ends
function feathers(list) {
  const P = [],
    C = [],
    I = [],
    a = new THREE.Color(),
    b = new THREE.Color();
  for (const [[x0, z0], [x1, z1], wide, c0, c1, y = 0] of list) {
    const dx = x1 - x0,
      dz = z1 - z0,
      l = Math.hypot(dx, dz),
      nx = -dz / l,
      nz = dx / l,
      k = P.length / 3;
    a.set(c0);
    b.set(c1);
    for (const [t, w, up] of [
      [0, 0.8, 0.02],
      [0.55, 1, 0.03],
      [0.88, 0.8, 0],
      [1, 0.12, -0.02],
    ])
      for (const q of [-1, 0, 1]) {
        P.push(x0 + dx * t + (nx * q * w * wide) / 2, y + up + (q ? 0 : 0.025), z0 + dz * t + (nz * q * w * wide) / 2);
        const m = a
          .clone()
          .lerp(b, ss(0.35, 0.8, t))
          .multiplyScalar(q ? 1 : 0.8);
        C.push(m.r, m.g, m.b);
      }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const v = k + i * 3 + j;
        I.push(v, v + 1, v + 3, v + 1, v + 4, v + 3);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}
export function surpriseInit(scene) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    thin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
    mesh = (g, m, to) => {
      const q = new THREE.Mesh(g, m);
      q.frustumCulled = false;
      to.add(q);
      return q;
    },
    group = () => {
      const g = new THREE.Group();
      g.visible = false;
      scene.add(g);
      return g;
    };

  // round, for the snowboarder; with two wings, for the eagle
  const shadow = wings => {
    const q = mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        uniforms: { a: { value: 0 } },
        vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `uniform float a;varying vec2 u;void main(){float s=${
          wings
            ? 'max(smoothstep(1.,.5,length(u*vec2(1.,5.))),smoothstep(1.,.45,length((u-vec2(.1,0.))*vec2(3.2,1.))))'
            : 'smoothstep(1.,.2,length(u))'
        };gl_FragColor=vec4(${DUST ? '.16,.06,.03' : '.10,.20,.40'},s*a);}`,
      }),
      scene,
    );
    q.visible = false;
    return q;
  };
  // The eagle, 9 m from tip to tip. It flies towards -z, and its claws are at the middle, where they hold him
  {
    const g = group(),
      BROWN = 0x4a2f1b,
      DARK = 0x24160d,
      GOLD = 0xb27a35,
      PALE = 0x8a6740,
      Y = 0.95; // its belly above its claws
    const parts = [
      [ball(0.5, 20, 14), BROWN, [0, Y + 0.1, 0.1], [0.92, 0.86, 2.1]],
      [ball(0.4, 16, 12), BROWN, [0, Y + 0.2, -0.75], [0.95, 0.9, 1.2], [-0.3, 0, 0]],
      [ball(0.3, 16, 12), GOLD, [0, Y + 0.38, -1.15], [0.9, 0.95, 1.35], [-0.45, 0, 0]],
      [ball(0.27, 18, 14), GOLD, [0, Y + 0.47, -1.45], [0.9, 0.92, 1.2]],
      [ball(0.11, 12, 10), 0xe9b52c, [0, Y + 0.43, -1.74], [0.9, 0.9, 1.4]],
      [new THREE.ConeGeometry(0.095, 0.3, 10), 0x2a2622, [0, Y + 0.35, -1.93], [1, 1, 1], [-2.5, 0, 0]],
      ...[-1, 1].flatMap(q => [
        [ball(0.055, 10, 8), 0xf2b21a, [q * 0.19, Y + 0.52, -1.6]],
        [ball(0.034, 8, 6), 0x080604, [q * 0.225, Y + 0.525, -1.63]],
        [box(0.05, 0.05, 0.24), DARK, [q * 0.2, Y + 0.6, -1.58], [1, 1, 1], [0.3, q * 0.25, 0]],
        [ball(0.2, 12, 10), PALE, [q * 0.26, Y - 0.25, 0.12], [0.85, 1.5, 1]],
        limb([q * 0.26, Y - 0.5, 0.1], [q * 0.19, 0.12, 0.02], 0.055, 0xe9b52c),
        ...[-0.6, 0, 0.6].map(t => limb([q * 0.19, 0.12, 0], [q * 0.19 + Math.sin(t) * 0.24, -0.02, -Math.cos(t) * 0.26], 0.042, 0xe9b52c)),
        limb([q * 0.19, 0.12, 0], [q * 0.19, -0.02, 0.2], 0.042, 0xe9b52c),
        ...[-0.6, 0, 0.6].map(t =>
          limb(
            [q * 0.19 + Math.sin(t) * 0.24, -0.02, -Math.cos(t) * 0.26],
            [q * 0.19 + Math.sin(t) * 0.27, -0.17, -Math.cos(t) * 0.27],
            0.01,
            0x15100c,
            0.036,
          ),
        ),
      ]),
    ];
    mesh(join(parts), mat, g);
    if (SUIT) {
      // out here even an eagle needs a helmet
      const glass = mesh(
        ball(0.52, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xcfe4ff, roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
        g,
      );
      glass.position.set(0, Y + 0.45, -1.55);
      mesh(join([[ring(0.42, 0.05), 0xe9ecee]]), mat, g).position.set(0, Y + 0.38, -1.2);
    }
    mesh(
      feathers(
        Array.from({ length: 9 }, (_, i) => {
          const a = (i - 4) * 0.13;
          return [
            [a * 0.35, 0.9],
            [Math.sin(a) * 1.75, 0.8 + Math.cos(a) * 1.55],
            0.32,
            i % 2 ? 0xcbb592 : 0xb9a07a,
            DARK,
            Y + 0.12 - Math.abs(i - 4) * 0.012,
          ];
        }),
      ),
      thin,
      g,
    );
    const wings = [-1, 1].map(q => {
      const arm = new THREE.Group(),
        hand = new THREE.Group();
      arm.position.set(q * 0.34, Y + 0.3, -0.35);
      hand.position.set(q * 2.15, 0, 0);
      g.add(arm);
      arm.add(hand);
      const row = (n, x0, x1, z0, long, wide, c0, c1, y, splay = 0) =>
        Array.from({ length: n }, (_, i) => {
          const t = i / (n - 1),
            x = x0 + (x1 - x0) * t,
            l = typeof long === 'function' ? long(t) : long,
            a = splay * t;
          return [[q * x, z0 + (splay ? 0.05 * t : 0)], [q * (x + Math.sin(a) * l), z0 + Math.cos(a) * l], wide, c0, c1, y];
        });
      mesh(
        feathers([
          ...row(12, 0.05, 2.2, 0, t => 1.5 - 0.15 * t, 0.3, PALE, DARK, 0),
          ...row(13, 0, 2.2, -0.12, 0.85, 0.27, BROWN, 0x5e3f25, 0.05),
          ...row(13, 0, 2.2, -0.2, 0.42, 0.25, GOLD, BROWN, 0.09),
        ]),
        thin,
        arm,
      );
      mesh(join([limb([0, 0.05, -0.12], [q * 2.15, 0.05, -0.16], 0.1, BROWN)]), mat, arm);
      mesh(
        feathers([
          ...row(7, 0, 0.8, 0, 1.38, 0.3, PALE, DARK, 0, 0.5),
          ...row(7, 0.75, 1.3, -0.06, t => 1.45 + 0.35 * Math.sin(t * 2.6), 0.25, BROWN, 0x140c07, 0.01, 1.45), // spread like fingers
          ...row(9, 0, 1.2, -0.13, 0.7, 0.27, BROWN, 0x5e3f25, 0.05, 0.8),
          ...row(8, 0, 1.15, -0.2, 0.36, 0.24, GOLD, BROWN, 0.09, 0.6),
        ]),
        thin,
        hand,
      );
      mesh(join([limb([0, 0.05, -0.16], [q * 1.2, 0.05, -0.12], 0.08, BROWN)]), mat, hand);
      return [arm, hand];
    });
    bird = { on: false, g, wings, dark: shadow(true), p: new V3(), v: new V3(), yaw: 0, bank: 0, t: 0, left: -1, beat: 0 };
  }

  // The umbrella: eight panels, red and white, with the handle where his hand is
  {
    const g = group(),
      top = new THREE.Group(),
      P = [],
      C = [],
      N = 8,
      R = 1.25,
      c = new THREE.Color();
    top.position.y = 0.98;
    g.add(top);
    const at = (a, t, sag) => {
      const r = R * Math.sin(t * 1.25) * (1 - 0.07 * sag * t);
      return [Math.sin(a) * r, (Math.cos(t * 1.25) - 1) * 0.92 + 0.07 * sag * t * t, Math.cos(a) * r];
    };
    for (let i = 0; i < N; i++)
      for (let u = 0; u < 6; u++)
        for (let v = 0; v < 6; v++) {
          c.set(i % 2 ? 0xf4f1ea : 0xd3201c);
          const q = (x, y) => at(((i + x / 6) / N) * Math.PI * 2, y / 6, Math.sin((x / 6) * Math.PI));
          for (const w of [q(u, v), q(u, v + 1), q(u + 1, v), q(u + 1, v), q(u, v + 1), q(u + 1, v + 1)]) {
            P.push(...w);
            C.push(c.r, c.g, c.b);
          }
        }
    const s = new THREE.BufferGeometry();
    s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    s.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    s.computeVertexNormals();
    mesh(s, thin, top);
    mesh(
      join(
        Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2;
          return limb(
            at(a, 0.42, 0).map((v, k) => (k === 1 ? v - 0.02 : v)),
            at(a, 0.98, 0).map((v, k) => (k === 1 ? v - 0.02 : v)),
            0.008,
            0x9aa3ab,
          );
        }),
      ),
      mat,
      top,
    );
    mesh(
      join([
        [rod(0.014, 1.2), 0xc6ccd1, [0, 0.45, 0]],
        [rod(0.012, 0.12), 0x16181c, [0, 1.04, 0]],
        [cap(0.024, 0.12), 0x6d3a18, [0, -0.02, 0]],
        [ring(0.055, 0.02, Math.PI), 0x6d3a18, [0.055, -0.1, 0], [1, 1, 1], [Math.PI, 0, 0]],
      ]),
      mat,
      g,
    );
    brolly = { on: false, g, top, v: new V3(), t: 0, off: 0 };
  }

  // The snowboarder: sideways on the board, left foot first, low, looking where he goes (-z)
  {
    const g = group(),
      [COAT, DARK, LEGS, LID, GLASS] = SUIT
        ? [0xe9ecee, 0xe07a1c, 0xc3c9ce, 0xe9ecee, 0xe8a63a]
        : [0xe0218a, 0x14c4b4, 0x2b2f3a, 0xf5d21f, 0x2a2140],
      board = new THREE.BoxGeometry(0.27, 0.014, 1.56, 6, 1, 30),
      a = board.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const z = Math.abs(a.getZ(i)),
        end = Math.max(0, z - 0.55);
      a.setY(i, a.getY(i) + end * end * 2.2);
      a.setX(i, a.getX(i) * (0.88 + 0.12 * ss(0, 0.5, z)) * Math.sqrt(Math.max(0.02, 1 - (end / 0.235) ** 2)));
    }
    board.computeVertexNormals();
    // his toes, and so his chest, point to +x
    const hip = [-0.1, 0.66, 0.03],
      neck = [0.12, 1.16, -0.05];
    mesh(
      join([
        [board, 0x8dff3a, [0, 0.02, 0]],
        [box(0.2, 0.004, 0.5), 0x101418, [0, 0.03, 0]],
        ...[-0.27, 0.27].flatMap(z => [
          [box(0.3, 0.1, 0.12), 0x17191f, [0.02, 0.09, z]],
          limb([-0.05, 0.1, z], [-0.06, 0.28, z * 0.98], 0.068, 0x17191f),
          limb([-0.06, 0.26, z], [0.13, 0.5, z * 0.92], 0.082, LEGS),
          limb([0.13, 0.5, z * 0.92], [hip[0], hip[1], z * 0.42], 0.108, LEGS),
        ]),
        [ball(0.18, 14, 10), LEGS, hip, [0.95, 0.8, 1.05]],
        limb([hip[0] + 0.03, hip[1] + 0.12, 0.02], [neck[0] - 0.04, neck[1] - 0.12, -0.03], 0.19, COAT),
        [ball(0.21, 14, 10), DARK, [neck[0] - 0.05, neck[1] - 0.1, -0.04], [0.9, 0.62, 1.12]],
        [ball(0.085, 10, 8), DARK, [neck[0] + 0.01, neck[1] + 0.04, -0.05]],
        [ball(0.155, 18, 14), LID, [neck[0] + 0.04, neck[1] + 0.21, -0.08], [0.98, 1, 1.08]],
        [ball(0.125, 16, 12), GLASS, [neck[0] + 0.05, neck[1] + 0.2, -0.15], [1.05, 0.62, 1]],
        limb([0.06, 1.06, -0.2], [0.14, 0.98, -0.47], 0.07, COAT),
        limb([0.14, 0.98, -0.47], [0.1, 1.06, -0.72], 0.06, COAT),
        [ball(0.066, 10, 8), 0x17191f, [0.1, 1.07, -0.78], [1, 0.8, 1.2]],
      ]),
      mat,
      g,
    );
    const arm = new THREE.Group();
    arm.position.set(0.02, 1.08, 0.18);
    g.add(arm);
    mesh(
      join([
        limb([0, 0, 0], [0.08, -0.16, 0.22], 0.07, COAT),
        limb([0.08, -0.16, 0.22], [0.24, -0.1, 0.38], 0.06, COAT),
        [ball(0.066, 10, 8), 0x17191f, [0.29, -0.08, 0.42]],
      ]),
      mat,
      arm,
    );
    rider = {
      on: false,
      g,
      arm,
      dark: shadow(false),
      p: new V3(),
      v: new V3(),
      n: new V3(0, 1, 0),
      yaw: 0,
      lean: 0,
      t: 0,
      next: 0,
      sky: false,
      fall: 0,
    };
  }

  // The cloud
  {
    const h = new THREE.BufferGeometry(),
      F = flakes.material.uniforms;
    h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3));
    h.setAttribute('life', new THREE.BufferAttribute(new Float32Array(PUFFS * 2), 2));
    const points = new THREE.Points(
      h,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uPx: F.uPx, uL: F.uL },
        vertexShader:
          'attribute vec2 life;uniform float uPx;varying float a,s;void main(){vec4 v=viewMatrix*vec4(position,1.);float d=-v.z;a=life.x*smoothstep(.5,2.2,d);s=fract(position.x*3.7+life.y*9.);gl_Position=projectionMatrix*v;gl_PointSize=life.x<=0.?0.:uPx*life.y*(.5+2.3*sqrt(1.-life.x))/max(d,.5);}',
        fragmentShader:
          'uniform vec3 uL;varying float a,s;void main(){vec2 q=gl_PointCoord-.5;float r=length(q),w=atan(q.y,q.x);r+=.035*sin(w*3.+s*20.)+.025*sin(w*5.-s*31.);float t=smoothstep(-.35,.35,q.y+q.x*.3);vec3 c=uL*mix(vec3(.74,.80,.26),vec3(.34,.38,.10),t);gl_FragColor=vec4(c,smoothstep(.47,.12,r)*min(1.,a*1.6)*.62);}',
      }),
    );
    points.frustumCulled = false;
    points.visible = false;
    points.renderOrder = 8;
    scene.add(points);
    cloud = {
      points,
      i: 0,
      P: Array.from({ length: PUFFS }, () => new V3(0, -99, 0)),
      V: Array.from({ length: PUFFS }, () => new V3()),
      L: Array(PUFFS).fill(0),
      B: Array(PUFFS).fill(1),
    };
    others.push(bird.p, rider.p, brolly.g.position);
  }
}
