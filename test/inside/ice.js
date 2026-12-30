// Bare ice: how he skis on it. It is set by hand, on real slopes, so firm snow and ice can be compared like for like. Then: is there always a way round it on the line, and does it look and ski from the same map?

export default async function (g) {
  const s = g.skier,
    T = g.T,
    o = [],
    nm = T.nm,
    keep = new Uint8Array(4194304);
  for (let k = 0; k < 4194304; k++) keep[k] = nm[k * 4 + 3];
  const all = v => {
      for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = v;
    },
    wr = a => Math.atan2(Math.sin(a), Math.cos(a)),
    down = () => Math.atan2(s.n.x, -s.n.z),
    I = await import('/game/core.js'),
    { built } = await import('/game/lifts.js');
  const spots = (a, b, n) => {
    const r = [];
    for (let k = 0; k < 9000 && r.length < n; k++) {
      const d = 60 + ((k * 7919) % Math.min(11000, Math.floor(T.line.len) - 200)),
        [x, z] = g.along(d);
      const w = k < 5000 ? 60 : 200, // near the line first, then further out
        X = x + ((k * 37) % (w * 2)) - w,
        Z = z + ((k * 53) % (w * 2)) - w;
      let ok = 1;
      s.place(X, Z, 0);
      const y = down(),
        f = [Math.sin(y), -Math.cos(y)];
      for (let q = 0; q <= 90 && ok; q += 5) {
        s.place(X + f[0] * q, Z + f[1] * q, 0);
        if (
          s.slope < a ||
          s.slope > b ||
          s.stony > 0.02 ||
          I.rockAt(X + f[0] * q, Z + f[1] * q) > 0.15 ||
          I.ridgeRock(X, Z) >= 0 ||
          built.near(s.p, 4).length
        )
          ok = 0;
      }
      if (ok && !r.some(p => Math.hypot(p[0] - X, p[1] - Z) < 60)) r.push([X, Z]);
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
    trav = () => Math.atan2(s.v.x, -s.v.z);
  const flat = spots(4, 9, 8),
    mid = spots(15, 26, 10),
    steep = spots(30, 42, 10);
  o.push(`spots ${flat.length} ${mid.length} ${steep.length}`);
  const bad = [],
    R = {};
  for (const ice of [0, 1]) {
    all(ice ? 0 : 128);
    const n = ice ? 'ICE ' : 'FIRM',
      q = (R[ice] = {});
    {
      const r = [];
      for (const p of mid) {
        at(p, 9);
        const y = trav();
        for (let i = 0; i < 100 && !s.fall; i++) s.step(0.01, { ...K, steer: 0.6 });
        r.push(Math.abs(wr(trav() - y)) * 57.3);
      }
      q.turn = med(r);
      o.push(`${n} a 1 s turn at 32 km/h changes his way by ${f1(q.turn)} deg`);
    }
    for (const [a, S] of [
      ['15-26', mid],
      ['30-42', steep],
    ]) {
      const h = [],
        w = [],
        e = [];
      let f = 0,
        f2 = 0;
      for (const p of S) {
        at(p, 8);
        let d = 0,
          i = 0;
        for (; i < 500 && !s.held && !s.fall; i++) {
          s.step(0.01, { ...K, stop: true });
          d += s.speed * 0.01;
        }
        if (s.fall && s.why !== 'The rocks threw you' && s.speed < 16) f++; // rocks he slides into are not the fault of Stop, nor is what comes of the speed he picks up on ice too steep to stop on
        h.push(d);
        e.push(s.speed * 3.6);
        at(p, 3);
        for (i = 0; i < 400 && !s.fall; i++) s.step(0.01, { ...K, go: true });
        if (s.fall) f2++;
        w.push(s.speed * 3.6);
      }
      q['stop' + a] = med(h);
      q.fell = (q.fell || 0) + f;
      o.push(
        `${n} ${a} deg: Stop from 29 km/h for 5 s: slides ${f1(q['stop' + a])} m, then ${f1(med(e))} km/h, fell ${f}; 4 s straight down: ${f1(med(w))} km/h, fell ${f2}`,
      );
      q.straight = (q.straight || 0) + f2;
    }
    {
      const r = [];
      for (const [v, st] of [
        [5, 1],
        [8, 0.4],
        [8, 1],
        [12, 0.4],
        [12, 1],
      ]) {
        let f = 0,
          tt = [],
          sv = 0;
        for (const p of v === 5 ? flat : mid) {
          at(p, v);
          let i = 0;
          for (; i < 200 && !s.fall; i++) s.step(0.01, { ...K, steer: st });
          if (s.fall) {
            f++;
            tt.push(i / 100);
          }
          at(p, v);
          for (i = 0; i < 250 && !s.fall; i++)
            s.step(0.01, {
              ...K,
              steer: s.balance.out > 0.45 ? 0 : st,
              stop: s.balance.out > 0.45 || (s.sv = s.balance.out > 0.45 || (i && s.sv)),
            });
          s.sv = 0;
          if (!s.fall) sv++;
        }
        q[v + '/' + st] = f;
        q['sv' + v + '/' + st] = sv;
        r.push(`${(v * 3.6).toFixed(0)} km/h steer ${st}: ${f} after ${f1(med(tt))} s, Stop saves ${sv}`);
      }
      o.push(`${n} held turn for 2 s, falls of ${mid.length} (18 km/h: on gentle ground, of ${flat.length}): ${r.join(' | ')}`);
    }
    {
      const r = [];
      for (const p of flat) {
        at(p, 6);
        let d = 0;
        for (let i = 0; i < 1500 && !s.held && s.speed > 0.15; i++) {
          s.step(0.01, { ...K });
          d += s.speed * 0.01;
        }
        r.push(d);
      }
      o.push(`${n} gentle ground: coasting in at 22 km/h he runs ${f1(med(r))} m`);
    }
    {
      let sl = 0,
        h = 0;
      for (const p of steep) {
        s.endFall?.();
        s.lost = null;
        s.place(p[0], p[1], 0);
        for (let i = 0; i < 200; i++) s.step(0.01, { ...K });
        if (!s.held) sl++;
      }
      o.push(`${n} put down on steep ground and left alone: slid off ${sl}/${steep.length}`);
      if (sl) bad.push('slid off when left alone');
    }
  }
  // Patches of it, as on a real mountain, 30 m of ice and 30 m of firm snow by turns. Sliding on ice with his skis across his way does him no harm: it is where the ice begins and ends under a turn that he is thrown
  {
    const { n, res } = { n: 2048, res: 8 },
      wide = Math.max(1, Math.round(30 / res)),
      falls = (v, steer) => {
        let f = 0,
          runs = 0;
        for (const p of mid)
          for (const way of [-1, 1])
            for (const late of [0, 30, 60, 90]) {
              // each a little later in his turns, so that he meets the edges of the ice at every point of one
              at(p, v);
              for (let i = 0; i < 350 && !s.fall && !s.lost; i++)
                s.step(0.01, { ...K, steer: way * steer * ((i + late) % 220 < 110 ? 1 : -1) });
              runs++;
              if (s.fall && !/rock|control/i.test(s.why)) f++;
            }
        return f / runs;
      };
    for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = (Math.floor((k % n) / wide) + Math.floor(k / n / wide)) % 2 ? 0 : 128;
    const v = 12,
      l = [0, 0.35, 1].map(st => falls(v, st));
    o.push(
      `over patches of ice, 43 km/h, for 3.5 s: he falls in ${l.map((q, i) => Math.round(q * 100) + '% ' + ['straight on', 'in easy turns', 'in hard turns'][i]).join(', ')}`,
    );
    if (l[0] > 0.05) bad.push('straight over patches fell');
    if (l[1] > 0.6) bad.push('an easy turn over patches should hold about as often as not'); // on the bumpiest mountain; on Everest he falls in a third
    if (l[2] < 0.3 || l[2] < l[1]) bad.push('a hard turn over patches should often throw him, and more than an easy one');
  }
  for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = keep[k];
  if (R[1].turn > R[0].turn * 0.6) bad.push('turns too well on ice');
  if (R[1]['stop15-26'] < R[0]['stop15-26'] * 1.8) bad.push('stops too well on ice');
  if (R[1].fell) bad.push('Stop made him fall');
  if (R[1].straight > R[0].straight) bad.push('straight over it fell');
  if (R[1]['5/1'] > 0.2 * flat.length) bad.push('a slow turn should not fall');
  if (R[1]['sv12/1'] < 0.8 * mid.length) bad.push('Stop should save him');
  // along the line: how much ice, the longest stretch, and whether snow can be reached within 25 m either side
  {
    let tot = 0,
      run = 0,
      top = 0,
      none = 0;
    for (let d = 0; d < T.line.len; d += 2) {
      const [x, z] = g.along(d),
        [a, b] = g.along(d + 4),
        l = Math.hypot(a - x, b - z) || 1,
        i = I.slickAt(x, z) > 0.5;
      if (!i) {
        run = 0;
        continue;
      }
      tot += 2;
      run += 2;
      top = Math.max(top, run);
      let w = 0;
      for (let q = -25; q <= 25; q += 2.5) if (I.slickAt(x - ((b - z) / l) * q, z + ((a - x) / l) * q) < 0.2) w++;
      if (!w) none++;
    }
    o.push(`on the line: ${tot} m of ice in ${(T.line.len / 1000).toFixed(1)} km, longest ${top} m, no snow beside it at ${none} places`);
    if (none || top > 90) bad.push('no way round');
    if (tot < 100) o.push('LOOK: hardly any ice on the line. Is that meant?');
    let up = 0;
    for (let d = 0; d < 900; d += 2) {
      const [x, z] = g.along(d);
      if (T.ridge && I.ownAt(x, z) > 0.5 && I.slickAt(x, z) > 0.1) up++;
    }
    if (up) bad.push('ice on the summit ridge');
  }
  // from far off: where there is ice and nowhere else, faint, and with few hard edges (from none to all in one square, 8 m). The patches themselves have over 30%
  if ((await import('/game/day.js')).SNOW.ice) {
    const { farIce } = await import('/game/maps.js'),
      t0 = performance.now(),
      f = farIce(),
      ms = performance.now() - t0,
      n = 2048;
    let on = 0,
      sum = 0,
      stray = 0,
      steps = 0,
      hard = 0;
    for (let j = 20; j < n - 20; j++)
      for (let i = 20; i < n - 20; i++) {
        const k = j * n + i;
        if (keep[k] < 40) {
          on++;
          sum += f[k];
        }
        if (!f[k]) continue;
        steps++;
        if (Math.abs(f[k] - f[k + 1]) > 200 || Math.abs(f[k] - f[k + n]) > 200) hard++;
        let near = false;
        for (let v = -8; v < 9 && !near; v += 1) for (let u = -8; u < 9; u += 1) if (keep[k + v * n + u] < 128) near = true;
        if (!near) stray++;
      }
    const mean = sum / on / 255;
    o.push(
      `from far off: ${(mean * 100).toFixed(0)}% as strong where there is ice, hard edges ${((hard / steps) * 100).toFixed(2)}%, made in ${ms.toFixed(0)} ms`,
    );
    if (mean < 0.4 || mean > 0.95) bad.push('ice too faint or too strong from far off');
    if (stray) bad.push('ice from far off where there is none');
    if (hard / steps > 0.08) bad.push('hard edges from far off');
  }
  o.push(bad.length ? 'FAILED: ' + bad.join('; ') : 'all good');
  return o.join('\n');
}
