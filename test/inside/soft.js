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
    f1 = x => (x === undefined ? '-' : x.toFixed(1));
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
    for (const [v, mid] of [
      [7, spm],
      [10, spm],
      [10, steep],
      [13, spm],
    ]) {
      let fell = 0,
        tt = [],
        saved = 0,
        back = 0;
      for (const p of mid) {
        const go = ease => {
          at(p, v);
          let i = 0;
          for (; i < 250 && !s.fall && !s.lost; i++) {
            const e = (ease && s.dive > 0.45) || s.eased;
            if (ease && s.dive > 0.45) s.eased = 1;
            s.step(0.01, { ...K, steer: Math.sin(i / 90) > 0 ? 1 : -1, go: !e, back: e && ease > 1 ? 0.35 : 0 });
          }
          const f = !!s.fall;
          s.eased = 0;
          return [f, i / 100, s.why];
        };
        const a = go(0);
        if (a[0]) {
          fell++;
          tt.push(a[1]);
        }
        if (!go(1)[0]) saved++;
        if (!go(2)[0]) back++;
      }
      o.push(
        `${n} Go held through a turn at ${(v * 3.6).toFixed(0)} km/h${mid === steep ? ' on steep ground' : ''}: goes over ${fell}/${mid.length} after ${f1(med(tt))} s; lets go when half under: stays up ${saved}/${mid.length}; pulls back a little: ${back}/${mid.length}`,
      );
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
  // from firm into deep, over 10, 25 and 50 m
  for (const wide of [10, 25, 50]) {
    const r = [];
    for (const kmh of [20, 30, 40, 50, 60, 70]) {
      const t = [0, 0, 0],
        pk = [];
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
        [{}, { go: true }, { react: 1 }].forEach((m, w) => {
          at(p, kmh / 3.6);
          let top = 0;
          for (let i = 0; i < 900 && !s.fall && !s.lost; i++) {
            const q = (s.p.x - p[0]) * fx + (s.p.z - p[1]) * fz;
            if (q > 25 + wide) break;
            if (q < 18) {
              s.v.setLength(kmh / 3.6);
              s.speed = kmh / 3.6;
            }
            if (m.react && s.dive > 0.15 && !s.eased) s.eased = i + 1;
            const slow = m.react && s.eased && i > s.eased + 35;
            s.step(0.01, { ...K, go: !!m.go, back: slow ? 0.4 : 0 });
            top = Math.max(top, s.dive);
          }
          s.eased = 0;
          if (s.fall) t[w]++;
          if (!w) pk.push(s.fall ? 1 : top);
        });
      }
      r.push(`${kmh}: ${t.join('/')} (${med(pk).toFixed(2)})`);
    }
    o.push(
      `into deep snow over ${wide} m, falls out of ${mid.length} at km/h, hands off/Go held/pulls back .35 s after he feels it (tips under): ${r.join('  ')}`,
    );
  }
  for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = keep[k];
  return o.join('\n');
}
