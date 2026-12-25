// how he stands: tall on gentle ground, lower on steep and fast, boots always on the skis, knees never locked or folded, no sudden jumps
import { face, start } from './helpers.js';

export default async function (g) {
  await g.begin(start('balcony'));
  g.busy = true;
  const s = g.skier,
    o = [],
    V = s.p.constructor,
    flat = [];
  for (let d = 20; d < g.T.line.len - 60; d += 40) {
    const a = g.along(d),
      b = g.along(d + 14);
    flat.push([a, b, Math.atan((g.height(a[0], a[1], 2) - g.height(b[0], b[1], 2)) / 14) * 57.3]);
  }
  const bins = [
    [2, 10],
    [14, 20],
    [26, 34],
    [35, 48],
  ];
  for (const [lo, hi] of bins)
    for (const [sp, go, held] of [
      [0, 0, 1],
      [8, 1, 0],
      [18, 1, 0],
    ]) {
      let n = 0,
        knee = [180, 0],
        crouch = 0,
        gap = 0,
        hip = 0;
      for (const q of flat.filter(q => q[2] > lo && q[2] < hi).slice(0, 14)) {
        const [a, b] = q;
        for (const tw of [0, 1.2, -1.2])
          for (const st of [0, 0.8]) {
            face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])) + tw);
            s.slope = q[2];
            s.speed = sp;
            for (let i = 0; i < 40; i++) {
              s.held = !!held;
              s.poseVars(0.08, sp, st * !held, { go: !!go, back: 0, steer: st });
            }
            s.held = !!held;
            s.pose(false);
            n++;
            crouch += s.crouch;
            hip += s.hip.position.y;
            s.legs.forEach((l, i) => {
              const ax = m => new V(0, 1, 0).applyQuaternion(m.quaternion),
                k = 180 - ax(l[0]).angleTo(ax(l[1])) * 57.3;
              knee = [Math.min(knee[0], k), Math.max(knee[1], k)];
              const an = l[1].position.clone().addScaledVector(ax(l[1]), 0.17),
                f = new V(0, 0.28, 0.045).applyEuler(s.skis[i].rotation).add(s.skis[i].position);
              gap = Math.max(gap, an.distanceTo(f));
            });
          }
      }
      if (n)
        o.push(
          lo +
            '-' +
            hi +
            ' deg, ' +
            (held ? 'stopped' : (sp * 3.6).toFixed(0) + ' km/h') +
            ': crouch ' +
            (crouch / n).toFixed(2) +
            ' hips ' +
            (hip / n).toFixed(2) +
            ' m, knee ' +
            knee.map(x => x.toFixed(0)).join('-') +
            ' deg, boot gap ' +
            (gap * 100).toFixed(1) +
            ' cm',
        );
    }
  // sitting down, lying back and everything between: the boots stay joined on
  let gap = 0;
  for (const [a, b, m] of flat.filter(q => q[2] > 5 && q[2] < 48).slice(0, 40))
    for (const tw of [1.57, -1.57, 0.6])
      for (const [si, li] of [
        [0.3, 0],
        [0.6, 0],
        [1, 0],
        [1, 0.4],
        [1, 1],
      ]) {
        face(a[0], a[1], Math.atan2(b[0] - a[0], -(b[1] - a[1])) + tw);
        s.slope = m;
        s.held = true;
        s.poseVars(0.08, 0, 0, { go: false, back: 0, steer: 0 });
        s.sit = si;
        s.lie = li;
        s.pose(false);
        s.legs.forEach((l, i) => {
          const an = l[1].position.clone().addScaledVector(new V(0, 1, 0).applyQuaternion(l[1].quaternion), 0.17),
            f = new V(0, 0.28, 0.045).applyEuler(s.skis[i].rotation).add(s.skis[i].position);
          gap = Math.max(gap, an.distanceTo(f));
        });
      }
  o.push('sitting and lying, boot gap ' + (gap * 100).toFixed(1) + ' cm');
  s.sit = s.lie = 0;
  return o;
}
