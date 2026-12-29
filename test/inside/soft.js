// Deep snow: how he skis in it. The depth is set by hand, on real slopes, so firm (0) and deep (.8) can be compared like for like

export default async function (g) {
  {
    const c = g.T.nc;
    for (let k = 3; k < c.length; k += 4) c[k] = 0;
  }
  /* no crust: that has its own test */ const s = g.skier,
    T = g.T,
    V = s.p.constructor,
    o = [],
    nm = T.nm,
    keep = new Uint8Array(4194304);
  for (let k = 0; k < 4194304; k++) keep[k] = nm[k * 4 + 3];
  const all = v => {
      for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = 128 + v * 127;
    },
    wr = a => Math.atan2(Math.sin(a), Math.cos(a)),
    down = () => Math.atan2(s.n.x, -s.n.z);
  const long = Math.min(11000, Math.floor(g.PLACES.at(-1).d) - 60);
  const spots = (a, b, n) => {
    const r = [];
    for (let k = 0; k < 9000 && r.length < n; k++) {
      const d = 60 + ((k * 7919) % long),
        [x, z] = g.along(d);
      const w = k < 5000 ? 60 : 200, // near the line first, then further out
        X = x + ((k * 37) % (w * 2)) - w,
        Z = z + ((k * 53) % (w * 2)) - w;
      let ok = 1;
      s.place(X, Z, 0);
      const y = down(),
        f = [Math.sin(y), -Math.cos(y)];
      for (let q = 0; q <= 90 && ok; q += 15) {
        s.place(X + f[0] * q, Z + f[1] * q, 0);
        if (s.slope < a || s.slope > b || s.stony > 0.02 || g.rockAt?.(X + f[0] * q, Z + f[1] * q) > 0.2) ok = 0;
        g.height(s.p.x, s.p.z, 1);
        if (g.out?.carve) ok = 0;
      }
      if (ok && !r.some(p => Math.hypot(p[0] - X, p[1] - Z) < 80)) r.push([X, Z]);
    }
    return r;
  };
  const at = ([x, z], v, yo = 0) => {
      s.endFall?.();
      s.lost = null;
      s.place(x, z, 0);
      const y = down() + yo;
      s.held = false;
      s.yaw = y;
      s.aim = null;
      s.v.set(Math.sin(y) * v, 0, -Math.cos(y) * v);
      s.speed = v;
    },
    K = { steer: 0, go: false, back: 0, stop: false },
    med = a => a.sort((x, y) => x - y)[a.length >> 1],
    f1 = x => (x === undefined ? '-' : x.toFixed(1)),
    say = (good, t) => o.push((good ? '' : 'FAILED ') + t),
    stops = {};
  const flat = spots(5, 9, 10),
    spm = spots(16, 26, 12),
    mid = spm,
    steep = spots(30, 40, 12);
  o.push(`spots ${flat.length} ${mid.length} ${steep.length}`);
  for (const so of [0, 0.8]) {
    all(so);
    const n = so ? 'DEEP' : 'FIRM';
    {
      const r = [],
        e = [];
      for (const p of flat) {
        at(p, 6);
        let d = 0;
        for (let i = 0; i < 1500 && !s.held && s.speed > 0.15; i++) {
          s.step(0.01, { ...K });
          d += s.speed * 0.01;
        }
        r.push(d);
        at(p, 1);
        for (let i = 0; i < 600; i++) s.step(0.01, { ...K, go: true });
        e.push(s.speed * 3.6);
      }
      o.push(`${n} gentle ground: coasting in at 22 km/h he runs ${f1(med(r))} m; pushing for 6 s gets him to ${f1(med(e))} km/h`);
    }
    for (const [nm2, S] of [
      ['20 deg', mid],
      ['35 deg', steep],
    ]) {
      const r = [],
        h = [];
      for (const p of S) {
        at(p, 3);
        for (let i = 0; i < 500 && !s.fall; i++) s.step(0.01, { ...K, go: true });
        r.push(s.speed * 3.6);
      }
      for (const p of S) {
        at(p, 12);
        let d = 0,
          i = 0;
        for (; i < 900 && !s.held && !s.fall && s.speed > 0.4; i++) {
          s.step(0.01, { ...K, stop: true });
          d += s.speed * 0.01;
        }
        h.push(s.fall ? 999 : d);
      }
      stops[n + nm2] = med(h);
      o.push(
        `${n} ${nm2}: 5 s straight down with Go: ${f1(med(r))} km/h; Stop from 43 km/h takes ${f1(med(h))} m, fell ${h.filter(x => x > 900).length}`,
      );
    }
    {
      const r = [];
      for (const v of [2, 6, 10, 15]) {
        at(mid[0], v);
        for (let i = 0; i < 60; i++) {
          s.v.setLength(v);
          s.speed = v;
          s.step(0.01, { ...K });
        }
        r.push(
          `${(v * 3.6).toFixed(0)} km/h ${(s.sink * 100).toFixed(0)} cm, tips ${s.tip >= 0 ? 'up' : 'down'} ${(Math.sin(s.tip) * 100 - s.sink * 100 + 9).toFixed(0)}`,
        );
      }
      o.push(`${n} skis under the snow at: ${r.join(' | ')}`);
    }
    {
      const r = [];
      for (const p of mid) {
        at(p, 9);
        const y = s.yaw;
        for (let i = 0; i < 100 && !s.fall; i++) s.step(0.01, { ...K, steer: 1 });
        r.push(Math.abs(wr(s.yaw - y)) * 57.3);
      }
      o.push(`${n} full steer for 1 s at 32 km/h turns him ${f1(med(r))} deg`);
    }
    // full turns from side to side, his weight never thrown: he may come round wide, but it does not trip him, in deep snow no more than on firm
    for (const go of [true, false]) {
      const why = [];
      let n1 = 0;
      for (const v of [7, 10, 13, 15])
        for (const p of mid) {
          at(p, v);
          for (let i = 0; i < 250 && !s.fall && !s.lost; i++) s.step(0.01, { ...K, steer: Math.sin(i / 90) > 0 ? 1 : -1, go });
          n1++;
          if (s.fall) why.push(s.why);
        }
      const trips = why.filter(w => /edge/.test(w)).length;
      say(trips <= n1 * 0.03, `${n} full turns ${go ? 'on his edges' : 'in the middle'} at 25 to 54 km/h: tripped ${trips} of ${n1}`);
    }
    {
      let f = 0,
        w = [];
      for (const p of mid) {
        at(p, 11);
        for (let i = 0; i < 300 && !s.fall; i++) s.step(0.01, { ...K, go: true });
        if (s.fall) f++;
        w.push(s.speed * 3.6);
      }
      o.push(`${n} Go held straight for 3 s from 40 km/h: fell ${f}/${mid.length}, now ${f1(med(w))} km/h`);
    }
  }
  for (const q of ['20 deg', '35 deg'])
    say(stops['DEEP' + q] < stops['FIRM' + q] && stops['DEEP' + q] > 3.5, `deep snow stops him sooner than firm, but never dead, on ${q}`);
  // from firm into deep, over 10, 25 and 50 m
  for (const wide of [10, 25, 50]) {
    const r = [],
      whys = [];
    let tripped = 0;
    for (const kmh of [20, 30, 40, 50, 60, 70]) {
      const t = [0, 0];
      for (const p of mid) {
        at(p, 1);
        const y = down(),
          fx = Math.sin(y),
          fz = -Math.cos(y),
          i0 = Math.round((p[0] + 8192) / 8),
          j0 = Math.round((p[1] + 8192) / 8);
        for (let j = j0 - 22; j < j0 + 22; j++)
          for (let i = i0 - 22; i < i0 + 22; i++) {
            const q = ((i + 0.5) * 8 - 8192 - p[0]) * fx + ((j + 0.5) * 8 - 8192 - p[1]) * fz;
            nm[(j * 2048 + i) * 4 + 3] = 128 + 127 * 0.8 * Math.max(0, Math.min(1, (q - 20) / wide));
          }
        [{}, { go: true }].forEach((m, w) => {
          at(p, kmh / 3.6);
          for (let i = 0; i < 900 && !s.fall && !s.lost; i++) {
            const q = (s.p.x - p[0]) * fx + (s.p.z - p[1]) * fz;
            if (q > 25 + wide || s.slope > 50) break; // a cliff beyond is another matter
            if (q < 18) {
              s.v.setLength(kmh / 3.6);
              s.speed = kmh / 3.6;
            }
            s.step(0.01, { ...K, ...m });
          }
          if (s.fall && !/rock/i.test(s.why ?? '')) {
            t[w]++;
            whys.push(s.why ?? '?');
          }
        });
      }
      r.push(`${kmh}: ${t.join('/')}`);
      tripped += whys.filter(w => /edge|crust/.test(w)).length;
    }
    say(
      !tripped,
      `straight into deep snow over ${wide} m, falls out of ${mid.length} at km/h, hands off/a little forward: ${r.join('  ')} ${[...new Set(whys)]}`,
    );
  }
  for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = keep[k];
  return o.join('\n');
}
