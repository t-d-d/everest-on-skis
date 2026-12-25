// the other people: planted feet never slide, limbs reach, nobody keeps an arm in the air, and they notice a skier going by
import { crewFrom } from './helpers.js';

export default async function (g) {
  return await (async () => {
    const cr = g.crew,
      s = g.skier,
      sun = { x: 0.5, y: 0.5, z: 0.5 },
      o = [];
    await g.begin('camp2');
    g.busy = true;
    const D = g.T.climb;
    let slip = 0,
      far = 0,
      step = 0;
    for (const p of cr.list.filter(q => q.on && q.v)) {
      let last = null;
      for (let i = 0; i < 900; i++) {
        const a = g.along(p.d, D);
        s.p.set(a[0] + 900, 0, a[1]);
        cr.step(0.033, s, { x: a[0], z: a[1] }, sun, true);
        const q = cr.stride(p),
          F = cr.steps(p);
        if (last)
          for (const k of [0, 1])
            if (q[k] < 0.6 && last.q[k] < q[k] && last.q[k] < 0.6)
              slip = Math.max(slip, Math.hypot(F[k][0] - last.F[k][0], F[k][2] - last.F[k][2]));
        last = { q, F };
        F.forEach((f, k) => {
          const m = p.B[7 + k].matrixWorld.elements,
            c = Math.cos(p.yaw),
            n = Math.sin(p.yaw),
            X = p.g.position.x + (m[12] * c - m[14] * n) * p.size,
            Z = p.g.position.z + (m[14] * c + m[12] * n) * p.size;
          const sh = p.B[5 + k].matrixWorld.elements,
            ex = sh[12] - sh[4] * 0.41,
            ey = sh[13] - sh[5] * 0.41,
            ez = sh[14] - sh[6] * 0.41;
          far = Math.max(far, Math.hypot(ex - m[12], ey - m[13], ez - m[14]));
        });
      }
    }
    o.push('planted foot slides ' + (slip * 100).toFixed(1) + ' cm, leg misses its boot by up to ' + (far * 100).toFixed(1) + ' cm');
    const tally = {},
      run = {},
      max = {};
    let claps = 0,
      T = 0;
    for (const p of cr.list.filter(q => q.on && !q.v && q.am === null && !q.crowd)) {
      for (let i = 0; i < 9000; i++) {
        s.p.set(p.x + 900, 0, p.z);
        cr.step(0.033, s, { x: p.x, z: p.z }, sun, true);
        tally[p.act] = (tally[p.act] || 0) + 1;
        T++;
        const up = [11, 12].some(b => {
          const e = p.B[b].matrixWorld.elements;
          return e[13] - e[5] * 0.26 > 1.55;
        });
        run[p.s] = up && !/drink/.test(p.act) ? (run[p.s] || 0) + 0.033 : 0;
        max[p.s] = Math.max(max[p.s] || 0, run[p.s]);
      }
    }
    o.push(
      'at camp: ' +
        Object.entries(tally)
          .map(([k, v]) => k + ' ' + Math.round((100 * v) / T) + '%')
          .join(', ') +
        ' | longest hand above the shoulder ' +
        Math.max(...Object.values(max)).toFixed(1) +
        ' s',
    );
    const pass = [];
    for (let n = 0; n < 14; n++) {
      crewFrom(true, 0);
      cr.claps.length = 0;
      const ps = cr.list.filter(q => q.on && (n % 2 ? q.v : q.am === null && !q.crowd && !q.v)),
        p = ps[(n >> 1) % ps.length];
      p.keen = Math.random();
      const a = p.v ? g.along(p.d, D) : [p.x, p.z],
        did = new Set();
      let looked = 0,
        c = 0;
      for (let i = 0; i < 300; i++) {
        s.p.set(a[0] - 45 + i * 0.3, g.height(a[0] - 45 + i * 0.3, a[1] + 5, 1), a[1] + 5);
        s.speed = 9;
        s.v.set(9, 0, 0);
        cr.step(0.033, s, s.p, sun, true);
        did.add(p.act);
        const w = Math.atan2(s.p.x - p.g.position.x, -(s.p.z - p.g.position.z)) - p.yaw - p.tw - p.hy;
        if (i > 120 && i < 180) looked += Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) < 0.6;
        c += cr.claps.splice(0).length;
      }
      pass.push(
        (p.v ? 'walker ' : 'camper ') +
          [...did].filter(q => !/idle|hips/.test(q)).join('+') +
          ' claps ' +
          c +
          ' watched ' +
          Math.round(looked / 0.6) +
          '%',
      );
    }
    o.push(...pass);
    return o;
  })();
}
