// tracks and the map line made after the safe spot go when the skier is put back; earlier ones stay

export default async function (g) {
  const T = g.track,
    s = g.skier,
    sleep = ms => new Promise(r => setTimeout(r, ms)),
    out = {};
  const seen = () => {
    const a = T.g.attributes.position.array,
      p = [];
    for (let i = 0; i < T.n; i++) if (a[i * 36 + 1]) p.push([a[i * 36], a[i * 36 + 2]]);
    return p;
  };
  const ski = n => {
    for (let i = 0; i < n; i++) {
      g.K && (g.inp.go = 1);
      const p = g.along(g.progress(s.p.x, s.p.z).d + 14);
      s.held = false;
      const l = Math.hypot(p[0] - s.p.x, p[1] - s.p.z);
      s.yaw = Math.atan2(p[0] - s.p.x, -(p[1] - s.p.z));
      s.v.set(((p[0] - s.p.x) / l) * 8, s.v.y, ((p[1] - s.p.z) / l) * 8);
      g.sim(0.033);
    }
  };
  await g.begin('camp2');
  ski(700);
  const before = seen(),
    path0 = g.path.length,
    at = [s.p.x, s.p.z];
  s.lost = 'Test';
  g.sim(0.033);
  await sleep(4500);
  const after = seen(),
    D = q => g.progress(q[0], q[1]).d,
    here = D([s.p.x, s.p.z]);
  out.reset = {
    skiedTo: Math.round(D(at)),
    putBackTo: Math.round(here),
    before: before.length,
    after: after.length,
    furthestTrackPastHim: +(Math.max(...after.map(D)) - here).toFixed(1),
    mapPoints: [path0, g.path.length],
  };
  ski(150);
  out.skiedAgain = seen().length > after.length;
  await g.begin('camp1');
  out.newRun = [seen().length, g.path.length];
  T.all = 0;
  await g.begin('camp2');
  ski(100);
  T.n > 0 && (out.count = [T.all, seen().length]);
  return out;
}
