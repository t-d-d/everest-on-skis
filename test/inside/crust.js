// Breakable crust: how he skis on it. It is set by hand, on real slopes, so firm snow and crust can be compared like for like. Then: is there always a way round it on the line? DAY=morrison for the north side

export default async function (g) {
  return await (async () => {
    const s = g.skier,
      T = g.T,
      o = [],
      nm = T.nm,
      nc = T.nc,
      I = await import('/game/core.js'),
      { built } = await import('/game/lifts.js'),
      keep = new Uint8Array(4194304),
      kc = new Uint8Array(262144);
    for (let k = 0; k < 4194304; k++) keep[k] = nm[k * 4 + 3];
    for (let k = 0; k < 262144; k++) kc[k] = nc[k * 4 + 3];
    const all = v => {
        for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = v ? 172 : 128;
        for (let k = 0; k < 262144; k++) nc[k * 4 + 3] = v ? 255 : 0;
      },
      down = () => Math.atan2(s.n.x, -s.n.z),
      bad = [],
      R = {};
    const spots = (a, b, n) => {
      const r = [];
      for (let k = 0; k < 9000 && r.length < n; k++) {
        const d = 60 + ((k * 7919) % Math.min(11000, T.line.len - 200)),
          [x, z] = g.along(d),
          X = x + ((k * 37) % 120) - 60,
          Z = z + ((k * 53) % 120) - 60;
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
    const at = ([x, z], v) => {
        s.endFall?.();
        s.lost = null;
        s.place(x, z, 0);
        const y = down();
        s.held = false;
        s.yaw = y;
        s.aim = null;
        s.v.set(Math.sin(y) * v, 0, -Math.cos(y) * v);
        s.speed = v;
        s.fx.length = 0;
      },
      K = { steer: 0, go: false, back: 0, stop: false },
      med = a => a.sort((x, y) => x - y)[a.length >> 1],
      f1 = x => (x === undefined ? '-' : x.toFixed(2));
    const ski = (p, v, secs, f) => {
      at(p, v);
      let br = 0,
        creak = 0,
        first = 0,
        d = 0,
        top = 0;
      for (let i = 0; i < secs * 100 && !s.fall && !s.lost && !(s.held && i > 5); i++) {
        const w = s.through;
        s.step(0.01, { ...K, ...f(i / 100, first ? i / 100 - first : 0, creak ? i / 100 - creak : 0) });
        d += s.speed * 0.01;
        top = Math.max(top, s.dive);
        if (s.fx.some(q => q[0] === 'creak') && !creak) creak = i / 100 + 0.001;
        if (s.through && !w) {
          br++;
          first ||= i / 100 + 0.001;
        }
        s.fx.length = 0;
      }
      return {
        br,
        creak,
        first,
        d,
        top,
        fell: !!s.fall && !/rocks/.test(s.why), // rocks have nothing to do with it
        why: s.why,
        end: s.speed * 3.6,
        through: s.through,
      };
    };
    // a mountain may have no slope that is so even for so long: then the nearest to it
    const find = (a, b) => {
        for (let k = 0; k < 6; k++) {
          const r = spots(a - k, b + k, 10);
          if (r.length) {
            if (k) o.push(`no even slope of ${a} to ${b}°, so one of ${a - k} to ${b + k}°`);
            return r;
          }
        }
        return [];
      },
      mid = find(15, 26),
      steep = find(30, 42),
      run = (S, v, t, f) => S.map(p => ski(p, v, t, f)),
      sum = (a, k) => a.filter(q => q[k]).length,
      say = (n, a) =>
        o.push(
          `${n}: broke ${sum(a, 'br')}/${a.length} after ${f1(med(a.filter(q => q.br).map(q => q.first)))} s, creak ${f1(med(a.filter(q => q.br && q.creak).map(q => q.first - q.creak)))} s before, fell ${sum(a, 'fell')}, most under ${f1(Math.max(...a.map(q => q.top)))}, ${f1(med(a.map(q => q.d)))} m, then ${f1(med(a.map(q => q.end)))} km/h`,
        );
    const zig = k => t => ({ steer: Math.sin(t * 2.2) > 0 ? k : -k, go: true });
    for (const c of [0, 1]) {
      all(c);
      const n = c ? 'CRUST' : 'FIRM ',
        q = (R[c] = {});
      o.push(`${n} spots ${mid.length} ${steep.length}`);
      for (const [S, l] of [
        [mid, '15-26'],
        [steep, '30-42'],
      ]) {
        say(`${n} ${l} straight, 40 km/h, 3 s`, (q['str' + l] = run(S, 11, 3, () => ({}))));
        say(`${n} ${l} gentle turns .45, 32 km/h`, (q['gen' + l] = run(S, 9, 3, zig(0.45))));
      }
      for (const v of [4, 6, 9, 12.5]) {
        say(`${n} hard turn held 3 s, ${(v * 3.6).toFixed(0)} km/h`, (q['hard' + v] = run(mid, v, 3, () => ({ steer: 1, go: true }))));
        say(
          `${n} lets go .4 s after it breaks, ${(v * 3.6).toFixed(0)} km/h`,
          (q['ease' + v] = run(mid, v, 3, (t, b) => (b > 0.4 ? {} : { steer: 1, go: true }))),
        );
      }
      say(`${n} full thumb left and right, 32 km/h, 6 s`, (q.zig = run(mid, 9, 6, zig(1))));
      say(`${n} full thumb left and right, 40 km/h, 6 s`, (q.zig3 = run(mid, 11, 6, zig(1))));
      say(`${n} full thumb left and right, 22 km/h, 6 s`, (q.zig2 = run(mid, 6, 6, zig(1))));
      say(`${n} lets go at the creak, 32 km/h`, (q.creak = run(mid, 9, 3, (t, b, k) => (k > 0.25 ? {} : { steer: 1, go: true }))));
      say(`${n} lets go at the creak, 45 km/h`, (q.creak3 = run(mid, 12.5, 3, (t, b, k) => (k > 0.25 ? {} : { steer: 1, go: true }))));
      say(`${n} full brake, 40 km/h`, (q.jam = run(mid, 11, 3, () => ({ back: 1 }))));
      for (const [S, l] of [
        [mid, '15-26'],
        [steep, '30-42'],
      ])
        say(`${n} ${l} Stop from 43 km/h, 6 s`, (q['stop' + l] = run(S, 12, 6, () => ({ stop: true }))));
    }
    {
      const a = ski(mid[0], 9, 3, () => ({ steer: 1, go: true })),
        b = ski(mid[0], 9, 3, () => ({ steer: 1, go: true }));
      if (a.first !== b.first) bad.push('the same turn breaks it at a different time');
    }
    {
      at(mid[0], 9);
      let up = 0;
      for (let i = 0; i < 600; i++) {
        s.step(0.01, { ...K, steer: i < 120 ? 1 : 0 });
        if (i > 120 && !s.through && !up) up = i / 100;
      }
      o.push(`eases off at 1.2 s: back on top at ${up} s, under the snow ${(s.sink * 100).toFixed(0)} cm by then`);
      if (!up) bad.push('never comes up again');
    }
    {
      for (const p of steep) {
        s.endFall?.();
        s.lost = null;
        s.place(p[0], p[1], 0);
        for (let i = 0; i < 200; i++) s.step(0.01, { ...K });
        if (!s.held) {
          bad.push('slid off when left alone');
          break;
        }
      }
    }
    {
      /* ragged edges: crust that comes and goes every few metres over even soft snow must not trip him up */ for (
        let k = 0;
        k < 4194304;
        k++
      )
        nm[k * 4 + 3] = 168;
      for (let k = 0; k < 262144; k++) nc[k * 4 + 3] = 120;
      let edge = 0,
        f = 0,
        cr = 0;
      for (const p of [...mid, ...steep].slice(0, 6))
        for (const y of [-0.35, 0, 0.35]) {
          at(p, 12.5);
          s.yaw += y;
          s.v.applyAxisAngle(new s.p.constructor(0, 1, 0), -y);
          let l = s.crust > 0.5,
            broke = false;
          for (let i = 0; i < 350 && !s.fall && !s.lost; i++) {
            s.step(0.01, { ...K, steer: Math.sin(i / 45) * 0.4 });
            const c = s.crust > 0.5;
            broke ||= s.through > 0.5;
            if (c !== l) {
              cr++;
              l = c;
            }
          }
          if (s.fall && !broke && /tips|crust|edge|did not/i.test(s.why)) f++; // broken through by a landing, it may well throw him: that is not its edge
        }
      o.push(`in and out over ragged edges at 45 km/h: ${cr} crossings, they threw him ${f} times`);
      if (f) bad.push('the edge of a crust trips him up');
      if (cr < 10) bad.push('the edge test crosses no edges');
    }
    for (let k = 0; k < 4194304; k++) nm[k * 4 + 3] = keep[k];
    for (let k = 0; k < 262144; k++) nc[k * 4 + 3] = kc[k];
    const C = R[1],
      F = R[0];
    for (const l of ['15-26', '30-42']) {
      if (sum(C['gen' + l], 'br') > 1) bad.push('gentle turns broke it');
      if (sum(C['str' + l], 'br') > 2) bad.push('running straight broke it');
      if (sum(C['stop' + l], 'fell')) bad.push('Stop made him fall');
      if (med(C['stop' + l].map(q => q.d)) > med(F['stop' + l].map(q => q.d)) * 1.15) bad.push('Stop is weaker on it');
      if (sum(C['gen' + l], 'fell') > sum(F['gen' + l], 'fell') + 1 || sum(C['str' + l], 'fell') > sum(F['str' + l], 'fell') + 1)
        // one more is chance: in a sharp hollow he presses hard enough to break it straight on
        bad.push('fell without forcing it');
    }
    if (sum(C.hard9, 'br') < mid.length) bad.push('a hard turn should break it');
    const { MOUNTAIN } = await import(new URL('/game/day.js', location.href).href);
    // a mountain to jump on forgives it
    if (!MOUNTAIN.freestyle && sum(C['hard12.5'], 'fell') < mid.length * 0.75) bad.push('forcing it at speed should end in a fall');
    if (sum(C.hard4, 'fell')) bad.push('a slow turn should not fall');
    for (const v of [4, 6, 9])
      // any faster, it has to be at the creak: once it breaks there is no time left
      if (sum(C['ease' + v], 'fell') > sum(F['ease' + v], 'fell') + mid.length * 0.2) bad.push('easing off should save him at ' + v);
    // in a hollow it can break before he has had the quarter of a second to ease off: that is not for the creak to save. It must be the odd one
    const late = C.creak3.filter(q => q.br && q.first - q.creak < 0.25);
    if (late.length > mid.length / 3) bad.push('it breaks too soon after the creak');
    if (
      sum(
        C.creak3.filter(q => !late.includes(q)),
        'fell',
      ) > sum(F.creak3, 'fell')
    )
      bad.push('easing off at the creak should save him at 45 km/h');
    if (sum(C.creak, 'br')) bad.push('easing off at the creak should save the crust');
    {
      let tot = 0,
        len = 0,
        top = 0,
        none = 0;
      for (let d = 0; d < T.line.len; d += 2) {
        const [x, z] = g.along(d),
          [a, b] = g.along(d + 4),
          l = Math.hypot(a - x, b - z) || 1;
        if (I.crustAt(x, z) < 0.5) {
          len = 0;
          continue;
        }
        tot += 2;
        len += 2;
        top = Math.max(top, len);
        let w = 0;
        for (let q = -30; q <= 30; q += 2.5) if (I.crustAt(x - ((b - z) / l) * q, z + ((a - x) / l) * q) < 0.2) w++;
        if (!w) none++;
      }
      if (none > T.line.len * 0.003) bad.push('no way round it in too many places');
      o.push(
        `on the line: ${tot} m of crust in ${(T.line.len / 1000).toFixed(1)} km, longest ${top} m, nothing else beside it at ${none} places`,
      );
      if (top > 60) bad.push('too long a stretch');
      if (tot < 100) o.push('LOOK: hardly any crust on the line. Is that meant?');
      let both = 0;
      for (let k = 0; k < 4000; k++) {
        const x = ((k * 7919) % 12000) - 6000,
          z = ((k * 104729) % 12000) - 6000;
        if (I.crustAt(x, z) > 0.3 && I.slickAt(x, z) > 0.3) both++;
      }
      if (both) bad.push('crust and ice in one place');
    }
    {
      const R = g.radio,
        say = R.say,
        was = R.on;
      let told = null,
        n = 0,
        late = 0;
      R.on = true;
      R.busy = 0;
      R.q.length = 0;
      const st = [];
      for (let d = 30; d < T.line.len - 60; d += 2) {
        const [x, z] = g.along(d);
        if (I.crustAt(x, z) > 0.5 && (!st.length || d - st.at(-1) > 120)) {
          let k = 0;
          for (let e = 0; e < 12; e += 2) k += I.crustAt(...g.along(d + e)) > 0.5;
          if (k > 4) st.push(d);
        }
      }
      for (const d of st.slice(0, 12)) {
        R.cool = {};
        for (const k of ['ppl', 'soft', 'ice', 'fast', 'deep', 'someone', 'corn']) R.cool[k] = 1e9;
        told = null;
        R.busy = 0;
        const D = d - 40;
        if (D < 0) continue;
        n++;
        for (let q = 0; q < 44 && told === null; q += 0.8) {
          const [x, z] = g.along(D + q),
            [a, b] = g.along(D + q + 3),
            l = Math.hypot(a - x, b - z) || 1;
          s.endFall?.();
          s.lost = null;
          s.place(x, z, Math.atan2(a - x, -(b - z)));
          s.held = false;
          s.v.set(((a - x) / l) * 9, 0, ((b - z) / l) * 9);
          s.speed = 9;
          R.say = i => {
            if (i[0] === 'crust') told = q;
          };
          R.update(0.09, s, 0, null);
          R.busy = 0;
        }
        if (told === null || told > 38) late++;
      }
      R.say = say;
      R.on = was;
      o.push(`the radio warned of ${n - late} of ${n} patches before he was on them, at 32 km/h`);
      if (late > n * 0.25) bad.push('the radio warns too late');
    }
    o.push(bad.length ? 'FAILED: ' + [...new Set(bad)].join('; ') : 'all good');
    return o.join('\n');
  })();
}
