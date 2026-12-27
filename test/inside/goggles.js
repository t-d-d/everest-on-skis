// The view from inside his goggles: his gloves and skis are in it and his own head is not, the horizon stays nearly level, and it is steadier than the head cam
import { go } from './helpers.js';
import { recover } from '/game/flow.js';
import { cam } from '/game/render.js';

export default async function (g) {
  const s = g.skier,
    V = s.p.constructor,
    o = [],
    say = (good, text) => o.push((good ? '' : 'FAILED ') + text),
    steps = (n, keys, each) => {
      for (let i = 0; i < n && !s.fall; i++) {
        g.busy = false;
        for (const q in g.K) g.K[q] = 0;
        Object.assign(g.K, keys);
        g.sim(1 / 60);
        each?.();
      }
    };
  g.tilt.step = () => {};
  g.tilt.x = g.tilt.y = 0;
  const seen = m => {
    const q = m.getWorldPosition(new V()),
      z = q.clone().applyMatrix4(cam.matrixWorldInverse).z;
    q.project(cam);
    return z < 0 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.05;
  };
  // on the open slope, skiing straight
  go(1900, false, 3, 0);
  g.scale = 0.1;
  g.resize();
  steps(45, { arrowup: 1 });
  let hands = 0,
    n = 0,
    tilted = 0,
    far = 0,
    under = 9;
  steps(120, { arrowup: 1 }, () => {
    cam.updateMatrixWorld();
    n++;
    hands += s.arms.some(a => seen(a[2]));
    tilted = Math.max(tilted, Math.abs(Math.asin(new V(1, 0, 0).transformDirection(cam.matrixWorld).y)) * 57.3);
    far = Math.max(far, cam.position.distanceTo(s.head.getWorldPosition(new V())));
    under = Math.min(under, cam.position.y - g.height(cam.position.x, cam.position.z, 1));
  });
  say(s.inside.value === 2, 'his own head and chest are left out');
  for (const way of ['arrowright', 'arrowleft', 'arrowright'])
    steps(45, { arrowup: 1, [way]: 1 }, () => {
      cam.updateMatrixWorld();
      tilted = Math.max(tilted, Math.abs(Math.asin(new V(1, 0, 0).transformDirection(cam.matrixWorld).y)) * 57.3);
    });
  say(hands / n > 0.8, `a glove is in the picture ${((hands / n) * 100).toFixed(0)}% of the time`);
  say(tilted < 12, `the horizon tips at most ${tilted.toFixed(0)} degrees, in hard turns`);
  say(far < 0.45 && under > 0.5, `the camera stays within ${far.toFixed(2)} m of his head, at least ${under.toFixed(1)} m above the snow`);
  // as steady as it should be over bumps: how much the direction jumps about from one picture to the next
  const jumpy = c => {
    go(1900, false, c, 0);
    g.scale = 0.1;
    g.resize();
    steps(60, { arrowup: 1 });
    let a = null,
      b = null,
      sum = 0,
      k = 0;
    steps(150, { arrowup: 1 }, () => {
      const v = cam.getWorldDirection(new V());
      if (a && b) {
        sum += v.clone().add(a).addScaledVector(b, -2).length() * 57.3;
        k++;
      }
      a = b;
      b = v;
    });
    return sum / k;
  };
  const [head, eyes] = [jumpy(0), jumpy(3)];
  say(eyes < head * 0.75, `shakes ${eyes.toFixed(3)} degrees a picture, the head cam ${head.toFixed(3)}`);
  // a big fall is seen from outside, and then it is back in his goggles
  s.crash('You fell', true);
  for (let i = 0; i < 60; i++) g.sim(1 / 60);
  say(s.inside.value === 0 && cam.position.distanceTo(s.p) > 1.5, `a fall is seen from ${cam.position.distanceTo(s.p).toFixed(1)} m away`);
  recover();
  g.sim(1 / 60);
  say(s.inside.value === 2 && cam.position.distanceTo(s.head.getWorldPosition(new V())) < 0.5, 'and once he is up, from his goggles again');
  // the other views are as they were
  g.setCam(0);
  g.sim(1 / 60);
  say(s.inside.value === 0, 'from the head cam his head is there');
  return o.join('\n');
}
