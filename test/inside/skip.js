// A tap skips the rest of a fall. Not in the first moment, and not with the thumb that was steering when he fell
import { go } from './helpers.js';
import { recover } from '/game/flow.js';
import { G } from '/game/state.js';

export default async function (g) {
  const s = g.skier,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text),
    cv = document.querySelector('canvas'),
    rest = ms => new Promise(r => setTimeout(r, ms)),
    ev = (type, x) => cv.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 50, pointerId: 5 })),
    tap = async () => {
      ev('pointerdown', 50);
      await rest(40);
      ev('pointerup', 50);
    },
    // the game going on by itself, until this is so. Says how long that took
    until = async (what, most) => {
      const t = performance.now();
      while (!what() && performance.now() - t < most) {
        g.sim(1 / 60);
        await rest(14);
      }
      return (performance.now() - t) / 1000;
    },
    fell = (hard, v = 9) => {
      go(3300, false, 0, 0);
      g.scale = 0.1;
      g.resize();
      s.v.set(Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
      s.speed = v;
      g.sim(1 / 60);
      s.crash('You fell', hard);
    },
    up = () => !s.fall && !s.lost && !g.busy && g.fade > 0.99;
  localStorage.removeItem('skips');
  fell(true);
  const whole = await until(up, 20000);
  fell(true);
  await until(() => G.downT > 0.3, 3000);
  await tap();
  say(s.fall && !s.lost, 'too soon, he goes on falling');
  await until(() => G.downT > 1.3, 3000);
  say(document.getElementById('toast').textContent === 'Click to skip', 'it says that he can skip it');
  await tap();
  const cut = await until(up, 12000);
  say(cut < 1.8 && whole > cut * 2, `a big fall: up ${cut.toFixed(1)} s after the tap, the whole of it takes ${whole.toFixed(1)}`);
  say(g.stats.falls === 1, 'it counts as a fall');
  // a thumb that is still steering when he falls, and lets go
  ev('pointerdown', 50);
  fell(true);
  await until(() => G.downT > 1.2, 3000);
  ev('pointerup', 50);
  await rest(30);
  say(s.fall && !s.lost, 'letting go of the snow does nothing');
  // a tap once he is lying still, or while the picture is dark
  await until(() => g.busy, 15000);
  await tap();
  const end = await until(up, 9000);
  say(end < 1.6, `a tap at the end of it: up ${end.toFixed(1)} s later`);
  // a small one, from which he gets up by himself
  let small = 0;
  for (const v of [6, 5, 4]) {
    fell(false, v);
    if (s.rag) continue;
    small = 1;
    await until(() => G.downT > 1, 3000);
    if (!s.fall || s.rag) continue;
    await tap();
    const t = await until(up, 9000);
    say(t < 1.3 && s.speed < 1, `a small fall at ${v} m/s: up ${t.toFixed(1)} s after the tap, ${s.speed.toFixed(1)} m/s`);
    small = 2;
    break;
  }
  if (small < 2) o.push('FAILED there was no small fall to try');
  // later falls take as long as they did, with no hint now that he knows
  fell(true);
  await until(() => G.downT > 1.5, 3000);
  say(localStorage.getItem('skips') === '9' && !s.lost, 'the next fall is not skipped by itself');
  recover();
  return o.join('\n');
}
