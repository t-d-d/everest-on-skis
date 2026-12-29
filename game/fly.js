// The flight that opens the game. It begins where the picture you see while it loads was taken from, so that the picture itself starts to move: in to the top, round behind it, over it, down above the line, and round to where the start screen looks from. After going from one descent to another it is a short one, from the picture straight to the start screen.
// It is worked out from the mountain and the line, so every descent has one. A descent that starts from another top says which in view.over: {x, z, alt}. Or it can set its own flight in view.fly: [seconds, x, height, z, then the spot it looks at: x, height, z], one for each bend.
import { MOUNTAIN, DAY } from './day.js';
import { G } from './state.js';
import { along, height, T } from './core.js';
import { cam, V3, setFov } from './render.js';
import { clamp, lerp, ss, wrap } from './math.js';
import { overview, VIEW, LENS } from './overview.js';
import { settle } from './tiles.js';
import { hud, fade } from './hud.js';
import { $ } from './dom.js';

const top = DAY.view.over ?? MOUNTAIN.top, // what it flies over
  N = 240, // pieces the way is cut into, to keep it clear of the ground
  CLEAR = 90, // metres
  FROM = DAY.cover ?? MOUNTAIN.cover; // where the picture was taken: the way it lies from the top (0 north, 90 east), how far off, how far above the top, how far above the top it looks, and how many degrees wide it is
const IN = 750, // metres: how near he comes on the way round
  SHORT = 5.5; // seconds
let F = null;

