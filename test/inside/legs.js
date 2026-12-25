// how his limbs look in a bad fall, measured on the parts as drawn: they should bend at the hip, knee, shoulder and elbow only, and a broken bone should stay the shape it broke in
import { face, start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  const s = g.skier,
    V = s.p.constructor,
    deg = 180 / Math.PI,
    out = [],
    ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * deg;
  const ax = (m, x, y, z) => new V(x, y, z).applyQuaternion(m.quaternion),
    at = (m, y) => new V(0, y, 0).applyQuaternion(m.quaternion).add(m.position),
    pc = (l, q) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * q)] || 0;
  for (const [d, sp] of [
    [600, 6],
    [2050, 8],
    [2050, 14],
    [2050, 22],
    [5000, 9],
    [5000, 18],
  ]) {
    const gap = [],
      wrong = [],
      side = [],
      flex = [],
      boot = [],
      bend = [],
      swing = [],
      back = [],
      out2 = [];
    let snaps = 0,
      jump = [];
    for (let k = 0; k < 4; k++) {
      g.busy = false;
      const a = g.along(d + k * 7),
        b = g.along(d + k * 7 + 14);
      face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])));
      s.rocks.update(s.p);
      for (let i = 0; i < 10; i++) s.step(0.011, g.inp);
      s.held = false;
      s.v.set(Math.sin(s.yaw) * sp, 0, -Math.cos(s.yaw) * sp);
      s.speed = sp;
      s.crash('You fell', true);
      let t = 0,
        n = 0,
        last = {},
        rag = s.rag;
      while (t < 9 && s.rag && !s.lost) {
        s.step(0.011, g.inp);
        t += 0.011;
        s.fx.length = 0;
        if (!s.rag || n++ % 3) continue;
        rag.draw();
        const X = ax(s.hip, 0, -1, 0),
          U = ax(s.torso, 0, 1, 0),
          Fw = new V().crossVectors(U, X).normalize();
        if (ax(s.torso, 0, 0, -1).dot(Fw) < 0) (X.negate(), Fw.negate());
        for (const [set, La, Lb] of [
          ['legs', 0.43, 0.34],
          ['arms', 0.29, 0.27],
        ])
          for (const i of [0, 1]) {
            const M = s[set][i],
              H = s.bits[set][i],
              br = [0, 1].map(j => H[j][0].visible);
            const D = [0, 1].map(j => (br[j] ? [ax(H[j][0], 0, 1, 0), ax(H[j][1], 0, 1, 0)] : [ax(M[j], 0, 1, 0), ax(M[j], 0, 1, 0)])),
              end = br[0] ? at(H[0][1], La / 2) : at(M[0], La / 2),
              top = br[1] ? at(H[1][0], -Lb / 2) : at(M[1], -Lb / 2);
            gap.push(end.distanceTo(top) * 100);
            [0, 1].forEach(j => {
              const q = set + i + j;
              if (br[j]) {
                const c = ang(D[j][0], D[j][1]);
                bend.push(c);
                if (last[q] !== undefined) swing.push(Math.abs(c - last[q]));
                last[q] = c;
              }
            });
            if (set == 'legs') {
              const T = D[0][1],
                S = D[1][0],
                x = X.clone().addScaledVector(T, -X.dot(T)).normalize(),
                f = new V().crossVectors(T.clone().negate(), x),
                fl = ang(T, S);
              flex.push(fl);
              boot.push(ang(D[1][1], ax(s.boots[i].parent === s.fig ? s.boots[i] : s.skis[i], 0, -1, 0)));
              if (!br[0] && !br[1]) {
                wrong.push(Math.max(0, Math.asin(Math.min(1, S.dot(f))) * deg));
                side.push(Math.asin(Math.min(1, Math.max(0, Math.abs(S.dot(x)) - 0.57 * Math.max(0, -S.dot(f))))) * deg);
              }
              back.push(Math.max(0, Math.asin(Math.max(-1, -D[0][0].dot(Fw))) * deg));
              out2.push(Math.asin(Math.min(1, Math.abs(D[0][0].dot(X)))) * deg);
            }
          }
      }
      snaps += rag.snapped;
    }
    const f = l => `${pc(l, 0.5).toFixed(0)}/${pc(l, 0.95).toFixed(0)}/${pc(l, 1).toFixed(0)}`;
    out.push(
      `${d} m, ${sp} m/s, breaks a fall ${snaps / 4} | middle/95%/worst: knee gap cm ${f(gap)} | knee bent forwards ${f(wrong)} sideways ${f(side)} back ${f(flex)} | thigh behind ${f(back)} out ${f(out2)} | boot off shin ${f(boot)} | broken bone angle ${f(bend)}, changes by ${f(swing)} in 1/30 s`,
    );
  }
  s.lost = null;
  return out;
}
