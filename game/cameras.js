// Where the camera is while he skis: just behind his helmet, at his eyes, further behind him, or on the drone.
import { V3, cam, setFov } from './render.js';
import { G, drone, tilt, centre } from './state.js';
import { PLACES } from './places.js';
import { progress, along, base, height, T, floor } from './core.js';
import { Course, lookDown, Tips } from './view.js';
import { FEEL } from './feel.js';
import { ss, wrap, clamp } from './math.js';
import { $ } from './dom.js';
import { toast } from './hud.js';
import { inp, dragging, look } from './input.js';
import { dice } from './chance.js';
const shake = dice('camera');

// G.cam is one of these. The button and the C key go through them in the order of ORDER
export const HEAD = 0,
  FOLLOW = 1,
  DRONE = 2,
  GOGGLES = 3;
const CAMS = ['Head cam', 'Follow', 'Drone', 'Goggles'],
  ORDER = [HEAD, GOGGLES, FOLLOW, DRONE];
export const nextCam = () => setCam(ORDER[(ORDER.indexOf(G.cam) + 1) % ORDER.length]);
export const nthCam = n => setCam(ORDER[n]);
export const cp = new V3(); // where it is
export const ct = new V3(); // what it looks at
let falling = false,
  headYaw = 0,
  lookYaw = 0,
  camInit = true,
  roll = 0;
const tips = new Tips();
const eye = new V3(); // his eyes, from his feet, with the jolts taken out
let nodding = 0, // how far down he looks
  away = 0,
  spinning = false;
// go straight to its place, with no easing
export const snap = () => (camInit = true);
// the drone's planned shot for this part of the way
const SHOTS = (G.SHOTS = []);
let shotI = 0;
// for the way he is on
export const shotList = () => {
  SHOTS.length = shotI = 0;
  course = null;
  SHOTS.push(
    ...PLACES.flatMap(p => (p.fly ?? []).map(([m, side, high, far]) => ({ d: p.d + m, at: p.k, side: side / 57.29578, high, far }))),
  );
};
let near = { d: 0, off: 0 },
  course;
