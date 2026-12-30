// After dark the light of his headlamp goes where his head goes: skiing, looking left, right, up and down, sitting in the snow, and in a fall. In degrees from the way his face points
import * as THREE from 'three';
import { terr } from '/game/tiles.js';
import { cam } from '/game/render.js';
import { sunDir } from '/game/core.js';
import { go } from './helpers.js';

export default async function (g) {
  if (sunDir(20.5)[1] > 0 && sunDir(0)[1] > 0 && sunDir(3)[1] > 0) return 'the sun never sets here, so he needs no headlamp';
  const s = g.skier,
    o = [],
    D = 57.3,
    V = THREE.Vector3;
  g.tilt.step = () => {};
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)) * D,
    turn = v => Math.atan2(v.x, -v.z),
    up = v => Math.asin(v.y) * D;
  const look = (name, inView) => {
    g.hours = 20.5;
    g.sunStep(true);
    g.lights(0.03);
    g.draw(0.001);
    const { uLamp, uLampD } = terr.uniforms,
      beam = uLampD.value,
      face = new V(0, 0, -1).transformDirection(s.head.matrixWorld),
      at = s.head.getWorldPosition(new V()),
      own = beam.clone().transformDirection(s.head.matrixWorld.clone().invert()),
      side = Math.abs(Math.atan2(own.x, -own.z)) * D, // by his own left and right, as his head may be tipped over in a fall
      apart = beam.angleTo(face) * D,
      off = at.distanceTo(new V(uLamp.value.x, uLamp.value.y, uLamp.value.z)),
      view = cam.getWorldDirection(new V()),
      across = Math.abs(wrap(turn(beam) - turn(view)));
    const good = uLamp.value.w > 0.3 && side < 4 && apart < 12 && off < 0.35 && (!inView || across < 25);
    o.push(
      `${good ? '' : 'FAILED '}${name}: the light is ${side.toFixed(0)} to the side of his face, ${(up(beam) - up(face)).toFixed(0)} up, ${off.toFixed(2)} m from his head${inView ? `, ${across.toFixed(0)} from the middle of the view` : ''}`,
    );
  };
  const steps = (n, keys = {}) => {
    for (let i = 0; i < n; i++) {
      g.busy = false;
      for (const q in g.K) g.K[q] = 0;
      Object.assign(g.K, keys);
      g.sim(1 / 30);
    }
  };
  // places on the way down, however short it is, and a stop across the hill, where he sits down
  const end = g.T.line.len - 300,
    on = d => (d < end ? d : Math.round(d % end));
  const stop = (d, c) => {
    go(d, false, c, 0);
    s.yaw = Math.atan2(s.n.x, -s.n.z) + 1.45; // across the hill, where he sits down once he has stopped
    s.fresh = false;
    s.held = true;
    steps(60, { arrowup: 1 });
    steps(30, { ' ': 1 });
  };
  for (const c of [0, 1, 3]) {
    const where = ['from his helmet', 'from behind', , 'from his goggles'][c];
    go(on(1900), false, c, 0);
    g.scale = 0.1;
    g.resize();
    steps(60, { arrowup: 1 });
    look(`${where}, skiing`, true);
    for (const [name, x, y] of [
      ['looking right', 0.9, 0],
      ['looking left', -0.9, 0],
      ['looking up', 0, 0.6],
      ['looking down', 0, -0.4],
    ]) {
      [g.tilt.x, g.tilt.y] = [x, y];
      steps(25, { arrowup: 1 });
      look(`${where}, ${name}`, !y);
    }
    [g.tilt.x, g.tilt.y] = [0, 0];
    // he comes to a stop on a slope he can sit on
    for (let i = 0, d = 1900; i < 60; i++, d += 20) {
      stop(on(d), c);
      if (s.held && s.slope > 21 && s.slope < 45) break;
    }
    for (let i = 0; i < 25 && s.sit < 0.95; i++) steps(10); // as long as he takes to stop, up to eight seconds
    look(`${where}, stopped`);
    if (s.sit < 0.9) o.push('FAILED he should be sitting by now, on ' + s.slope.toFixed(0) + ' degrees, at ' + s.speed.toFixed(1) + ' m/s');
    g.tilt.x = 1.1;
    steps(25);
    look(`${where}, sitting, looking right`);
    g.tilt.x = 0;
  }
  // it does not shake about as he skis
  for (const d of [1900, 2600].map(on)) {
    go(d, false, 0, 0);
    g.scale = 0.1;
    g.resize();
    const was = new V(),
      all = [];
    for (let i = 0; i < 150 && !s.fall; i++) {
      steps(1, { arrowup: 1 });
      if (i < 30) continue;
      g.draw(0.001);
      const b = terr.uniforms.uLampD.value;
      if (i > 30) all.push(b.angleTo(was) * D);
      was.copy(b);
    }
    const most = Math.max(...all);
    o.push(
      `${most < Math.max(1, s.speed * 0.12) && all.length > 60 ? '' : 'FAILED '}skiing at ${(s.speed * 3.6).toFixed(0)} km/h from ${d} m, it moves at most ${most.toFixed(1)} from one picture to the next (${all.length})`,
    );
  }
  go(on(3300), false, 1, 0);
  steps(60, { arrowup: 1 });
  s.crash('You fell', true);
  steps(25);
  look(`in a fall (${s.rag ? 'tumbling' : 'down'})`);
  return o.join('\n');
}