// seconds, where from, what at
function bends(end, back, short) {
  const a0 = FROM.from / 57.3,
    peak = new V3(top.x, top.alt + FROM.at, top.z),
    first = new V3(top.x + Math.sin(a0) * FROM.away, top.alt + FROM.up, top.z - Math.cos(a0) * FROM.away);
  if (short) return [[0, first, peak]];
  if (DAY.view.fly) return DAY.view.fly.map(([t, ...p]) => [t, new V3(...p.slice(0, 3)), new V3(...p.slice(3))]);
  const out = new V3(end.x - VIEW.menu[0], 0, end.z - VIEW.menu[2]).normalize(), // the side the start screen looks from
    side = new V3(-out.z, 0, out.x),
    from = (o, s, y) => new V3(top.x, top.alt + y, top.z).addScaledVector(out, o).addScaledVector(side, s),
    line = (f, up) => {
      const [x, z] = along(T.line.len * f);
      return new V3(x, height(x, z, 8) + up, z);
    };
  const low = line(0.16, 420).addScaledVector(out, 500),
    far = line(0.55, 0),
    turn = line(0.42, 1300).addScaledVector(out, 1900),
    // half way round he looks out level across the valley, not down at the snow under him
    across = far.clone().sub(low).setY(0).normalize().add(back.clone().setY(0).normalize()).setY(0).normalize().setY(-0.22);
  // round to the back of it by the shorter way, closing in, with the top in view all the while. The back is where he then looks straight over it, down the line
  const lie = v => Math.atan2(v.clone().sub(peak).dot(side), v.clone().sub(peak).dot(out)),
    down = line(0.3, 0),
    at0 = lie(first),
    left = wrap(lie(down) + Math.PI - at0),
    n = Math.max(3, Math.round(Math.abs(left) / 0.22)),
    t = 2.8 + 1.1 * Math.abs(left), // seconds
    P = [],
    round = (a, r, y) => from(Math.cos(a) * r, Math.sin(a) * r, y);
  for (let i = 0; i <= n; i++) {
    const s = 1.5 * (i / n) ** 1.6 - 0.5 * (i / n) ** 3.2, // slowly at first, and not in full swing at the end
      h = s ** 0.6;
    P.push([
      (t * i) / n,
      round(at0 + left * s, FROM.away * (IN / FROM.away) ** h, lerp(FROM.up, 90, h)),
      from(0, 0, lerp(FROM.at, -60, h)),
    ]);
  }
  return [
    ...P,
    [t + 2.5, round(at0 + left, 90, 95), down],
    [t + 5.6, low, far],
    [t + 8.9, turn, turn.clone().addScaledVector(across, 1000)],
  ];
}
// a smooth curve through values v at times t
function curve(t, v) {
  const n = t.length - 1,
    m = v.map((_, i) => (i === 0 || i === n ? 0 : (v[i + 1] - v[i - 1]) / (t[i + 1] - t[i - 1])));
  return x => {
    let i = 0;
    while (i < n - 1 && x > t[i + 1]) i++;
    const h = t[i + 1] - t[i],
      u = clamp((x - t[i]) / h, 0, 1),
      a = u * u,
      b = a * u;
    return (2 * b - 3 * a + 1) * v[i] + (b - 2 * a + u) * h * m[i] + (3 * a - 2 * b) * v[i + 1] + (b - a) * h * m[i + 1];
  };
}
// the lens the picture was taken with, as the page shows it: it fills the screen, and what does not fit is cut off
function lensOf() {
  const [w, h] = [innerWidth, innerHeight];
  return w < h ? FROM.wide / 1.25 : Math.atan((Math.tan(FROM.wide / 114.6) * h) / w) * 114.6; // setFov widens it on an upright screen
}
function plan(short) {
  overview(0); // the last picture of the flight is the first of the start screen
  const end = cam.position.clone(),
    d1 = cam.getWorldDirection(new V3()),
    B = bends(end, d1, short),
    t = [...B.map(b => b[0]), B.at(-1)[0] + (short ? SHORT : 5)],
    P = [...B.map(b => b[1]), end],
    D = [...B.map(b => b[2].clone().sub(b[1]).normalize()), d1],
    yaw = D.map(d => Math.atan2(d.x, -d.z));
  for (let i = 1; i < yaw.length; i++)
    while (Math.abs(yaw[i] - yaw[i - 1]) > Math.PI) yaw[i] += yaw[i] < yaw[i - 1] ? 2 * Math.PI : -2 * Math.PI;
  F = {
    t: 0,
    len: t.at(-1),
    x: curve(
      t,
      P.map(p => p.x),
    ),
    y: curve(
      t,
      P.map(p => p.y),
    ),
    z: curve(
      t,
      P.map(p => p.z),
    ),
    yaw: curve(t, yaw),
    pitch: curve(
      t,
      D.map(d => Math.asin(d.y)),
    ),
  };
  // rise early and gently over what is in the way
  const need = Array.from({ length: N + 1 }, (_, i) => {
      const s = (F.len * i) / N,
        x = F.x(s),
        z = F.z(s);
      return Math.max(0, height(x, z, 8) + CLEAR * Math.min(1, (F.len - s) / 2) - F.y(s));
    }),
    wide = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - 12), i + 13)));
  F.lift = wide.map((_, i) => {
    let s = 0;
    for (let k = -12; k <= 12; k++) s += wide[clamp(i + k, 0, N)];
    return (s / 25) * (i === N ? 0 : 1) * Math.min(1, (N - i) / 24);
  });
}
export function flyCam(dt) {
  if (G.state === 'fly') F.t = Math.min(F.len, F.t + dt);
  const s = F.t,
    q = (s / F.len) * N,
    i = Math.min(N - 1, Math.floor(q)),
    yaw = F.yaw(s),
    pitch = F.pitch(s);
  cam.position.set(F.x(s), F.y(s) + lerp(F.lift[i], F.lift[i + 1], q - i), F.z(s));
  cam.up.set(0, 1, 0);
  cam.lookAt(
    cam.position.x + Math.sin(yaw) * Math.cos(pitch) * 100,
    cam.position.y + Math.sin(pitch) * 100,
    cam.position.z - Math.cos(yaw) * Math.cos(pitch) * 100,
  );
  const mid = F.len > SHORT ? 50 : LENS;
  setFov(lerp(lerp(lensOf(), mid, ss(0, Math.min(4, F.len), s)), LENS, ss(F.len - 5, F.len, s)), 25);
  if (G.state === 'fly' && s >= F.len) land();
}
let land = () => {};
// waits for a tap, because no browser lets a page make a sound before one; then flies. Ends at the start screen
export async function opening(sound, short) {
  plan(short);
  G.state = 'wait';
  hud();
  flyCam(0);
  settle(60);
  $('load').classList.add('ready');
  if (!short) await tapped();
  sound?.();
  $('load').classList.add('gone');
  G.state = 'fly';
  hud();
  await new Promise(r => (land = r));
  land = () => {};
}
const tapped = () =>
  new Promise(go => {
    const on = e => {
      if (e.type === 'keydown' && (e.repeat || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return;
      removeEventListener('pointerup', on, true);
      removeEventListener('keydown', on, true);
      e.stopPropagation(); // this one begins it. The next one skips it
      go();
    };
    addEventListener('pointerup', on, true);
    addEventListener('keydown', on, true);
  });
export function flySkip() {
  if (G.state !== 'fly' || F.over) return;
  F.over = true;
  fade(0, 200).then(() => {
    land();
    fade(1, 700);
  });
}
// for the tests
export const flight = () => F;
