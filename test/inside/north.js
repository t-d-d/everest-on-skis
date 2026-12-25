// the north face, run with DAY=morrison: the bare rock is passed on the rope, every start can be skied away from, the ice always leaves a way by, and the headlamp comes on after dark

export default async function (g) {
  return await (async () => {
    const o = [],
      s = g.skier,
      T = g.T,
      P = g.PLACES,
      at = k => P.find(p => p.k === k),
      W = a => Math.atan2(Math.sin(a), Math.cos(a));
    let ok = T.line.name === 'north' && P.length === 9;
    const say = (m, k) => {
      ok = ok && k;
      o.push((k ? 'ok ' : 'BAD ') + m);
    };
    say(
      'nine places in order, ' + P.map(p => p.k + ' ' + Math.round(p.d) + ' ' + Math.round(g.height(p.x, p.z, 1))).join(', '),
      P.every((p, i) => !i || p.d > P[i - 1].d) && P.every(p => Math.abs(g.height(p.x, p.z, 1) - p.alt) < 45),
    );
    const ski = (to, max) => {
      let t = 0,
        falls = [];
      while (t < max) {
        const pr = g.progress(s.p.x, s.p.z);
        if (pr.d >= to || g.busy || g.home) break;
        const a = g.along(pr.d + 12 + s.speed * 1.2),
          e = W(Math.atan2(a[0] - s.p.x, -(a[1] - s.p.z)) - s.yaw),
          f = Math.abs(e) < 1;
        for (const k in g.K) g.K[k] = 0;
        const lim = s.slope > 38 ? 7 : s.slope > 25 ? 10 : 13;
        if (s.speed > lim && f) g.K.arrowdown = 1;
        else if (s.speed < 5 && f) g.K.arrowup = 1;
        if (e > 0.07) g.K.arrowright = 1;
        else if (e < -0.07) g.K.arrowleft = 1;
        g.sim(0.033);
        t += 0.033;
        if (s.lost) {
          falls.push(Math.round(pr.d));
          const z = g.along(pr.d + 25),
            y = g.along(pr.d + 40);
          s.place(z[0], z[1], Math.atan2(y[0] - z[0], -(y[1] - z[1])));
          g.busy = false;
          g.fade = 1;
        }
      }
      return [Math.round(g.progress(s.p.x, s.p.z).d), t / 60, falls];
    };
    await g.begin('summit');
    let r = ski(1e9, 240);
    const seen = g.busy;
    const t0 = performance.now();
    while (g.busy && performance.now() - t0 < 20000) await new Promise(q => setTimeout(q, 100));
    const d = g.progress(s.p.x, s.p.z).d;
    say(
      'from the summit to the rock at ' +
        r[0] +
        ' m in ' +
        r[1].toFixed(1) +
        ' min, falls ' +
        r[2].join(' ') +
        '; the rope put him down at ' +
        Math.round(d) +
        ' m, time ' +
        g.hours.toFixed(2),
      seen && r[0] > at('nrope').d - 40 && d >= at('nfoot').d - 5 && d < at('nfoot').d + 25 && !s.lost && Math.abs(g.hours - 15.2) < 0.1,
    );
    r = ski(at('nmouth').d + 40, 300);
    say(
      'down the couloir to ' + r[0] + ' m in ' + r[1].toFixed(1) + ' min, falls ' + r[2].join(' '),
      r[0] >= at('nmouth').d && r[2].length < 4,
    );
    for (const k of ['nmouth', 'njap']) {
      await g.begin(k);
      const st = Math.round(s.slope);
      r = ski(k === 'nmouth' ? at('njap').d : at('ncamp1').d - 90, 420);
      say(
        'from ' + k + ' (' + st + ' deg) to ' + r[0] + ' m in ' + r[1].toFixed(1) + ' min, falls ' + r[2].join(' '),
        r[2].length < 4 && r[0] > at(k).d + 500,
      );
    }
    g.sim(0.033);
    const L = () => {
      g.sunStep(true);
      g.lights(0.3);
      return g.lamp();
    };
    g.hours = 15;
    const day = L();
    g.hours = 18.05;
    const night = L();
    say('headlamp by day ' + day.toFixed(2) + ', after dark ' + night.toFixed(2), day === 0 && night > 0.3);
    o.push(ok ? 'all good' : 'FAILED');
    return o.join('\n');
  })();
}
