// the overhanging snow on the summit ridge: he stands on just the snow that is drawn, falls off its edge and not through it, and too far out it breaks off and takes him along

export default async function (g) {
  const c = await import('/game/core.js'),
    THREE = await import('three'),
    s = g.skier,
    o = [];
  await g.begin('summit');
  const C = c.T.corn,
    inp = { steer: 0, go: false, back: 0, stop: false },
    w = C.w,
    N = C.n;
  s.rocks.list = [];
  s.rocks.update = () => {};
  const full = () => {
    const I = [];
    for (let j = 0; j < N - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const q = j * w + i;
        I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1);
      }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(C.P.slice(), 3));
    m.setIndex(I);
    return new THREE.Mesh(m, new THREE.MeshBasicMaterial({ side: 2 }));
  };
  const ray = new THREE.Raycaster(),
    D = new THREE.Vector3(0, -1, 0),
    M = full(),
    drawn = (x, z) => {
      ray.set(new THREE.Vector3(x, 9000, z), D);
      const h = ray.intersectObject(M);
      return h.length ? h[0].point.y : -1e9;
    };
  const rows = [];
  for (let i = 10; i < N - 10; i += 9) if (C.reach[i] > 0.9) rows.push(i);
  const spot = (i, a) => [C.L[i][0] + C.dir[i][0] * a, C.L[i][2] + C.dir[i][1] * a];
  {
    const e = [];
    let air = 0;
    for (const i of rows)
      for (const f of [-1, 0.2, 0.4, 0.6, 0.8, 0.93]) {
        const a = f < 0 ? f : f * C.reach[i],
          [x, z] = spot(i, a),
          t = drawn(x, z);
        if (t < 0) continue;
        const y = c.floor(x, z);
        e.push(Math.abs(y - Math.max(t, c.height(x, z, 1))));
        air = Math.max(air, y - c.height(x, z, 1));
      }
    e.sort((a, b) => a - b);
    o.push(
      `where he stands and where the snow is drawn differ by ${(e[e.length >> 1] * 100).toFixed(0)} cm, 95% ${(e[(e.length * 0.95) | 0] * 100).toFixed(0)}, worst ${(e[e.length - 1] * 100).toFixed(0)} cm, of ${e.length} places; up to ${air.toFixed(1)} m of air below`,
    );
  }
  const load = C.load.bind(C);
  for (const [n, sp, brk] of [
    ['walking pace, snow that holds', 1.5, false],
    ['12 km/h, snow that holds', 3.4, false],
    ['30 km/h, snow that holds', 8.3, false],
    ['walking pace', 1.5, true],
    ['12 km/h', 3.4, true],
  ]) {
    let thru = 0,
      off = 0,
      broke = 0,
      crack = 0,
      worst = 0,
      drop = [],
      n0 = 0;
    C.load = brk ? load : () => '';
    for (const i of rows) {
      C.reset();
      g.busy = false;
      const [x, z] = spot(i, -2.2),
        y = Math.atan2(C.dir[i][0], -C.dir[i][1]);
      s.place(x, z, y);
      s.yaw = y;
      s.aim = null;
      s.held = false;
      const d = C.dir[i];
      n0++;
      let done = 0;
      const R = C.reach[i];
      let cr = 0;
      for (let k = 0; k < 500 && !done; k++) {
        s.v.x = d[0] * sp;
        s.v.z = d[1] * sp;
        s.speed = sp;
        s.yaw = y;
        const was = s.p.clone();
        s.step(0.011, inp);
        if (s.fx.some(q => q[0] === 'crack') && !cr) {
          cr = 1;
          crack++;
        }
        s.fx.length = 0;
        if (s.fall || s.lost) {
          if (C.off[i]) broke++;
          done = 1;
          break;
        }
        const h = C.near(s.p.x, s.p.z);
        if (!h) break;
        const t = C.at(s.p.x, s.p.z);
        if (t && h.a > 0.15 && h.a < h.reach - 0.05) {
          const u = t.top - s.p.y;
          worst = Math.max(worst, u);
          if (u > 0.3) {
            thru++;
            done = 1;
          }
        }
        if (h.a > h.reach + 0.3) {
          off++;
          let q = 0;
          const y0 = s.p.y;
          while (q++ < 300 && !s.fall && !s.lost && s.air) s.step(0.011, inp);
          drop.push(y0 - s.p.y);
          done = 1;
        }
      }
    }
    o.push(
      `${n}: ${n0} places, fell through ${thru}, went off the edge ${off}${drop.length ? ` (drop ${Math.min(...drop).toFixed(1)}-${Math.max(...drop).toFixed(1)} m)` : ''}, cracked ${crack}, broke ${broke}, lowest ${(worst * 100).toFixed(0)} cm below the snow`,
    );
  }
  C.load = load;
  {
    const t = [];
    for (const f of [0.2, 0.4, 0.6, 0.9]) {
      let br = 0;
      const L = [];
      for (const i of rows) {
        C.reset();
        const [x, z] = spot(i, f * C.reach[i]);
        s.place(x, z, 0);
        s.held = true;
        s.fresh = true;
        let k = 0;
        for (; k < 900 && !s.fall; k++) {
          const h = C.near(x, z);
          const r = C.load(0.011, h.i, f);
          if (r === 'broke') {
            br++;
            L.push(k * 0.011);
            break;
          }
        }
      }
      L.sort((a, b) => a - b);
      t.push(`${f * 100}% out: breaks at ${br} of ${rows.length}${br ? `, after ${L[0].toFixed(1)}-${L[L.length - 1].toFixed(1)} s` : ''}`);
    }
    o.push('standing on it for 10 s: ' + t.join('; '));
  }
  {
    C.reset();
    const i = rows[rows.length >> 1],
      P0 = C.P.slice();
    C.snap(i);
    const nb = C.blocks.length,
      lost = C.off.reduce((a, b) => a + b, 0);
    let t = 0;
    while ((C.blocks.length || C.bits.length) && t < 20) {
      C.step(0.03);
      t += 0.03;
    }
    C.reset();
    let same = 1;
    for (let k = 0; k < P0.length; k++) if (P0[k] !== C.P[k]) same = 0;
    o.push(
      `one break: ${(lost * 0.8).toFixed(1)} m of edge in ${nb} blocks, gone after ${t.toFixed(1)} s, whole again on a new run: ${!!same}`,
    );
  }
  {
    const t0 = performance.now();
    let k = 0;
    for (let r = 0; r < 40; r++)
      for (const i of rows) {
        const [x, z] = spot(i, 0.5);
        c.floor(x, z);
        k++;
      }
    const a = (performance.now() - t0) / k;
    const t1 = performance.now();
    for (let r = 0; r < 40; r++)
      for (const i of rows) {
        const [x, z] = spot(i, 0.5);
        c.height(x, z, 1);
      }
    o.push(
      `a look at the ground takes ${(a * 1000).toFixed(1)} us there, ${(((performance.now() - t1) / k) * 1000).toFixed(1)} without the overhang`,
    );
  }
  s.lost = null;
  return o;
}
