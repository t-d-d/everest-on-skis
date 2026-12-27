// The trees: they stand clear of the pistes, lifts and buildings, are drawn near and far, never hide him from the camera, and he cannot ski through one
import { face, go } from './helpers.js';
const g = window.__g;
export default async () => {
  const { T, height } = await import('/game/core.js'),
    { trees, treesStep } = await import('/game/trees.js'),
    { scene, cam, cv } = await import('/game/render.js'),
    bad = [];
  if (!T.woods) return { bad: ['no trees here'] };
  const all = Array.from({ length: trees.n }, (_, i) => trees.at.subarray(i * 7, i * 7 + 7)),
    by = new Map(),
    key = (x, z) => Math.round(x / 8) + '/' + Math.round(z / 8);
  all.forEach(t => by.set(key(t[0], t[2]), [...(by.get(key(t[0], t[2])) ?? []), t]));
  const close = (x, z) => {
    let d = 1e9,
      q;
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const t of by.get(key(x + i * 8, z + j * 8)) ?? []) {
          const l = Math.hypot(t[0] - x, t[2] - z);
          if (l < d) [d, q] = [l, t];
        }
    return [d, q];
  };
  const tall = all.map(t => t[3]).sort((a, b) => a - b);
  if (trees.n < 1000 || tall[0] < 1.5 || tall.at(-1) > 60) bad.push(`${trees.n} trees, from ${tall[0]} to ${tall.at(-1)} m`);
  for (const t of all) {
    const up = t[1] - height(t[0], t[2], 1);
    if (up > -0.1 || up < -1.5) {
      bad.push(`a tree ${up.toFixed(1)} m above the snow at ${Math.round(t[0])}, ${Math.round(t[2])}`);
      break;
    }
  }
  // along something, every 2 m: how close the closest tree comes
  const along = (p, name, least) => {
    let d = 1e9,
      at;
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n,
          z = a[1] + ((b[1] - a[1]) * k) / n,
          [l] = close(x, z);
        if (l < d) [d, at] = [l, [x, z]];
      }
    }
    if (d < least) bad.push(`a tree ${d.toFixed(1)} m from ${name} at ${at.map(Math.round)}`);
    return d;
  };
  for (const p of T.pistes ?? []) along(p.pts ?? p.p, p.name ?? p.k, 4.5);
  for (const l of T.built?.lifts ?? []) along(l.at, l.kind, 6);
  for (const h of T.built?.houses ?? []) along([...h.roof, h.roof[0]], h.look, 0.5);
  for (const w of T.built?.rails ?? [])
    along(
      Array.from({ length: w.at.length / 3 }, (_, i) => w.at.slice(i * 3, i * 3 + 2)),
      'the railway',
      3,
    );
  if (!T.pistes) along(T.line.pts, 'the way down', 2.5);

  // straight at a trunk, and past the same one
  const s = g.skier,
    stand = async (x, z, yaw) => {
      go(1400, false, 1, 0);
      face(x, z, yaw);
    },
    alone = t =>
      ![-1, 0, 1].some(i =>
        [-1, 0, 1].some(j => by.get(key(t[0] + i * 8, t[2] + j * 8))?.some(o => o !== t && Math.hypot(o[0] - t[0], o[2] - t[2]) < 8)),
      ),
    lone = all.filter(t => t[3] > 12 && alone(t)).slice(0, 400),
    ways = Array.from({ length: 16 }, (_, i) => [Math.sin((i * Math.PI) / 8), Math.cos((i * Math.PI) / 8)]);
  let best = [1e9];
  for (const t of lone)
    for (const [dx, dz] of ways) {
      const steps = [-6, -4, -2, 0, 2].map(r => height(t[0] + dx * r, t[2] + dz * r, 1)),
        falls = steps.slice(1).map((h, i) => steps[i] - h),
        across = Math.abs(height(t[0] - dz * 3, t[2] + dx * 3, 1) - height(t[0] + dz * 3, t[2] - dx * 3, 1)) / 6, // or he drifts past it
        rough = Math.max(...falls) - Math.min(...falls) + Math.abs((steps[0] - steps[4]) / 8 - 0.3) * 4 + across * 8;
      if (rough < best[0]) best = [rough, t, dx, dz];
    }
  const [, t, dx, dz] = best;
  const run = aside => {
    stand(t[0] - dx * 6 - dz * aside, t[2] - dz * 6 + dx * aside, Math.atan2(dx, -dz));
    s.v.set(dx * 12, 0, dz * 12);
    s.held = false;
    s.why = '';
    let why = '',
      by = -9;
    for (let i = 0; i < 150 && !why && by < 2; i++) {
      g.busy = false;
      g.sim(1 / 60);
      why = s.why || s.lost || '';
      by = (s.p.x - t[0]) * dx + (s.p.z - t[2]) * dz;
    }
    return [why, by];
  };
  const [hit, how] = run(0),
    [miss] = run(1.6);
  if (hit !== 'You hit a tree') bad.push(`straight at a tree: ${hit || 'nothing happened'}, ${how.toFixed(1)} m past it`);
  if (miss) bad.push(`1.6 m to the side of a tree: ${miss}`);

  // what is drawn: with him behind a tree, looking from the other side
  const c = Object.assign(document.createElement('canvas'), { width: 60, height: 60 }).getContext('2d', { willReadFrequently: true }),
    ours = scene.children.filter(m => m.geometry?.attributes.as),
    look = on => {
      for (const m of ours) m.material.visible = on;
      g.draw(0.001);
      c.drawImage(cv, 0, 0, 60, 60);
      return c.getImageData(0, 0, 60, 60).data;
    },
    apart = (a, b, x0, x1) => {
      let d = 0,
        n = 0;
      for (let y = x0; y < x1; y++)
        for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++, n++) d += Math.abs(a[(y * 60 + x) * 4 + k] - b[(y * 60 + x) * 4 + k]);
      return d / n;
    };
  g.manual = true;
  stand(t[0] + dx * 9, t[2] + dz * 9, Math.atan2(dx, -dz));
  for (let i = 0; i < 3; i++) g.frame(0.02);
  const from = [t[0] - dx * 12, 0, t[2] - dz * 12];
  from[1] = height(from[0], from[2], 1) + 5;
  const aim = (fov, side) => {
    if (side) cam.position.set(t[0] - dz * 25, t[1] + 12, t[2] + dx * 25);
    else cam.position.set(...from);
    if (side) cam.lookAt(t[0], t[1] + 9, t[2]);
    else cam.lookAt(s.p.x, s.p.y + 1, s.p.z);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    treesStep();
  };
  aim(60);
  // four shapes with needles and four without: each kind there is needs all of its own
  const shapes = [...new Set(ours.map(m => m.material))].map(k => ours.filter(m => m.visible && m.material === k).length);
  if (shapes.length % 4 || shapes.slice(0, 4).some(n => !n)) bad.push(`squares drawn in each of the shapes: ${shapes}`);
  const both = (fov, side) => {
    aim(fov, side);
    const a = look(true);
    aim(fov, side);
    return [a, look(false)];
  };
  const round = apart(...both(60, true), 20, 40),
    him = apart(...both(9), 29, 31); // so close that he fills the middle
  look(true);
  if (round < 10) bad.push(`the trees change the picture by only ${round.toFixed(1)}`);
  if (him > 6) bad.push(`a tree hides him from the camera: ${him.toFixed(1)}`);
  return { bad, n: trees.n, shapes, hit, round: +round.toFixed(1), him: +him.toFixed(1) };
};