export function shotAt() {
  const p = (near = progress(G.skier.p.x, G.skier.p.z));
  while (shotI < SHOTS.length - 1 && p.d >= SHOTS[shotI + 1].d) shotI++;
  while (shotI > 0 && p.d < SHOTS[shotI].d - 40) shotI--;
  const q = SHOTS[shotI];
  return !q || p.off > 250 ? null : q;
}
// the way down here. Only the mountain decides it, not him. Far from the line it is the fall line of the whole face
function wayDown(p) {
  course ??= new Course(
    Array.from({ length: Math.floor(T.line.len / 10) }, (_, i) => along(i * 10)),
    10,
  );
  const w = course.at(near.d),
    k = ss(250, 500, near.off);
  if (!k) return w;
  const r = 120,
    x = base(p.x - r, p.z) - base(p.x + r, p.z),
    z = base(p.x, p.z - r) - base(p.x, p.z + r);
  return w + wrap(Math.atan2(x, -z) - w) * k * ss(0.1, 0.25, Math.hypot(x, z) / 2 / r);
}
export function camSign(i) {
  const b = $('bcam');
  b.dataset.v = i;
  b.setAttribute('aria-label', 'Camera: ' + CAMS[i]);
} /* its picture, and which of the four dots is lit */
export function setCam(i) {
  if (G.cam === DRONE && i !== DRONE) {
    drone.home();
    tilt.zero();
  }
  /* leaving the drone sends it back to its planned shots */ G.cam = i;
  camInit = true;
  toast(
    i !== DRONE || drone.moved
      ? CAMS[i]
      : document.body.classList.contains('touch')
        ? 'Drone: two fingers move it, pinch for distance'
        : 'Drone: drag to move it, scroll for distance',
  );
  camSign(i);
}
let rest = 0; // how long he has stood still since he last skied or stepped round, s
let rise = 0; // how far the drone is held up off the snow, m
let aside = 0; // how far the picture is turned, so that he does not stand behind the buttons
// Paused, on a wide screen, he stands in the middle of the room they leave
const UP = new V3(0, 1, 0);
function sideways(dt, paused) {
  let to = 0;
  if (paused && innerWidth > innerHeight) {
    const free = ($('resume').getBoundingClientRect().right + innerWidth) / innerWidth - 1, // where that is, from -1 to 1
      th = Math.tan(cam.fov * 0.00873) * cam.aspect;
    cam.updateMatrixWorld();
    const him = G.skier.p.clone().addScaledVector(UP, 1).applyMatrix4(cam.matrixWorldInverse);
    if (him.z < -0.3 && Math.abs(him.x / him.z) < th) to = clamp(Math.atan(free * th) - Math.atan(-him.x / him.z), 0, 0.9);
  }
  aside += (to - aside) * (1 - Math.exp(-dt * 6));
  if (aside > 0.001) cam.rotateOnWorldAxis(UP, aside);
}
export function camera(dt) {
  const s = G.skier,
    p = s.p,
    n = s.n;
  const half = Math.atan(Math.tan(cam.fov * 0.00873) * cam.aspect),
    r = 15,
    gx = (base(p.x + r, p.z) - base(p.x - r, p.z)) / 2 / r,
    gz = (base(p.x, p.z + r) - base(p.x, p.z - r)) / 2 / r;
  // He looks where he is going, and where his skis point once he is slow. They swing across the hill as he stops, so that is not always the way he came (yaw), but stepping up the hill sideways he does look up it.
  // When he has stood a while he looks down the hill
  const skis = s.yaw + (s.climb ? 0 : s.yo),
    dx = n.x / n.y - gx, // down the hill: half by the snow he stands on, as he sits facing down that, and half by the ground around
    dz = n.z / n.y - gz,
    down = wrap(Math.atan2(dx, -dz) - skis),
    first = wrap(Math.atan2(n.x, -n.z) - s.yaw);
  rest = camInit || !s.held || inp.steer ? 0 : rest + dt;
  const ty =
    s.speed > 2
      ? s.yaw + wrap(Math.atan2(s.v.x, -s.v.z) - s.yaw) * 0.8
      : s.fresh
        ? s.yaw + (Math.abs(first) > 1.75 ? 0 : first * 0.5 * clamp((s.slope - 12) / 25, 0, 1)) // just put there, he looks a little down the way he is to go
        : skis + clamp(down * 0.8, -1.7, 1.7) * ss(1.2, 3.5, rest) * ss(0.06, 0.2, Math.hypot(dx, dz)) * (1 - ss(2.6, 2.9, Math.abs(down))); // as far as he can turn, but not to what is right behind him
  if (camInit) headYaw = ty;
  headYaw = wrap(headYaw + wrap(ty - headYaw) * (1 - Math.exp(-dt * 2.1)));
  lookYaw = centre.step(
    dt,
    ty,
    s.speed > 2,
    Math.atan2(-gx, gz),
    Math.hypot(gx, gz),
    G.cam === DRONE ? 0.35 : Math.min(0.35, half * 0.5),
    G.cam === DRONE ? 1 : clamp(half, 0.3, 1),
    camInit,
  );
  if ((G.cam === HEAD || G.cam === GOGGLES) && !s.rag) lookYaw = wrap(headYaw + wrap(lookYaw - headYaw) * 0.45);
  /* that camera is on his head */ tilt.step(dt, s.speed > 1.5 && !G.home);
  drone.plan(dt, shotAt(), inp.steer);
  if (!dragging()) {
    look.t += dt;
    if (look.t > 2.5 && s.speed > 1.5) {
      const k = Math.exp(-dt * 1.4);
      look.x *= k; // up and down stays where the player put it
    }
  }
  const LX = look.x + tilt.x,
    LY = clamp(look.y + tilt.y, -1.1, 1.1),
    Y = lookYaw + LX,
    fly = G.cam === DRONE && !G.home,
    flip = (s.trick.busy || !!s.taken) && !s.rag,
    far = (!s.rag && s.taken?.room) || 0, // what carries him is big, and is seen from further back
    mine = G.cam === GOGGLES && !s.rag && !G.home && !flip,
    head = !far && (G.cam === HEAD || (G.cam === GOGGLES && flip)); // a trick is seen from outside his goggles
  if (G.cam === GOGGLES && flip !== spinning) camInit = true;
  spinning = flip;
  away += ((flip ? 1 : 0) - away) * (camInit ? 1 : 1 - Math.exp(-dt * 7));
  s.eyes = mine;
  s.inside.value = +mine;
  const rests = ss(0, 1, Math.max(s.sit, s.brace)); // he sits, and looks straight out
  s.gaze = [
    fly ? lookYaw : Y,
    clamp(Math.atan(Math.sin(Y) * gx - Math.cos(Y) * gz) * 0.55 * (1 - rests), -0.6, 0.3) - (fly ? 0 : LY * 0.85),
  ];
  /* down the slope ahead of him, and wherever the player looks */ const z = G.zoom || 1,
    dirv = y => new V3(Math.sin(y), 0, -Math.cos(y)),
    tan = dir => -(dir.x * n.x + dir.z * n.z) / n.y;
  // how far down each camera looks: by the level, not by the hill
  const falls = Math.atan(Math.cos(Y) * gz - Math.sin(Y) * gx),
    nod = usual => {
      const to = lookDown(usual, falls, cam.fov * 0.00873, s.fall ? 0 : rests);
      return (nodding += (to - nodding) * (camInit ? 1 : 1 - Math.exp(-dt * 3)));
    },
    aim = (f, down) =>
      at
        .copy(want)
        .addScaledVector(f, 6 * Math.cos(down))
        .add(new V3(0, -6 * Math.sin(down), 0));
  let want = new V3(),
    at = new V3(),
    fov = 62,
    lag = 8,
    minH = 0.9;
  if (!!s.rag !== falling) {
    falling = !!s.rag;
    if (G.cam === HEAD || G.cam === GOGGLES || !falling) camInit = true;
  }
  if (s.rag && G.cam !== DRONE) {
    const f = dirv(Y + 0.75),
      g = tan(f),
      D = (5.2 + s.speed * 0.05) * z;
    want
      .copy(p)
      .addScaledVector(f, -D)
      .add(new V3(0, -g * D * 0.8 + 1.9 + LY * 4, 0));
    at.copy(p);
    fov = 52;
    lag = 7;
    minH = 1;
  } // a fall is always seen from outside
  else if (G.home) {
    const f = dirv(G.homeA + G.home * 0.11 + LX),
      D = 7.4 - G.home * 0.2;
    want.copy(p).addScaledVector(f, -D);
    want.y = p.y + 2.0 + LY * 5;
    at.copy(p).add(new V3(0, 1.05, 0));
    fov = 46;
    lag = 1.7;
    minH = 1.5;
  } // in among the crowd
  else if (head) {
    // On his helmet, so that stays where it is in the picture and his body swings from side to side under it. The horizon does not tip with him
    s.pose(false);
    const e = s.head.matrixWorld.elements,
      f = dirv(Y),
      k = camInit ? 1 : 1 - Math.exp(-dt * 40);
    eye.lerp(new V3(e[12], e[13], e[14]).lerp(s.headPos(), Math.min(1, away)).sub(p), k); // in a trick it is let go, and does not turn over with him
    const hp = eye.clone().add(p);
    // it goes round his head as he looks up and down, so his helmet stays where it is in the picture for that as well
    const down = clamp(nod(0.48) + LY, -1.3, 1.45),
      a = clamp(down + 0.5, -0.2, 1.7);
    want
      .copy(hp)
      .addScaledVector(f, -0.89 * Math.cos(a) - 2.2 * away)
      .add(new V3(0, 0.89 * Math.sin(a) + 0.25 * away, 0)); // room for him to turn in
    aim(f, down);
    {
      const o = s.v
        .clone()
        .applyAxisAngle(new V3(0, 1, 0), -LX)
        .multiplyScalar(-0.026);
      want.add(o);
      at.add(o);
    }
    /* a little behind at speed, and it turns with his head */ fov = 96;
    lag = 30;
    minH = 0.4;
  } else if (mine) {
    // What he sees himself. His hands, poles and skis are where they really are. It rides on his head without the jolts, and the horizon stays nearly level, as people get sick otherwise
    s.pose(false);
    const e = s.head.matrixWorld.elements,
      k = camInit ? 1 : 1 - Math.exp(-dt * 11),
      f = dirv(Y);
    eye.lerp(new V3(e[12] - p.x + f.x * 0.05, e[13] - p.y + 0.03, e[14] - p.z + f.z * 0.05), k);
    want.copy(p).add(eye);
    aim(f, clamp(nod(0.57) + LY, -1.2, 1.35)); // on gentle ground his ski tips are just in the picture
    fov = 84;
    lag = 0;
    minH = 0.3;
  } else if (G.cam === FOLLOW || (far && G.cam !== DRONE)) {
    const f = dirv(Y),
      g = tan(f),
      D = (6.4 + far + s.speed * 0.07) * z;
    want
      .copy(p)
      .addScaledVector(f, -D)
      .add(new V3(0, -g * D * 0.72 + 2.5 + far * 0.12 + LY * 4 + s.flex * 0.8, 0));
    if (far)
      at.copy(p)
        .addScaledVector(f, 5)
        .add(new V3(0, clamp(g, -1, 0.5) * 2 + 1.1 + far * 0.15 + s.flex * 0.8, 0));
    else {
      const him = Math.atan2(want.y - p.y - 1, D);
      aim(f, clamp(Math.max(nod(0.32), him - cam.fov * 0.00873 * 0.62) + LY * 0.6, -0.9, 1.4)); // he stays in the picture
    }
    /* it goes with his body, not with every bump under his skis */ fov = 60 + s.speed * 0.35;
    lag = 9;
  } else {
    const w = drone.step(
      dt,
      p,
      wayDown(p),
      a => Math.sin(a) * gx - Math.cos(a) * gz,
      (x, z) => height(x, z, 1),
      camInit,
      s.v,
    );
    want.copy(w);
    at.copy(w.at);
    const short = Math.max(0, height(w.x, w.z, 2) + 1.2 - w.y);
    rise += (short - rise) * (camInit ? 1 : 1 - Math.exp(-dt * 5)); // close to the snow it is eased up over a hump, not knocked up by it
    want.y += rise;
    fov = 47;
    lag = 0;
    minH = 0.6;
  }
  if (camInit || !lag) {
    if (camInit) G.cut = 2;
    cp.copy(want);
    ct.copy(at);
    camInit = false;
  } /* the drone does its own easing */ else {
    cp.addScaledVector(s.v, dt);
    const k = 1 - Math.exp(-dt * lag),
      k2 = 1 - Math.exp(-dt * Math.max(5, lag));
    ct.addScaledVector(s.v, dt);
    cp.lerp(want, head && !s.rag && !G.home ? 1 : k); // the one on his helmet has been eased already
    ct.lerp(at, k2);
  }
  const h = (T.corn?.near(cp.x, cp.z) ? floor(cp.x, cp.z, Math.max(cp.y, p.y + 1)) : height(cp.x, cp.z, 2)) + minH;
  if (cp.y < h) cp.y = h;
  cam.position.copy(cp);
  cam.up.set(0, 1, 0);
  cam.lookAt(ct);
  if (fly) {
    setFov(fov, 0.25);
    cam.rotateX(Math.atan(Math.tan(cam.fov * 0.00873) * 0.74 * Math.tanh(0.55 * drone.sky)));
  }
  /* he is in the lower part of the picture, with the way ahead and the mountains above him. The phone does nothing here: only the player's fingers move it */ roll +=
    ((G.cam === HEAD ? -s.lie * s.hs * 0.55 : mine ? -s.lie * s.hs * 0.3 : 0) - roll) *
    Math.min(1, dt * 4);
  cam.rotateZ(roll);
  // a turn does not tip it, only coming near to what he can hold does
  const near = tips.step(dt, s.air || s.rag || s.fall || G.home ? 0 : s.strained, s.lean);
  if (!fly) cam.rotateZ((-near * FEEL.tips) / 57.3);
  if (s.speed > 12 && G.cam === HEAD) {
    const k = (s.speed - 12) * 0.0003;
    cam.rotateX((shake() - 0.5) * k);
    cam.rotateY((shake() - 0.5) * k);
  }
  if (G.cam === HEAD && !s.rag) {
    cam.rotateX(-s.fold * 0.38);
    cam.rotateZ(-s.sway * 0.5);
  } // the camera is on his head: a hard landing throws it
  if (!fly && s.rattle + s.judder > 0.02 && !s.rag && !s.air) {
    const k = (s.rattle * 0.0035 + s.judder * (G.cam ? 0.005 : 0.01)) * (mine ? 0.4 : 1);
    cam.rotateX((shake() - 0.5) * k);
    cam.rotateY((shake() - 0.5) * k * 0.6);
    cam.rotateZ((shake() - 0.5) * k);
  }
  if (!fly && s.shake > 0.02) {
    /* what shakes him does not shake a drone */ const k = s.shake * (mine ? 0.018 : 0.045);
    cam.rotateX((shake() - 0.5) * k);
    cam.rotateY((shake() - 0.5) * k);
    cam.rotateZ((shake() - 0.5) * k);
  }
  setFov(fov, mine ? 0.1 : 0.25); // his own arms are close to his eyes
  sideways(dt, G.state === 'pause' && !mine);
}
