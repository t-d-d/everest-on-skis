// skiing across a slope: body upright and not square to the hill, hips in towards the hill, uphill leg bent more than the downhill one, shins in line with the boots, and turning smoothly from one side to the other
import { face, start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  g.busy = true;
  const { normal } = await import('/game/core.js'),
    s = g.skier,
    o = [],
    V = s.p.constructor,
    U = new V(0, 1, 0),
    D = 57.3,
    spots = [];
  for (let d = 20; d < g.T.line.len - 60; d += 25)
    for (const e of [0, 25, -25]) {
      const a = g.along(d),
        x = a[0] + e,
        z = a[1],
        q = normal(x, z, 1.3),
        q2 = normal(x, z, 5);
      if (Math.abs(q.y - q2.y) < 0.05) spots.push([x, z, Math.acos(q.y) * D, Math.atan2(q.x, -q.z)]);
    }
  const look = () => {
    s.pose(false);
    const W = m => m.getWorldPosition(new V()),
      n = new V(s.n.x, s.n.y, s.n.z),
      hill = new V(-n.x, 0, -n.z).normalize(),
      head = W(s.head),
      hip = W(s.hip),
      feet = W(s.skis[0]).add(W(s.skis[1])).multiplyScalar(0.5),
      lat = (a, b) => {
        const d = b.clone().sub(a);
        return Math.atan2(d.dot(hill), d.y) * D;
      },
      ax = m => U.clone().applyQuaternion(m.quaternion),
      knee = s.legs.map(l => 180 - ax(l[0]).angleTo(ax(l[1])) * D),
      up = new V(0, 1, 0).applyQuaternion(s.g.quaternion.clone().invert()).x > 0 ? 1 : 0;
    const boot = Math.max(
      ...s.legs.map((l, i) => {
        const a = ax(l[1]).negate(),
          b = new V(0, 1, 0).applyEuler(s.skis[i].rotation);
        return Math.abs(Math.atan2(a.x, a.y) - Math.atan2(b.x, b.y)) * D;
      }),
    );
    return {
      body: lat(hip, head),
      all: lat(feet, head),
      legs: lat(feet, hip),
      up: knee[up],
      dn: knee[1 - up],
      boot,
      cam: s.headPos().distanceTo(head),
      pole: Math.min(
        ...s.poles.map(q => {
          const t = q.localToWorld(new V(0, -1.07, 0));
          return t.sub(s.p).dot(n);
        }),
      ),
      hh: hip.sub(feet).dot(n),
    };
  };
  for (const [nm, held, sp] of [
    ['standing', 1, 0],
    ['20 km/h', 0, 5.5],
    ['50 km/h', 0, 14],
  ])
    for (const [lo, hi] of [
      [8, 16],
      [20, 28],
      [32, 38],
      [42, 50],
    ]) {
      const m = [];
      for (const q of spots.filter(q => q[2] > lo && q[2] < hi).slice(0, 12))
        for (const w of [1.5, -1.5]) {
          face(q[0], q[1], q[3] + w);
          s.slope = q[2];
          s.speed = sp;
          s.slip = 0;
          for (let i = 0; i < 40; i++) {
            s.held = !!held;
            s.poseVars(0.08, sp, 0, { go: false, back: 0, steer: 0 });
          }
          s.held = !!held;
          m.push(look());
        }
      if (m.length) {
        const a = k => (m.reduce((t, q) => t + q[k], 0) / m.length).toFixed(0);
        o.push(
          `${nm}, ${lo}-${hi} deg (${m.length}): from upright, + is into the hill: hips to head ${a('body')}, feet to hips ${a('legs')}, feet to head ${a('all')} | knee uphill ${a('up')} downhill ${a('dn')} | shin off boot ${Math.max(...m.map(q => q.boot)).toFixed(0)}, hips ${(m.reduce((t, q) => t + q.hh, 0) / m.length).toFixed(2)} m off the snow, helmet camera within ${(Math.max(...m.map(q => q.cam)) * 100).toFixed(0)} cm of his head, lowest pole tip ${(Math.min(...m.map(q => q.pole)) * 100).toFixed(0)} cm`,
        );
      }
    }
  {
    let jump = 0,
      low = 9;
    const q = spots.find(q => q[2] > 34 && q[2] < 40);
    face(q[0], q[1], q[3]);
    s.held = false;
    s.speed = 10;
    s.slope = q[2];
    let p = null,
      p2 = null,
      jit = 0;
    for (let i = 0; i < 40; i++) s.poseVars(0.08, 10, 0, { go: false, back: 0, steer: 0 });
    for (let i = 0; i <= 120; i++) {
      const st = Math.cos((i / 120) * Math.PI * 2);
      s.yaw = q[3] + 1.5 * Math.sin((i / 120) * Math.PI * 2);
      s.poseVars(0.025, 10, st, { go: false, back: 0, steer: st });
      s.pose(false);
      const h = s.head.getWorldPosition(new V()).sub(s.p),
        y = s.hip.getWorldPosition(new V()).sub(s.p);
      low = Math.min(low, y.dot(s.n));
      if (p) jump = Math.max(jump, h.distanceTo(p));
      p = h;
      const b = [...s.poles.map(q => q.localToWorld(new V(0, -1.07, 0)).sub(s.p)), ...s.legs.map(l => l.knee.clone())];
      if (p2 && p2.p2)
        b.forEach((q, j) => {
          jit = Math.max(jit, q.clone().add(p2.p2[j]).addScaledVector(p2.b[j], -2).length());
        });
      p2 = { b, p2: p2 && p2.b };
    }
    o.push(
      `linked turns on ${q[2].toFixed(0)} deg: head moves at most ${(jump * 100).toFixed(1)} cm in 1/40 s, hips never under ${low.toFixed(2)} m, knees and pole tips: sharpest change ${(jit * 100).toFixed(1)} cm`,
    );
  }
  {
    let jit = 0,
      a = null,
      b = null;
    const q = spots.find(q => q[2] > 30 && q[2] < 36);
    for (const w of [1.5, -1.5]) {
      face(q[0], q[1], q[3] + w);
      s.held = true;
      s.slope = q[2];
      a = b = null;
      for (let i = 0; i <= 80; i++) {
        s.sit = 1 - Math.abs(i / 40 - 1);
        s.pose(false);
        const c = [s.head, s.hip, ...s.poles].map(m => m.getWorldPosition(new V()));
        if (b)
          c.forEach((v, j) => {
            jit = Math.max(jit, v.clone().add(b[j]).addScaledVector(a[j], -2).length());
          });
        b = a;
        a = c;
      }
    }
    s.sit = 0;
    o.push(`sitting down and getting up: sharpest change ${(jit * 100).toFixed(1)} cm in 1/40 s`);
  }
  return o;
}
