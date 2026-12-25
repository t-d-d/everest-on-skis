// Where the camera is while he skis: on his helmet, behind him, or on the drone.
import { V3, cam, setFov } from './render.js';
import { G, drone, tilt, centre } from './state.js';
import { PLACES } from './places.js';
import { progress, along, base, height, T, floor } from './core.js';
import { Course } from './view.js';
import { ss, wrap, clamp } from './math.js';
import { $ } from './dom.js';
import { toast } from './hud.js';
import { inp, dragging, look } from './input.js';

const CAMS = ['Helmet', 'Follow', 'Drone'];
export const cp = new V3(); // where it is
export const ct = new V3(); // what it looks at
let falling = false,
  headYaw = 0,
  lookYaw = 0,
  camInit = true,
  roll = 0;
// go straight to its place, with no easing
export const snap = () => (camInit = true);
// the drone's planned shot for this part of the way
const SHOTS = (G.SHOTS = []);
let shotI = 0;
export const shotList = () =>
  SHOTS.push(
    ...PLACES.flatMap(p => (p.fly ?? []).map(([m, side, high, far]) => ({ d: p.d + m, at: p.k, side: side / 57.29578, high, far }))),
  );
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
    Array.from({ length: Math.floor(PLACES[PLACES.length - 1].d / 10) }, (_, i) => along(i * 10)),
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
} /* its picture, and which of the three dots is lit */
export function setCam(i) {
  if (G.cam === 2 && i !== 2) {
    drone.home();
    tilt.zero();
  }
  /* leaving the drone sends it back to its planned shots */ G.cam = i;
  camInit = true;
  toast(
    i !== 2 || drone.moved
      ? CAMS[i]
      : document.body.classList.contains('touch')
        ? 'Drone: two fingers move it, pinch for distance'
        : 'Drone: drag to move it, scroll for distance',
  );
  camSign(i);
}
let rise = 0; // how far the drone is held up off the snow, m
export function camera(dt) {
  const s = G.skier,
    p = s.p,
    n = s.n,
    down = Math.atan2(n.x, -n.z),
    steep = clamp((s.slope - 12) / 25, 0, 1);
  let ty = s.speed > 2 ? Math.atan2(s.v.x, -s.v.z) : s.yaw + (Math.abs(wrap(down - s.yaw)) > 1.75 ? 0 : wrap(down - s.yaw) * 0.62 * steep);
  ty = s.yaw + wrap(ty - s.yaw) * 0.8;
  if (camInit) headYaw = ty;
  headYaw = wrap(headYaw + wrap(ty - headYaw) * (1 - Math.exp(-dt * 2.1)));
  const half = Math.atan(Math.tan(cam.fov * 0.00873) * cam.aspect),
    r = 15,
    gx = (base(p.x + r, p.z) - base(p.x - r, p.z)) / 2 / r,
    gz = (base(p.x, p.z + r) - base(p.x, p.z - r)) / 2 / r;
  lookYaw = centre.step(
    dt,
    ty,
    s.speed > 2,
    Math.atan2(-gx, gz),
    Math.hypot(gx, gz),
    G.cam === 2 ? 0.35 : Math.min(0.35, half * 0.5),
    G.cam === 2 ? 1 : clamp(half, 0.3, 1),
    camInit,
  );
  if (G.cam === 0 && !s.rag) lookYaw = wrap(headYaw + wrap(lookYaw - headYaw) * 0.45);
  /* that camera is on his head */ tilt.step(dt, s.speed > 1.5 && !G.home);
  drone.plan(dt, shotAt(), inp.steer);
  if (!dragging()) {
    look.t += dt;
    if (look.t > 2.5 && s.speed > 1.5) {
      const k = Math.exp(-dt * 1.4);
      look.x *= k;
      look.y *= k;
    }
  }
  const LX = look.x + tilt.x,
    LY = clamp(look.y + tilt.y, -1.1, 1.1),
    Y = lookYaw + LX,
    fly = G.cam === 2 && !G.home;
  s.gaze = [fly ? lookYaw : Y, clamp(Math.atan(Math.sin(Y) * gx - Math.cos(Y) * gz) * 0.55, -0.6, 0.3) - (fly ? 0 : LY * 0.85)];
  /* down the slope ahead of him, and wherever the player looks */ const z = G.zoom || 1,
    dirv = y => new V3(Math.sin(y), 0, -Math.cos(y)),
    tan = dir => -(dir.x * n.x + dir.z * n.z) / n.y;
  let want = new V3(),
    at = new V3(),
    fov = 62,
    lag = 8,
    minH = 0.9;
  if (!!s.rag !== falling) {
    falling = !!s.rag;
    if (G.cam === 0 || !falling) camInit = true;
  }
  if (s.rag && G.cam < 2) {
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
  else if (G.cam === 0) {
    const f = dirv(Y),
      g = tan(dirv(lookYaw)),
      hp = s.headPos();
    want
      .copy(hp)
      .addScaledVector(f, -0.5)
      .add(new V3(0, 0.74, 0));
    at.copy(hp)
      .addScaledVector(f, 6)
      .add(new V3(0, clamp(g, -1.1, 0.4) * 3.6 - 2.5 - LY * 6, 0));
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
    minH = 1;
  } else if (G.cam === 1) {
    const f = dirv(Y),
      g = tan(f),
      D = (6.4 + s.speed * 0.07) * z;
    want
      .copy(p)
      .addScaledVector(f, -D)
      .add(new V3(0, -g * D * 0.72 + 2.5 + LY * 4 + s.flex * 0.8, 0));
    at.copy(p)
      .addScaledVector(f, 5)
      .add(new V3(0, clamp(g, -1, 0.5) * 4 + 1.1 + s.flex * 0.8, 0));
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
    cp.lerp(want, k);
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
    ((G.cam < 2 ? -s.lean * 0.14 : 0) + (G.cam ? 0 : -s.lie * s.hs * 0.55) - roll) * Math.min(1, dt * 4);
  cam.rotateZ(roll);
  if (s.speed > 12 && G.cam === 0) {
    const k = (s.speed - 12) * 0.0003;
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k);
  }
  if (G.cam === 0 && !s.rag) {
    cam.rotateX(-s.fold * 0.38);
    cam.rotateZ(-s.sway * 0.5);
  } // the camera is on his head: a hard landing throws it
  if (!fly && s.rattle + s.judder > 0.02 && !s.rag && !s.air) {
    const k = s.rattle * 0.0035 + s.judder * (G.cam ? 0.005 : 0.01);
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k * 0.6);
    cam.rotateZ((Math.random() - 0.5) * k);
  }
  if (!fly && s.shake > 0.02) {
    /* what shakes him does not shake a drone */ const k = s.shake * 0.045;
    cam.rotateX((Math.random() - 0.5) * k);
    cam.rotateY((Math.random() - 0.5) * k);
    cam.rotateZ((Math.random() - 0.5) * k);
  }
  setFov(fov, 0.25);
}
