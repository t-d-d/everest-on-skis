// the people walking down the ridge keep to the trodden path, with their boots on the snow that is drawn there
import { crewFrom } from './helpers.js';

export default async function (g) {
  const camp = g.PLACES.find(p => p.k === 'col'),
    col = g.progress(camp.x, camp.z, g.T.climb).d;
  const c = g.crew,
    s = g.skier,
    THREE = await import('three'),
    T = g.T,
    L = T.climb,
    cam = s.p,
    sun = { x: 0.5, y: 0.5, z: 0.5 },
    o = [],
    path = T.ridge.path,
    V = THREE.Vector3;
  await g.begin('summit');
  const off = (x, z) => {
    let b = 99;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        q = path[i],
        dx = q[0] - a[0],
        dz = q[1] - a[1],
        t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      b = Math.min(b, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return b;
  };
  let track = null;
  s.skin[0].parent.traverse(m => {
    if (m.name === 'trench' && m.geometry && !track) track = m;
  });
  {
    const w = 17,
      at = track.geometry.attributes.position,
      I = [];
    for (let j = 0; j < at.count / w - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = j * w + i;
        I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(at.array, 3));
    G.setIndex(I);
    track = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ side: 2 }));
  }
  const ray = new THREE.Raycaster(),
    D = new V(0, -1, 0);
  const end = (c.path(0), c.wayEnd),
    p = c.list.find(q => q.follows);
  crewFrom(false, 0);
  s.p.set(0, 0, 0);
  const A = [],
    Y = [],
    J = [];
  let prev = null;
  for (let d = 0; d < end - 1; d += 2.3) {
    p.wait = 0;
    p.stops = 0;
    p.go = 99;
    p.d = d;
    c.stride(p);
    const F = c.steps(p);
    cam.set(0, 0, 0);
    for (const f of F) {
      A.push(off(f[0], f[2]));
    }
    if (track) {
      for (const f of F) {
        const st = c.stride(p);
        ray.set(new V(f[0], 9000, f[2]), D);
        const h = ray.intersectObject(track);
        if (h.length) Y.push([d, f[1] - h[0].point.y, F.indexOf(f), st]);
      }
    }
  }
  A.sort((a, b) => a - b);
  const pc = (l, k) => l[Math.min(l.length - 1, (l.length * k) | 0)];
  o.push(
    `Dawa's boots from the middle of the path, ${A.length} steps over ${end.toFixed(0)} m: half within ${(pc(A, 0.5) * 100).toFixed(0)} cm, 95% within ${(pc(A, 0.95) * 100).toFixed(0)}, worst ${(pc(A, 1) * 100).toFixed(0)}`,
  );
  const pl = Y.filter(y => y[3][y[2]] < 0.6)
    .map(y => y[1])
    .sort((a, b) => a - b);
  o.push(
    pl.length
      ? `planted boots against the drawn snow: middle ${(pc(pl, 0.5) * 100).toFixed(0)} cm, from ${(pc(pl, 0.05) * 100).toFixed(0)} to ${(pc(pl, 0.95) * 100).toFixed(0)}`
      : 'drawn path not found',
  );
  {
    let w = 0,
      wf = 0,
      last = null;
    crewFrom(false, 0);
    p.wait = 0;
    p.go = 1e9;
    const cam2 = new V();
    for (let i = 0; i < 1500; i++) {
      const a = g.along(p.d, L);
      cam2.set(a[0], g.height(a[0], a[1], 1), a[1] + 10);
      s.p.set(0, 0, 0);
      p.stops = 0;
      p.go = 1e9;
      c.step(0.033, s, cam2, sun, true);
      const x = p.g.position.clone();
      if (last) {
        w = Math.max(w, x.distanceTo(last) / 0.033);
      }
      last = x;
    }
    o.push(`walking ${p.d.toFixed(0)} m: fastest ${w.toFixed(2)} m/s`);
  }
  {
    crewFrom(false, 0);
    const a = g.along(0, L);
    await g.begin('summit');
    const cm = s.p.clone();
    c.step(0.01, s, cm, sun, false);
    let top = [0, -1, 0];
    for (let x = 1930; x < 1970; x += 0.5)
      for (let z = 780; z < 830; z += 0.5) {
        const y = g.height(x, z, 1);
        if (y > top[1]) top = [x, y, z];
      }
    o.push(
      `the skier starts ${Math.hypot(top[0] - s.p.x, top[2] - s.p.z).toFixed(1)} m from the highest point, ${(top[1] - s.p.y).toFixed(1)} m below it`,
    );
    o.push(`at the start he is ${Math.hypot(p.g.position.x - s.p.x, p.g.position.z - s.p.z).toFixed(1)} m from the skier`);
  }
  {
    const B = [];
    crewFrom(false, 900);
    for (const w of c.list.filter(w => w.on && w.v && w.d < col)) {
      B.push((w.follows ? 'Dawa' : 'climber') + ' ' + w.d.toFixed(0) + ' m down');
    }
    o.push(B.join(', '));
  }
  return o;
}
